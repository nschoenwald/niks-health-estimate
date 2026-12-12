import { MODULE_ID } from "./context.js";

/**
 * Shorthand for game.settings.register().
 * Default data: {scope: "world", config: true}
 * @param {string} key
 * @param {object} data
 */
export function addSetting(key, data) {
	const commonData = {
		name: _loc(`NHE.${key}.name`),
		hint: _loc(`NHE.${key}.hint`),
		scope: "world",
		config: true,
	};
	game.settings.register(MODULE_ID, key, Object.assign(commonData, data));
}

/**
 * Like {@link addSetting}, for settings which are only shown in one of the module's own windows.
 * @param {string} key
 * @param {object} data
 */
export function addMenuSetting(key, data) {
	addSetting(key, { config: false, ...data });
}

/**
 * Check whether the entry is an empty string or a falsey value
 * @param {string} string
 * @returns {boolean}
 */
export function isEmpty(string) {
	return !string || string.length === 0 || /^\s*$/.test(string);
}

/**
 * Repositions the token's elevation tooltip.
 * @param {Token} token 	The token being refreshed
 * @param {string} position	"left", "default" or "right"
 * @param {boolean} force 	Flag that enforces the default position. It is meant to avoid conflict with any modules that change the value.
 */
export function repositionTooltip(token, position, force = false) {
	if (!token.tooltip) return;
	const { width } = token.document.getSize();
	const offset = 0.35 / Math.max(1, token.document.width);
	if (position === "left") token.tooltip.x = width * (-offset);
	else if (position === "right") token.tooltip.x = width * (1 + offset);
	else if (force && position === "default") token.tooltip.x = width / 2;
}
