import { MODULE_ID, MODULE_NAME } from "./context.js";
import * as providers from "./providers/_module.js";
import { providerKeys } from "./providers/_shared.js";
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

/**
 * @typedef {Object} Estimate
 * @property {string} label
 * @property {number} value
 */

/**
 * @typedef {Object} Estimation
 * @property {string} desc		The text to be displayed.
 * @property {string} color		The text's color.
 * @property {string|number} stroke	The outline's color.
 */

export class HealthEstimate {
	constructor() {
		const providerString = providerKeys[game.system.id]
			?? Object.keys(providers)
				.map((key) => key.replace(/EstimationProvider$/, ""))
				.find((provider) => provider === game.system.id)
			?? "Generic";

		/** @type {EstimateProvider} */
		this.provider = new providers[`${providerString}EstimationProvider`]();
		this.provider.parent = this;
	}

	/**
	 * The label of each token object. Keyed by the object instead of the id, because drag and config previews share
	 * the id of their original.
	 * @type {Map<Token, PIXI.Text>}
	 */
	labels = new Map();

	/**
	 * The last estimation of each token object. `null` if the token shows none.
	 * @type {WeakMap<Token, Estimation|null>}
	 */
	_estimations = new WeakMap();

	/**
	 * Tokens whose nameplate is colored by the "Color Names" display mode.
	 * @type {WeakSet<Token>}
	 */
	_coloredNameplates = new WeakSet();

	/**
	 * Sprite materials for the 3D Canvas module, by text and colors.
	 * @type {Map<string, Promise<SpriteMaterial>>}
	 */
	_3DCache = new Map();

	/**
	 * The material each 3D token should show at the moment. `null` if it should show none.
	 * @type {WeakMap<object, string|null>}
	 */
	_3DKeys = new WeakMap();

	/** Errors which were already logged, so a broken actor doesn't flood the console on every refresh. */
	_reportedErrors = new Set();

	settings = {};

	/** Register the settings and start listening. Called once in the `setup` hook. */
	activate() {
		registerSettings(this);
		for (const [key, data] of Object.entries(this.provider.settings)) {
			addSetting(key, { onChange: this.onSettingChange, ...data });
		}
		this.updateSettings();

		// Canvas
		Hooks.on("refreshToken", this._onRefreshToken.bind(this));
		Hooks.on("destroyToken", this._onDestroyToken.bind(this));
		Hooks.on("canvasPan", this._onCanvasPan.bind(this));
		Hooks.on("3DCanvasSceneReady", () => setTimeout(() => this.refreshAll(), 10));

		// Documents. Foundry only refreshes a token for a changed actor if the change affects the token's bars.
		Hooks.on("updateToken", this._onUpdateToken.bind(this));
		Hooks.on("updateActor", this._onActorChange.bind(this));
		for (const type of ["Item", "ActiveEffect"]) {
			for (const action of ["create", "update", "delete"]) {
				Hooks.on(`${action}${type}`, (document) => this._onActorChange(getOwningActor(document)));
			}
		}
		Hooks.on("deleteActor", this._onDeleteActor.bind(this));
		Hooks.on("deleteActiveEffect", this._onDeleteActiveEffect.bind(this));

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

		// Token configuration
		Hooks.on("renderTokenConfig", (app, element, context, options) =>
			this._onRenderTokenConfig(app, element, context.document, options));
		Hooks.on("renderPrototypeTokenConfig", (app, element, context, options) =>
			this._onRenderTokenConfig(app, element, context.source, options));
	}

	/* -------------------------------------------- */
	/*  Settings                                    */
	/* -------------------------------------------- */

	/**
	 * Apply changed settings on this client. Debounced, since the settings windows save many settings at once.
	 * Foundry calls onChange on every client, so nobody has to be told about it.
	 */
	onSettingChange = foundry.utils.debounce(() => {
		this.updateSettings();
		this.redrawAll();
	}, 50);

	/** Reads all settings once, since estimates are refreshed really often. */
	updateSettings() {
		const get = (key) => game.settings.get(MODULE_ID, key);
		this.settings = {
			display: get("display"),
			combatOnly: get("core.combatOnly"),
			showDescription: get("core.showDescription"),
			showDescriptionTokenType: get("core.showDescriptionTokenType"),
			breakOnZeroMaxHP: get("core.breakOnZeroMaxHP"),
			hideVehicleHP: get("core.hideVehicleHP"),
			tooltipPosition: game.modules.get("elevation-module")?.active ? null : get("core.tooltipPosition"),

			estimations: get("core.estimations"),
			deathStateName: get("core.deathStateName"),
			showDead: get("core.deathState"),
			NPCsJustDie: get("core.NPCsJustDie"),
			deathMarker: get("core.deathMarker"),

			scaleToGridSize: get("core.menuSettings.scaleToGridSize"),
			gridSize: get("core.menuSettings.gridSize"),
			scaleToTokenSize: get("core.menuSettings.scaleToTokenSize"),
			scaleToZoom: get("core.menuSettings.scaleToZoom"),
			smoothGradient: get("core.menuSettings.smoothGradient"),
			useColor: get("core.menuSettings.useColor"),
			outlineMode: get("core.menuSettings.outline"),
			height: get("core.menuSettings.position"),
			position: get("core.menuSettings.position2"),
			fontFamily: get("core.menuSettings.fontFamily"),
			fontSize: get("core.menuSettings.fontSize"),
			colors: get("core.variables.colors"),
			outline: get("core.variables.outline"),
			deadColor: get("core.variables.deadColor"),
			deadOutline: get("core.variables.deadOutline"),
		};
	}

	/* -------------------------------------------- */
	/*  Refreshing                                  */
	/* -------------------------------------------- */

	/**
	 * Refresh the estimates of all tokens on the canvas.
	 * @param {object} [options]
	 * @param {boolean} [options.recalculate=true]	Whether the estimations may have changed.
	 */
	refreshAll({ recalculate = true } = {}) {
		for (const token of canvas.tokens?.placeables ?? []) this.refreshToken(token, { recalculate });
	}

	/** Draw all estimates from scratch, e.g. because their style changed. */
	redrawAll() {
		for (const token of [...this.labels.keys()]) this._destroyLabel(token);
		this._3DCache.clear();
		this._reportedErrors.clear();
		for (const token of canvas.tokens?.placeables ?? []) {
			const token3d = this._getToken3D(token);
			if (token3d) this._3DKeys.delete(token3d);
			this.refreshToken(token);
			if (this.settings.tooltipPosition) repositionTooltip(token, this.settings.tooltipPosition, true);
		}
	}

	/**
	 * Refresh the estimate of a token: create, update, move or hide it.
	 * @param {Token} token
	 * @param {object} [options]
	 * @param {boolean} [options.recalculate=true]	Whether the estimation may have changed. If not, the last one is used.
	 */
	refreshToken(token, { recalculate = true } = {}) {
		if (!token || token.destroyed) return;
		if (recalculate) this._estimations.delete(token);
		const estimation = this.isDisplayed(token) ? this._getCachedEstimation(token) : null;
		const colorNameplate = this.settings.display === "nameplate";
		this._refreshNameplate(token, colorNameplate ? estimation : null);
		if (estimation && !colorNameplate) this._drawLabel(token, estimation);
		else this._hideLabel(token);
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
	 * Whether the settings allow the current user to see the estimate of a token.
	 * @param {Token} token
	 * @returns {boolean}
	 */
	isAllowed(token) {
		const { showDescription, showDescriptionTokenType } = this.settings;
		const { isGM } = game.user;
		if (!isGM && this.hideEstimate(token)) return false;
		if (showDescription === 1 && !isGM) return false;
		if (showDescription === 2 && isGM) return false;
		if (showDescriptionTokenType === 1 && !token.actor.hasPlayerOwner) return false;
		if (showDescriptionTokenType === 2 && token.actor.hasPlayerOwner) return false;
		if (this.provider.filteredTypes.includes(token.actor.type)) return false;
		return !this.provider.breakCondition(token);
	}

	/**
	 * @param {Token} token
	 * @returns {Estimation|null}
	 */
	_getCachedEstimation(token) {
		let estimation = this._estimations.get(token);
		if (estimation !== undefined) return estimation;
		try {
			estimation = this.isAllowed(token) ? this.getEstimation(token) : null;
		} catch(err) {
			estimation = null;
			this._reportError(token, err);
		}
		this._estimations.set(token, estimation);
		return estimation;
	}

	/** Log an error once per token and message. */
	_reportError(token, err) {
		const key = `${token.id}.${err.message}`;
		if (this._reportedErrors.has(key)) return;
		this._reportedErrors.add(key);
		console.error(
			`${MODULE_NAME} | Can't estimate the health of "${token.name}" (ID: ${token.id}, type: ${token.actor?.type}).`,
			err
		);
	}

	/* -------------------------------------------- */
	/*  Drawing                                     */
	/* -------------------------------------------- */

	/** The container of all labels. Foundry destroys it with the interface group whenever the canvas is torn down. */
	get container() {
		if (!this._container || this._container.destroyed || this._container.parent !== canvas.interface) {
			this._container = canvas.interface.addChild(new PIXI.Container());
			this._container.eventMode = "none";
			this._container.interactiveChildren = false;
			this._container.zIndex = 200;
		}
		return this._container;
	}

	/** @type {number} */
	get gridScale() {
		const { gridSize, scaleToGridSize } = this.settings;
		return scaleToGridSize ? canvas.dimensions.size / gridSize : 1;
	}

	/**
	 * The font size scaled to the grid. Multiplied by 4 to increase the resolution, see {@link scaleMultiplier}.
	 * @type {number}
	 */
	get scaledFontSize() {
		return this.settings.fontSize * this.gridScale * 4;
	}

	get scaleMultiplier() {
		if (game.system.id === "crucible") return 0.25 / 4;
		return 0.25;
	}

	/**
	 * The current zoom level. Always 1 if the Scale to Zoom setting is disabled.
	 * @type {number}
	 */
	get zoomLevel() {
		return this.settings.scaleToZoom ? Math.min(1, canvas.stage.scale.x) : 1;
	}

	/**
	 * The scale of a token's label. The zoom level is applied here and not to the font size, so zooming doesn't have to
	 * render the text again (and never in a huge font).
	 * @param {Token} token
	 * @returns {number}
	 */
	_getLabelScale(token) {
		const tokenScale = this.settings.scaleToTokenSize ? token.document.width : 1;
		return (tokenScale * this.scaleMultiplier) / this.zoomLevel;
	}

	/**
	 * The label of a token, if it has one.
	 * @param {Token} token
	 * @returns {PIXI.Text|undefined}
	 */
	getLabel(token) {
		const label = this.labels.get(token);
		return label?.destroyed ? undefined : label;
	}

	/**
	 * Create or update the label of a token.
	 * @param {Token} token
	 * @param {Estimation} estimation
	 */
	_drawLabel(token, estimation) {
		const { desc, color, stroke } = estimation;
		let label = this.getLabel(token);
		if (label) {
			// PIXI only renders the text again if one of these is different
			label.text = desc;
			label.style.fill = color;
			label.style.stroke = stroke;
		} else {
			label = this.container.addChild(new PIXI.Text(desc, this._getTextStyle(color, stroke)));
			label.anchor.set(0.5, 1);
			this.labels.set(token, label);
		}

		const { width, height } = token.document.getSize();
		const offset = (height / 2) * { a: 0, b: 1, c: 2 }[this.settings.position];
		label.visible = true;
		label.alpha = token.mesh?.alpha ?? 1;
		label.scale.set(this._getLabelScale(token));
		label.position.set(token.x + (width / 2), token.y + offset + this.settings.height - 2);
		this._draw3D(token, estimation);
	}

	_hideLabel(token) {
		const label = this.getLabel(token);
		if (label) label.visible = false;
		this._hide3D(token);
	}

	_destroyLabel(token) {
		const label = this.getLabel(token);
		this.labels.delete(token);
		label?.destroy();
	}

	/**
	 * Color the nameplate of a token, or give it its usual colors back.
	 * @param {Token} token
	 * @param {Estimation|null} estimation
	 */
	_refreshNameplate(token, estimation) {
		if (!token.nameplate) return;
		if (estimation) {
			token.nameplate.style.fill = estimation.color;
			token.nameplate.style.stroke = estimation.stroke;
			this._coloredNameplates.add(token);
		} else if (this._coloredNameplates.delete(token)) {
			token.renderFlags.set({ refreshNameplate: true });
		}
	}

	/**
	 * @param {string} color
	 * @param {string|number} stroke
	 * @returns {object}	The options of a PIXI.TextStyle
	 */
	_getTextStyle(color, stroke) {
		return {
			fontSize: this.scaledFontSize,
			fontFamily: this.settings.fontFamily,
			fill: color,
			stroke,
			strokeThickness: 3 * Math.clamp(4 * this.gridScale, 1, 4),
			padding: 5,
			dropShadow: true,
			dropShadowColor: this.settings.outlineMode === "brighten" ? "white" : "black",
			dropShadowDistance: Math.clamp(5 * this.gridScale, 1, 5),
			lineJoin: "round",
		};
	}

	/* -------------------------------------------- */
	/*  3D Canvas                                   */
	/* -------------------------------------------- */

	/** The 3D Canvas module's counterpart of a token. */
	_getToken3D(token) {
		if (!game.Levels3DPreview?._active || token.isPreview) return null;
		return game.Levels3DPreview.tokens?.[token.id] ?? null;
	}

	/**
	 * Show the estimate above the 3D token. The sprite is only replaced when the text or its colors change.
	 * @param {Token} token
	 * @param {Estimation} estimation
	 */
	async _draw3D(token, { desc, color, stroke }) {
		const token3d = this._getToken3D(token);
		if (!token3d?.mesh) return;
		const materialKey = `${desc}|${color}|${stroke}`;
		const key = `${materialKey}|${token3d.d}|${token3d.factor}`;
		if (this._3DKeys.get(token3d) === key) return;
		this._3DKeys.set(token3d, key);
		try {
			if (!this._3DCache.has(materialKey)) {
				this._3DCache.set(materialKey, this._createSpriteMaterial(desc, color, stroke));
			}
			const material = await this._3DCache.get(materialKey);
			// The estimate changed or was hidden while the material was loading
			if (this._3DKeys.get(token3d) !== key) return;

			const sprite = new game.Levels3DPreview.THREE.Sprite(material);
			sprite.center.set(0.5, 0.5);
			sprite.userData.ignoreIntersect = true;
			sprite.userData.ignoreHover = true;
			const width = material.pixiText.width / token3d.factor;
			const height = material.pixiText.height / token3d.factor;
			sprite.scale.set(width, height, 1);
			sprite.position.set(0, token3d.d + (height / 2) + 0.042, 0);
			if (token3d.healthEstimate) token3d.mesh.remove(token3d.healthEstimate);
			token3d.healthEstimate = sprite;
			token3d.mesh.add(sprite);
		} catch(err) {
			this._3DCache.delete(materialKey);
			this._reportError(token, err);
		}
	}

	_hide3D(token) {
		const token3d = this._getToken3D(token);
		if (!token3d) return;
		this._3DKeys.set(token3d, null);
		if (token3d.healthEstimate) token3d.healthEstimate.visible = false;
	}

	/**
	 * Creates a sprite material from a PIXI.Text.
	 * @returns {Promise<SpriteMaterial>}
	 */
	async _createSpriteMaterial(desc, color, stroke) {
		const { THREE } = game.Levels3DPreview;
		const text = new PIXI.Text(desc, this._getTextStyle(color, stroke));
		const container = new PIXI.Container();
		container.addChild(text);
		const base64 = await canvas.app.renderer.extract.base64(container);
		const material = new THREE.SpriteMaterial({
			map: await new THREE.TextureLoader().loadAsync(base64),
			transparent: true,
			alphaTest: 0.1,
		});
		material.pixiText = text;
		return material;
	}

	/* -------------------------------------------- */
	/*  Estimation                                  */
	/* -------------------------------------------- */

	/**
	 * Returns the token's estimate's description, color and stroke outline.
	 * @param {Token} token
	 * @returns {Estimation|null}	`null` if the token has no valid health or no estimate for it.
	 */
	getEstimation(token) {
		const fraction = this.getFraction(token);
		if (!Number.isFinite(fraction)) return null;

		const { estimate, index, size } = this.getStage(token, fraction);
		const isDead = this.isDead(token, estimate.value);
		const { colors, deadColor, deadOutline, deathStateName, outline } = this.settings;

		const label = isDead ? deathStateName : estimate.label;
		if (!label) return null;
		const desc = this.hideEstimate(token) ? `${label}*` : label;
		if (isDead) return { desc, color: deadColor, stroke: deadOutline };

		const colorIndex = this._getColorIndex(fraction, index, size);
		const stroke = token.document.disposition === CONST.TOKEN_DISPOSITIONS.SECRET
			? CONFIG.Canvas.dispositionColors.SECRET
			: outline[colorIndex];
		return { desc, color: colors[colorIndex], stroke };
	}

	/**
	 * The position in the list of colors. Without the smooth gradient, the list has one color per estimate of the default
	 * table. Tables with more or fewer estimates are spread over it.
	 * @param {number} fraction	The health fraction
	 * @param {number} index	The position of the estimate in its table
	 * @param {number} size		The number of estimates in the table
	 * @returns {number}
	 */
	_getColorIndex(fraction, index, size) {
		const { colors, smoothGradient, useColor } = this.settings;
		const last = colors.length - 1;
		if (!useColor) return 0;
		if (smoothGradient) return Math.ceil(last * fraction);
		if (size === colors.length) return index;
		return size > 1 ? Math.round((index / (size - 1)) * last) : last;
	}

	/**
	 * Returns the current health fraction of the token.
	 * @param {Token} token
	 * @returns {number}	Between 0 and 1, or NaN if the token has no valid health.
	 */
	getFraction(token) {
		const fraction = Number(this.provider.fraction(token) ?? NaN);
		return Math.max(0, Math.min(fraction, 1));
	}

	/**
	 * Returns the estimates that apply to the token. They are the setting's own objects: never change them.
	 * @param {Token} token
	 * @returns {{estimates: Estimate[], special: Estimate[]|null}}
	 */
	getTokenEstimate(token) {
		const { estimations } = this.settings;
		let estimates = null;
		let special = null;
		for (const estimation of estimations) {
			if (!this.provider.getTokenEstimate(token, estimation)) continue;
			if (estimation.ignoreColor) special = estimation.estimates;
			else estimates = estimation.estimates;
		}
		return { estimates: estimates ?? estimations[0].estimates, special };
	}

	/**
	 * Returns the estimate, its index and the number of estimates in its table.
	 * @param {Token} token
	 * @param {number} fraction
	 * @returns {{estimate: Estimate, index: number, size: number}}
	 */
	getStage(token, fraction) {
		const { estimates, special } = this.getTokenEstimate(token);
		let percent = Math.round(fraction * 1000) / 10;
		if (percent > 99 && percent < 100) {
			const last = estimates.at(-1);
			const previous = estimates.at(-2);
			if (last?.value === 100 && previous?.value >= 99) percent = previous.value;
		}
		const isStage = (e) => e.value >= percent;
		const estimate = special?.find(isStage) ?? estimates.find(isStage) ?? { value: percent, label: "" };
		const index = estimates.findIndex(isStage);
		return { estimate, index: index === -1 ? Math.max(0, estimates.length - 1) : index, size: estimates.length };
	}

	/**
	 * Checks if a token's estimate should be hidden from players.
	 * @param {Token} token
	 * @returns {boolean}
	 */
	hideEstimate(token) {
		return Boolean(
			token.document.getFlag(MODULE_ID, "hideHealthEstimate")
			|| token.actor?.getFlag(MODULE_ID, "hideHealthEstimate")
		);
	}

	/**
	 * Returns if a token is dead.
	 * A token is dead if:
	 * (a) is a NPC at 0 HP and the NPCsJustDie setting is enabled
	 * (b) has been set as dead in combat (e.g. it has the skull icon, icon may vary from system to system) and the showDead setting is enabled
	 * (c) has the dead flag, which is set by a keybinding.
	 * @param {Token} token
	 * @param {number} stage
	 * @returns {boolean}
	 */
	isDead(token, stage) {
		if (!this.provider.organicTypes.includes(token.actor.type)) return false;
		const { NPCsJustDie, showDead } = this.settings;
		if (token.document.getFlag(MODULE_ID, "dead")) return true;
		if (showDead && (token.combatant?.defeated || this.provider.tokenEffects(token))) return true;
		return NPCsJustDie
			&& stage === 0
			&& !token.actor.hasPlayerOwner
			&& !token.document.getFlag(MODULE_ID, "dontMarkDead");
	}

	/* -------------------------------------------- */
	/*  Hooks                                       */
	/* -------------------------------------------- */

	_onRefreshToken(token, flags) {
		const recalculate = Object.keys(flags).some((flag) => !POSITION_FLAGS.has(flag));
		this.refreshToken(token, { recalculate });
		if (flags.refreshSize && this.settings.tooltipPosition) repositionTooltip(token, this.settings.tooltipPosition);
		this.provider.refreshToken(token, flags);
	}

	_onDestroyToken(token) {
		this._destroyLabel(token);
	}

	/** Keep the size of the labels on the screen while zooming. */
	_onCanvasPan() {
		if (!this.settings.scaleToZoom) return;
		const { zoomLevel } = this;
		if (zoomLevel === this._lastZoom) return;
		this._lastZoom = zoomLevel;
		for (const [token, label] of this.labels) {
			if (!label.destroyed && label.visible) label.scale.set(this._getLabelScale(token));
		}
	}

	/** Foundry doesn't refresh a token when only its flags change. */
	_onUpdateToken(tokenDocument, changed) {
		if (changed.flags && (MODULE_ID in changed.flags) && tokenDocument.rendered) this.refreshToken(tokenDocument.object);
	}

	/** Actors whose tokens have to be refreshed */
	_changedActors = new Set();

	/** Refresh the tokens of a changed actor, once for all changes made together. */
	_onActorChange(actor) {
		if (!actor || !canvas.ready) return;
		if (!this._changedActors.size) {
			queueMicrotask(() => {
				const actors = new Set(this._changedActors);
				this._changedActors.clear();
				for (const token of canvas.tokens?.placeables ?? []) {
					// Unlinked tokens have an actor of their own, but follow changes of the one they are based on
					if (actors.has(token.actor) || actors.has(token.document.baseActor)) this.refreshToken(token);
				}
			});
		}
		this._changedActors.add(actor);
	}

	_onDeleteActor(actor) {
		for (const token of canvas.tokens?.placeables ?? []) {
			if (token.document.actorId === actor.id) this.refreshToken(token);
		}
	}

	/** Removing the death marker also removes the dead flag, on the tokens of exactly this actor. */
	_onDeleteActiveEffect(effect, options, userId) {
		if (userId !== game.userId || effect.img !== this.settings.deathMarker) return;
		const actor = getOwningActor(effect);
		if (!actor) return;
		const tokens = actor.isToken ? [actor.token] : actor.getActiveTokens(true, true);
		for (const token of tokens) {
			if (token.getFlag(MODULE_ID, "dead") && token.canUserModify(game.user, "update")) token.unsetFlag(MODULE_ID, "dead");
		}
	}

	/**
	 * Add the module's tab to the token configuration.
	 * @param {ApplicationV2} app
	 * @param {HTMLElement} element
	 * @param {object} token	The token document or the prototype token's source
	 * @param {object} options
	 */
	async _onRenderTokenConfig(app, element, token, options) {
		if (!options.isFirstRender) return;
		const flags = token.flags?.[MODULE_ID] ?? {};
		const html = await foundry.applications.handlebars.renderTemplate(`modules/${MODULE_ID}/templates/token-config.hbs`, {
			moduleId: MODULE_ID,
			rootId: app.id,
			active: app.tabGroups?.sheet === MODULE_ID,
			hideHealthEstimate: !!flags.hideHealthEstimate,
			dontMarkDead: !!flags.dontMarkDead,
			dontMarkDeadHint: _loc("NHE.core.keybinds.dontMarkDead.hint", { setting: _loc("NHE.core.NPCsJustDie.name") }),
		});
		[...element.querySelectorAll(".tab")].at(-1)?.insertAdjacentHTML("afterend", html);
	}
}
