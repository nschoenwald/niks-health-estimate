import { LEGACY_ID, MODULE_ID, MODULE_NAME } from "./context.js";
import { HealthEstimate } from "./health-estimate.js";
import { registerKeybindings } from "./keybindings.js";
import { migrateFromLegacy } from "./migration.js";

/** The module stays off while the original Health Estimate is active, since both would draw estimates. */
const isLegacyActive = () => !!game.modules.get(LEGACY_ID)?.active;

Hooks.once("i18nInit", () => {
	if (isLegacyActive()) return;
	registerKeybindings();

	const tab = { id: MODULE_ID, label: _loc("NHE.core.estimates.plural"), icon: "fas fa-scale-balanced" };
	const { PrototypeTokenConfig, TokenConfig } = foundry.applications.sheets;
	for (const { TABS } of [TokenConfig, PrototypeTokenConfig]) TABS.sheet.tabs.push({ ...tab });
});

Hooks.once("setup", () => {
	if (isLegacyActive()) return;
	const manager = new HealthEstimate();
	game.modules.get(MODULE_ID).api = manager;
	manager.activate();
});

Hooks.once("ready", () => {
	if (isLegacyActive()) {
		console.warn(`${MODULE_NAME} | Turned off because the original Health Estimate is active.`);
		if (game.user.isGM) ui.notifications.warn("NHE.notifications.legacyActive", { localize: true, permanent: true });
		return;
	}
	migrateFromLegacy();
});
