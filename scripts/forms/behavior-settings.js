import { getManager, MODULE_ID } from "../context.js";
import { BaseSettingsForm } from "./base.js";

export default class BehaviorSettings extends BaseSettingsForm {
	static DEFAULT_OPTIONS = {
		id: `${MODULE_ID}-behavior-form`,
		actions: {
			reset: BehaviorSettings.#reset,
		},
		window: {
			icon: "fas fa-gear",
			title: "NHE.core.menuSettings.behaviorSettings.plural",
		},
	};

	static PARTS = {
		form: { template: `modules/${MODULE_ID}/templates/behavior-settings.hbs` },
		...BaseSettingsForm.PARTS,
	};

	async _prepareContext(options) {
		return {
			combatOnly: this.prepSetting("combatOnly"),
			showDescription: this.prepSelection("showDescription"),
			showDescriptionTokenType: this.prepSelection("showDescriptionTokenType"),
			deathState: this.prepSetting("deathState"),
			deathStateName: this.prepSetting("deathStateName"),
			NPCsJustDie: this.prepSetting("NPCsJustDie"),
			deathMarkerEnabled: getManager().provider.deathMarker.config,
			deathMarker: this.prepSetting("deathMarker"),
			buttons: this._getButtons(),
		};
	}

	/** @this {BehaviorSettings} */
	static async #reset() {
		await this.resetSettings([
			"core.combatOnly",
			"core.showDescription",
			"core.showDescriptionTokenType",
			"core.deathState",
			"core.deathStateName",
			"core.NPCsJustDie",
			"core.deathMarker",
		]);
	}
}
