import { calculateColors } from "./colors.js";
import { MODULE_ID, MODULE_NAME } from "./context.js";
import { Estimator } from "./estimator.js";
import { createProvider, providers } from "./providers/_module.js";
import EstimationProvider from "./providers/templates/Base.js";
import { Canvas3DRenderer } from "./rendering/canvas-3d.js";
import { LabelRenderer } from "./rendering/labels.js";
import { NameplateRenderer } from "./rendering/nameplates.js";
import { registerSettings } from "./settings.js";
import { addSetting, repositionTooltip } from "./utils.js";

/**
 * Render flags which can't change what an estimate says, only where it is or whether it's visible. A refresh with
 * nothing but these (every animation frame of a moving token, every vision update) reuses the last estimation.
 */
const POSITION_FLAGS = new Set([
	"refreshDistanceLabel", // PF2e
	"refreshElevation",
	"refreshPosition",
	"refreshRotation",
	"refreshRuler",
	"refreshTarget",
	"refreshTooltip",
	"refreshTransform",
	"refreshTurnMarker",
	"refreshVisibility",
]);

/** The setting with the path to the hit points, in systems where the GM enters it. */
const PATH_SETTING = "core.custom.FractionHP";

/**
 * The actor an item or effect belongs to, also if it's the effect of an item or stored in an unlinked token.
 * @param {Item|ActiveEffect} document
 * @returns {Actor|null}
 */
function getOwningActor({ parent }) {
	if (!parent) return null;
	if (parent.documentName === "Actor") return parent;
	if (parent.documentName === "ActorDelta") return parent.syntheticActor ?? null;
	return getOwningActor(parent);
}

/** The running module: listens to Foundry, and decides when which estimate is drawn. Also the public API. */
export class HealthEstimate {
	/** The base class for providers of other modules, see {@link registerProvider}. */
	EstimationProvider = EstimationProvider;

	/** @type {EstimationProvider} */
	provider;

	/** @type {Estimator} */
	estimator;

	labels = new LabelRenderer(this);

	nameplates = new NameplateRenderer();

	canvas3D = new Canvas3DRenderer(this);

	/**
	 * The last estimation of each token object. `null` if the token shows none.
	 * @type {WeakMap<Token, Estimation|null>}
	 */
	#estimations = new WeakMap();

	/** Errors which were already logged, so a broken actor doesn't flood the console on every refresh. */
	#reportedErrors = new Set();

	settings = {};

	/* -------------------------------------------- */
	/*  Public API                                  */
	/* -------------------------------------------- */

	/**
	 * Add or replace the provider of a game system. Only possible in the `niks-health-estimate.registerProviders` hook,
	 * which is called in Foundry's `setup` hook with this object.
	 * @param {string} systemId
	 * @param {typeof EstimationProvider} Provider	A subclass of {@link EstimationProvider}
	 */
	registerProvider(systemId, Provider) {
		if (this.provider) throw new Error(`${MODULE_NAME} | Providers have to be registered in the "${MODULE_ID}.registerProviders" hook.`);
		if (!(Provider?.prototype instanceof EstimationProvider)) {
			throw new Error(`${MODULE_NAME} | The provider for "${systemId}" has to be a subclass of api.EstimationProvider.`);
		}
		providers[systemId] = Provider;
	}

	/**
	 * The label of a token, if it has one.
	 * @param {Token} token
	 * @returns {PIXI.Text|undefined}
	 */
	getLabel(token) {
		return this.labels.get(token);
	}

	/**
	 * What the estimate of a token says, whether or not the current user may see it.
	 * @param {Token} token
	 * @returns {Estimation|null}
	 */
	getEstimation(token) {
		return this.estimator.getEstimation(token);
	}

	/* -------------------------------------------- */

	/** Pick the system's provider, register the settings and start listening. Called once in the `setup` hook. */
	activate() {
		this.provider = createProvider(game.system.id);
		this.provider.parent = this;
		this.estimator = new Estimator(this.provider);

		registerSettings(this);
		for (const [key, data] of Object.entries(this.provider.settings)) {
			const onChange = key === PATH_SETTING
				? (value, options, userId) => {
					this.onSettingChange();
					if (userId === game.userId) this.#checkPath(value);
				}
				: this.onSettingChange;
			addSetting(key, { onChange, ...data });
		}
		this.updateSettings();

		// Canvas
		Hooks.on("refreshToken", this.#onRefreshToken.bind(this));
		Hooks.on("destroyToken", (token) => this.labels.destroy(token));
		Hooks.on("canvasPan", () => this.labels.onCanvasPan());
		Hooks.on("3DCanvasSceneReady", () => setTimeout(() => this.refreshAll(), 10));

		// Documents. Foundry only refreshes a token for a changed actor if the change affects the token's bars.
		Hooks.on("updateToken", this.#onUpdateToken.bind(this));
		Hooks.on("updateActor", this.#onActorChange.bind(this));
		for (const type of ["Item", "ActiveEffect"]) {
			for (const action of ["create", "update", "delete"]) {
				Hooks.on(`${action}${type}`, (document) => this.#onActorChange(getOwningActor(document)));
			}
		}
		Hooks.on("deleteActor", this.#onDeleteActor.bind(this));
		Hooks.on("deleteActiveEffect", this.#onDeleteActiveEffect.bind(this));

		// Combat
		for (const hook of ["createCombatant", "updateCombatant", "deleteCombatant"]) {
			Hooks.on(hook, (combatant) => {
				const token = combatant.token;
				if (token?.rendered) this.refreshToken(token.object);
			});
		}
		Hooks.on("updateCombat", () => {
			if (this.settings.combatOnly) this.refreshAll({ recalculate: false });
		});
		Hooks.on("deleteCombat", () => this.refreshAll());
	}

	/* -------------------------------------------- */
	/*  Settings                                    */
	/* -------------------------------------------- */

	/**
	 * Apply changed settings on this client. Debounced, since the settings windows can save several settings at once.
	 * Foundry calls onChange on every client, so nobody has to be told about it.
	 */
	onSettingChange = foundry.utils.debounce(() => {
		this.updateSettings();
		this.redrawAll();
	}, 50);

	/** Reads all settings once, since estimates are refreshed really often. */
	updateSettings() {
		const get = (key) => game.settings.get(MODULE_ID, key);
		const estimations = get("core.estimations");
		const style = get("core.style");
		this.settings = {
			display: get("display"),
			combatOnly: get("core.combatOnly"),
			showDescription: get("core.showDescription"),
			showDescriptionTokenType: get("core.showDescriptionTokenType"),
			breakOnZeroMaxHP: get("core.breakOnZeroMaxHP"),
			hideVehicleHP: get("core.hideVehicleHP"),
			tooltipPosition: game.modules.get("elevation-module")?.active ? null : get("core.tooltipPosition"),

			estimations,
			deathStateName: get("core.deathStateName"),
			showDead: get("core.deathState"),
			NPCsJustDie: get("core.NPCsJustDie"),
			deathMarker: get("core.deathMarker"),

			style,
			...calculateColors(style, estimations[0].estimates.length),
		};
		this.estimator.settings = this.settings;
	}

	/** Tell the GM right away if no token on the scene has hit points at the path they just entered. */
	#checkPath(path) {
		const tokens = (canvas.tokens?.placeables ?? [])
			.filter((token) => token.actor && !this.provider.filteredTypes.includes(token.actor.type));
		if (!tokens.length) return;
		const hasHealth = tokens.some((token) => {
			try {
				return Number.isFinite(this.estimator.getFraction(token));
			} catch{
				return false;
			}
		});
		if (!hasHealth) ui.notifications.warn(_loc("NHE.notifications.wrongPath", { path }));
	}

	/* -------------------------------------------- */
	/*  Refreshing                                  */
	/* -------------------------------------------- */

	/**
	 * Refresh the estimates of all tokens on the canvas.
	 * @param {object} [options]
	 * @param {boolean} [options.recalculate=true] Whether the estimations may have changed.
	 */
	refreshAll({ recalculate = true } = {}) {
		for (const token of canvas.tokens?.placeables ?? []) this.refreshToken(token, { recalculate });
	}

	/** Draw all estimates from scratch, e.g. because their style changed. */
	redrawAll() {
		this.labels.clear();
		this.canvas3D.clear();
		this.#reportedErrors.clear();
		for (const token of canvas.tokens?.placeables ?? []) {
			this.refreshToken(token);
			if (this.settings.tooltipPosition) repositionTooltip(token, this.settings.tooltipPosition, true);
		}
	}

	/**
	 * Refresh the estimate of a token: create, update, move or hide it.
	 * @param {Token} token
	 * @param {object} [options]
	 * @param {boolean} [options.recalculate=true] Whether the estimation may have changed. If not, the last one is used.
	 */
	refreshToken(token, { recalculate = true } = {}) {
		if (!token || token.destroyed) return;
		if (recalculate) this.#estimations.delete(token);
		const estimation = this.isDisplayed(token) ? this.#getCachedEstimation(token) : null;
		const colorNameplate = this.settings.display === "nameplate";
		this.nameplates.refresh(token, colorNameplate ? estimation : null);
		if (estimation && !colorNameplate) {
			this.labels.draw(token, estimation);
			this.canvas3D.draw(token, estimation);
		} else {
			this.labels.hide(token);
			this.canvas3D.hide(token);
		}
	}

	/**
	 * Whether the token can show its estimate right now. Runs on every refresh of every token, so it only has cheap
	 * checks: `token.visible` is the result of the vision test Foundry just made, `token.isVisible` would repeat it.
	 * @param {Token} token
	 * @returns {boolean}
	 */
	isDisplayed(token) {
		const { combatOnly, display } = this.settings;
		if (display === "disabled" || !token.actor) return false;
		if (display === "default" && !token.hover && !canvas.tokens.highlightObjects) return false;
		if (!token.visible || token.document.isSecret) return false;
		return !combatOnly || this.isCombatRunning;
	}

	/**
	 * Whether a started combat belongs to the viewed scene, or to no scene.
	 * @type {boolean}
	 */
	get isCombatRunning() {
		return game.combats.some((combat) => {
			const { scene } = combat._source;
			return combat.started && (!scene || scene === canvas.scene?.id);
		});
	}

	/**
	 * @param {Token} token
	 * @returns {Estimation|null}
	 */
	#getCachedEstimation(token) {
		let estimation = this.#estimations.get(token);
		if (estimation !== undefined) return estimation;
		try {
			estimation = this.estimator.isAllowed(token) ? this.estimator.getEstimation(token) : null;
		} catch(err) {
			estimation = null;
			this.reportError(token, err);
		}
		this.#estimations.set(token, estimation);
		return estimation;
	}

	/** Log an error once per token and message. */
	reportError(token, err) {
		const key = `${token.id}.${err.message}`;
		if (this.#reportedErrors.has(key)) return;
		this.#reportedErrors.add(key);
		console.error(
			`${MODULE_NAME} | Can't estimate the health of "${token.name}" (ID: ${token.id}, type: ${token.actor?.type}).`,
			err
		);
	}

	/* -------------------------------------------- */
	/*  Hooks                                       */
	/* -------------------------------------------- */

	#onRefreshToken(token, flags) {
		const recalculate = Object.keys(flags).some((flag) => !POSITION_FLAGS.has(flag));
		this.refreshToken(token, { recalculate });
		if (flags.refreshSize && this.settings.tooltipPosition) repositionTooltip(token, this.settings.tooltipPosition);
		this.provider.refreshToken(token, flags);
	}

	/** Foundry doesn't refresh a token when only its flags change. */
	#onUpdateToken(tokenDocument, changed) {
		if (changed.flags && (MODULE_ID in changed.flags) && tokenDocument.rendered) this.refreshToken(tokenDocument.object);
	}

	/** Actors whose tokens have to be refreshed */
	#changedActors = new Set();

	/** Refresh the tokens of a changed actor, once for all changes made together. */
	#onActorChange(actor) {
		if (!actor || !canvas.ready) return;
		if (!this.#changedActors.size) {
			queueMicrotask(() => {
				const actors = new Set(this.#changedActors);
				this.#changedActors.clear();
				for (const token of canvas.tokens?.placeables ?? []) {
					// Unlinked tokens have an actor of their own, but follow changes of the one they are based on
					if (actors.has(token.actor) || actors.has(token.document.baseActor)) this.refreshToken(token);
				}
			});
		}
		this.#changedActors.add(actor);
	}

	#onDeleteActor(actor) {
		for (const token of canvas.tokens?.placeables ?? []) {
			if (token.document.actorId === actor.id) this.refreshToken(token);
		}
	}

	/** Removing the death marker also removes the dead flag, on the tokens of exactly this actor. */
	#onDeleteActiveEffect(effect, options, userId) {
		if (userId !== game.userId || effect.img !== this.settings.deathMarker) return;
		const actor = getOwningActor(effect);
		if (!actor) return;
		const tokens = actor.isToken ? [actor.token] : actor.getActiveTokens(true, true);
		for (const token of tokens) {
			if (token.getFlag(MODULE_ID, "dead") && token.canUserModify(game.user, "update")) token.unsetFlag(MODULE_ID, "dead");
		}
	}
}
