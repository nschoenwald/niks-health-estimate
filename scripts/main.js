import { LEGACY_ID, MODULE_ID, MODULE_NAME } from "./context.js";
import { HealthEstimate } from "./health-estimate.js";
import { registerKeybindings } from "./keybindings.js";
import { migrate } from "./migration.js";
import { registerTokenConfigTab } from "./token-config.js";

/** The module stays off while the original Health Estimate is active, since both would draw estimates. */
const isLegacyActive = () => !!game.modules.get(LEGACY_ID)?.active;

Hooks.once("i18nInit", () => {
	if (isLegacyActive()) return;
	registerKeybindings();
	registerTokenConfigTab();
});

Hooks.once("setup", () => {
	if (isLegacyActive()) return;
	const manager = new HealthEstimate();
	game.modules.get(MODULE_ID).api = manager;
	// Other modules can add providers for their systems here, see HealthEstimate#registerProvider
	Hooks.callAll(`${MODULE_ID}.registerProviders`, manager);
	manager.activate();
});

Hooks.once("ready", () => {
	if (isLegacyActive()) {
		console.warn(`${MODULE_NAME} | Turned off because the original Health Estimate is active.`);
		if (game.user.isGM) ui.notifications.warn("NHE.notifications.legacyActive", { localize: true, permanent: true });
		return;
	}
	migrate();
});
