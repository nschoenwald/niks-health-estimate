import { getOutline, getStageColorIndex, hasOwnColors } from "./colors.js";
import { MODULE_ID } from "./context.js";

/**
 * @typedef {Object} Estimate
 * @property {string} label
 * @property {number} value
 * @property {string} [color]	Its own color, only used without a smooth gradient. Empty for the gradient's color.
 */

/**
 * @typedef {Object} Estimation
 * @property {string} desc		The text to be displayed.
 * @property {string} color		The text's color.
 * @property {string|number} stroke	The outline's color.
 * @property {boolean} hidden		Whether players can't see it.
 */

/** Decides what the estimate of a token says and who may see it. Draws nothing and changes nothing. */
export class Estimator {
	/** @param {EstimationProvider} provider */
	constructor(provider) {
		this.provider = provider;
	}

	/** The current settings, see HealthEstimate#updateSettings */
	settings = {};

	/**
	 * Whether the settings allow the current user to see the estimate of a token.
	 * @param {Token} token
	 * @returns {boolean}
	 */
	isAllowed(token) {
		const { showDescription, showDescriptionTokenType } = this.settings;
		const { isGM } = game.user;
		if (!isGM && this.isHidden(token)) return false;
		if (showDescription === 1 && !isGM) return false;
		if (showDescription === 2 && isGM) return false;
		if (showDescriptionTokenType === 1 && !token.actor.hasPlayerOwner) return false;
		if (showDescriptionTokenType === 2 && token.actor.hasPlayerOwner) return false;
		if (this.provider.filteredTypes.includes(token.actor.type)) return false;
		return !this.provider.breakCondition(token);
	}

	/**
	 * Whether a token's estimate is hidden from players.
	 * @param {Token} token
	 * @returns {boolean}
	 */
	isHidden(token) {
		return Boolean(
			token.document.getFlag(MODULE_ID, "hideHealthEstimate")
			|| token.actor?.getFlag(MODULE_ID, "hideHealthEstimate")
		);
	}

	/**
	 * Returns the token's estimate's description, color and stroke outline.
	 * @param {Token} token
	 * @returns {Estimation|null}	`null` if the token has no valid health or no estimate for it.
	 */
	getEstimation(token) {
		const fraction = this.getFraction(token);
		if (!Number.isFinite(fraction)) return null;

		const { estimate, index, size, isLowest, ownColor } = this.getStage(token, fraction);
		const isDead = this.isDead(token, isLowest);
		const { colors, outlines, deadColor, deadOutline, deathStateName, style } = this.settings;

		const label = isDead ? deathStateName : estimate.label;
		if (!label) return null;
		const hidden = this.isHidden(token);
		const desc = hidden ? `${label}*` : label;
		if (isDead) return { desc, color: deadColor, stroke: deadOutline, hidden };

		const colorIndex = this.getColorIndex(fraction, index, size);
		const color = hasOwnColors(style) && ownColor ? ownColor : null;
		const stroke = token.document.disposition === CONST.TOKEN_DISPOSITIONS.SECRET
			? CONFIG.Canvas.dispositionColors.SECRET
			: color ? getOutline(color, style) : outlines[colorIndex];
		return { desc, color: color ?? colors[colorIndex], stroke, hidden };
	}

	/**
	 * The position in the list of colors. Without the smooth gradient, the list has one color per estimate of the default
	 * table. Tables with more or fewer estimates are spread over it.
	 * @param {number} fraction	The health fraction
	 * @param {number} index	The position of the estimate in its table
	 * @param {number} size		The number of estimates in the table
	 * @returns {number}
	 */
	getColorIndex(fraction, index, size) {
		const { colors, style } = this.settings;
		const last = colors.length - 1;
		if (!style.useColor) return 0;
		if (style.smoothGradient) return Math.ceil(last * fraction);
		return getStageColorIndex(index, size, colors.length);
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
	 * If several tables match, the last one wins.
	 * @param {Token} token
	 * @returns {{estimates: Estimate[], special: Estimate[]|null}}
	 */
	getTables(token) {
		const { estimations } = this.settings;
		let estimates = null;
		let special = null;
		for (const table of estimations) {
			if (!this.provider.matchesTable(token, table)) continue;
			if (table.ignoreColor) special = table.estimates;
			else estimates = table.estimates;
		}
		return { estimates: estimates ?? estimations[0].estimates, special };
	}

	/**
	 * Returns the estimate, its index and the number of estimates in its table.
	 * @param {Token} token
	 * @param {number} fraction
	 * @returns {{estimate: Estimate, index: number, size: number, isLowest: boolean, ownColor: string}}
	 *	`isLowest`: the token has no health left and no table says anything else about that, e.g. "Dying" for a condition.
	 *	`ownColor`: the estimate's own color. Tables with "Ignore Color" keep the one of the other table.
	 */
	getStage(token, fraction) {
		const { estimates, special } = this.getTables(token);
		let percent = Math.round(fraction * 1000) / 10;
		// Rounding must not kill or fully heal a token with a lot of health
		if (fraction > 0) percent = Math.max(percent, 0.1);
		if (fraction < 1) percent = Math.min(percent, 99.9);
		if (percent > 99 && percent < 100) {
			const last = estimates.at(-1);
			const previous = estimates.at(-2);
			if (last?.value === 100 && previous?.value >= 99) percent = previous.value;
		}
		const isStage = (e) => e.value >= percent;
		const specialEstimate = special?.find(isStage);
		const estimate = specialEstimate ?? estimates.find(isStage) ?? { value: percent, label: "" };
		const found = estimates.findIndex(isStage);
		const index = found === -1 ? Math.max(0, estimates.length - 1) : found;
		return {
			estimate,
			index,
			ownColor: estimates[index]?.color ?? "",
			size: estimates.length,
			isLowest: fraction === 0 && (estimate.value === 0 || (!specialEstimate && estimates.length > 1)),
		};
	}

	/**
	 * Returns if a token is dead.
	 * A token is dead if:
	 * (a) has the dead flag, which is set by a keybinding.
	 * (b) has been set as dead in combat (e.g. it has the skull icon, icon may vary from system to system) and the showDead setting is enabled
	 * (c) is a NPC without health and the NPCsJustDie setting is enabled
	 * @param {Token} token
	 * @param {boolean} isLowest	See {@link getStage}
	 * @returns {boolean}
	 */
	isDead(token, isLowest) {
		if (!this.provider.canDie(token)) return false;
		const { NPCsJustDie, showDead } = this.settings;
		if (token.document.getFlag(MODULE_ID, "dead")) return true;
		if (showDead && this.isDefeated(token)) return true;
		return NPCsJustDie
			&& isLowest
			&& !token.actor.hasPlayerOwner
			&& !token.document.getFlag(MODULE_ID, "dontMarkDead");
	}

	/** Whether the token is defeated in combat, or has the system's sign of it. */
	isDefeated(token) {
		if (token.combatant?.defeated || this.provider.tokenEffects(token)) return true;
		// Systems without a "dead" status: any effect with the icon chosen by the GM
		const { deathMarker } = this.settings;
		if (!this.provider.deathMarker.config || !deathMarker) return false;
		return !!token.actor.effects?.some((effect) => effect.active && effect.img === deathMarker);
	}
}
