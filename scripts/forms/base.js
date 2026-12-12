import { MODULE_ID, MODULE_NAME } from "../context.js";

const { ApplicationV2, HandlebarsApplicationMixin } = foundry.applications.api;

/** Base class of the module's settings windows. */
export class BaseSettingsForm extends HandlebarsApplicationMixin(ApplicationV2) {
	path = "core";

	static DEFAULT_OPTIONS = {
		classes: ["form", MODULE_ID],
		position: {
			width: 560,
			height: "auto",
		},
		form: {
			handler: BaseSettingsForm.#onSubmit,
			closeOnSubmit: true,
		},
		tag: "form",
		window: {
			contentClasses: ["standard-form"],
		},
	};

	static PARTS = {
		footer: {
			template: "templates/generic/form-footer.hbs",
		},
	};

	_getButtons() {
		return [
			{ type: "submit", icon: "fa-solid fa-save", label: "SETTINGS.Save" },
			{ type: "reset", action: "reset", icon: "fa-solid fa-undo", label: "SETTINGS.Reset" },
		];
	}

	get title() {
		return `${MODULE_NAME}: ${_loc(this.options.window.title)}`;
	}

	prepSelection(key) {
		const { choices } = game.settings.settings.get(`${MODULE_ID}.${this.path}.${key}`);
		const { value, name, hint } = this.prepSetting(key);
		const select = Object.entries(choices).map(([key, value]) => ({ key, value }));
		return { select, name, hint, selected: value };
	}

	prepSetting(key) {
		const path = `${this.path}.${key}`;
		const { name, hint } = game.settings.settings.get(`${MODULE_ID}.${path}`);
		return {
			value: game.settings.get(MODULE_ID, path),
			name,
			hint,
		};
	}

	/**
	 * Save several settings.
	 * @param {Record<string, any>} settings	Values by setting key. `undefined` resets a setting to its default.
	 */
	async saveSettings(settings) {
		await Promise.all(Object.entries(settings).map(([key, value]) => game.settings.set(MODULE_ID, key, value)));
	}

	/**
	 * Reset settings to their defaults and close the window.
	 * @param {string[]} keys
	 */
	async resetSettings(keys) {
		await this.saveSettings(Object.fromEntries(keys.map((key) => [key, undefined])));
		await this.close();
	}

	/**
	 * Executes on form submission
	 * @this {BaseSettingsForm}
	 * @param {Event} event - the form submission event
	 * @param {HTMLFormElement} form
	 * @param {Object} formData - the form data
	 */
	static async #onSubmit(event, form, formData) {
		const settings = Object.entries(formData.object).map(([key, value]) => [`core.${key}`, value]);
		await this.saveSettings(Object.fromEntries(settings));
	}
}
