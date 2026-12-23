import { MODULE_ID } from "./context.js";

/** Add the module's tab to the navigation of the token configuration. Called once in the `i18nInit` hook. */
export function registerTokenConfigTab() {
	const tab = { id: MODULE_ID, label: _loc("NHE.core.estimates.plural"), icon: "fas fa-scale-balanced" };
	const { PrototypeTokenConfig, TokenConfig } = foundry.applications.sheets;
	for (const { TABS } of [TokenConfig, PrototypeTokenConfig]) TABS.sheet.tabs.push({ ...tab });

	Hooks.on("renderTokenConfig", (app, element, context, options) => addTab(app, element, context.document, options));
	Hooks.on("renderPrototypeTokenConfig", (app, element, context, options) =>
		addTab(app, element, context.source, options));
}

/**
 * Add the content of the module's tab.
 * @param {ApplicationV2} app
 * @param {HTMLElement} element
 * @param {object} token	The token document or the prototype token's source
 * @param {object} options
 */
async function addTab(app, element, token, options) {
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
