/* global chroma, Grapick */
import { MODULE_ID } from "../context.js";
import { BaseSettingsForm } from "./base.js";

/** Settings without a form field of the same name are saved separately, see #onSubmit. */
const MENU_SETTINGS = [
	"useColor",
	"smoothGradient",
	"gradient",
	"deadColor",
	"fontFamily",
	"fontSize",
	"position",
	"position2",
	"mode",
	"outline",
	"outlineIntensity",
	"scaleToGridSize",
	"gridSize",
	"scaleToTokenSize",
	"scaleToZoom",
];
const VARIABLES = ["colors", "outline", "deadColor", "deadOutline"];

/** Number of steps of the sample's animation, see niks-health-estimate.css. */
const FRAMES = 6;

export default class StyleSettings extends BaseSettingsForm {
	path = "core.menuSettings";

	/** The colors from the worst to the best estimate, and their outlines. */
	#colors = [];
	#outlines = [];

	/** The gradient editor */
	#grapick;

	static DEFAULT_OPTIONS = {
		id: `${MODULE_ID}-style-form`,
		actions: {
			reset: StyleSettings.#reset,
		},
		form: {
			handler: StyleSettings.#onSubmit,
		},
		window: {
			icon: "fas fa-palette",
			title: "NHE.core.menuSettings.styleSettings.plural",
			resizable: true
		},
	};

	static PARTS = {
		form: { template: `modules/${MODULE_ID}/templates/style-settings.hbs` },
		...BaseSettingsForm.PARTS,
	};

	async _prepareContext(options) {
		const context = {
			deadText: game.settings.get(MODULE_ID, "core.deathStateName"),
			buttons: this._getButtons(),
		};
		for (const key of MENU_SETTINGS) {
			const { choices } = game.settings.settings.get(`${MODULE_ID}.${this.path}.${key}`);
			context[key] = choices ? this.prepSelection(key) : this.prepSetting(key);
		}
		return context;
	}

	/** The form field with a name */
	#field(name) {
		return this.element.querySelector(`[name="${name}"]`);
	}

	async _onRender(context, options) {
		await super._onRender(context, options);
		this.#createGradientEditor(context.gradient.value);
		for (const name of ["useColor", "scaleToGridSize"]) {
			this.#field(name).addEventListener("change", () => this.#toggleFields());
		}
		for (const name of ["mode", "outlineMode", "outlineIntensity", "smoothGradient"]) {
			this.#field(name).addEventListener("change", () => this.#updateColors());
		}
		for (const name of ["useColor", "deadColor", "fontFamily", "fontSize"]) {
			this.#field(name).addEventListener("change", () => this.#updateSample());
		}
		this.#toggleFields();
		this.#updateColors();
	}

	#createGradientEditor({ colors, positions }) {
		this.#grapick = new Grapick({ el: this.element.querySelector(".gradient-controls") });
		// The color input's own change event is handled by Grapick, this previews the color while choosing
		this.#grapick.setColorPicker((handler) => {
			const input = handler.getEl().querySelector("[data-toggle=handler-color]");
			input.addEventListener("input", () => handler.setColor(input.value, 0));
		});
		// A color input only accepts hex colors
		colors.forEach((color, i) => this.#grapick.addHandler(positions[i] * 100, chroma(color).hex(), false));
		this.#grapick.on("change", () => this.#updateColors());
	}

	/** Hide the fields which have no effect at the moment. */
	#toggleFields() {
		const useColor = this.#field("useColor").checked;
		for (const group of this.element.querySelectorAll("[data-color-only]")) group.hidden = !useColor;
		this.#field("gridSize").closest(".form-group").hidden = !this.#field("scaleToGridSize").checked;
	}

	/* -------------------------------------------- */
	/*  Colors                                      */
	/* -------------------------------------------- */

	/** The points of the gradient from left to right */
	#getGradient() {
		const handlers = [...this.#grapick.getHandlers()].sort((a, b) => a.position - b.position);
		return {
			colors: handlers.map((handler) => handler.color),
			positions: handlers.map((handler) => Math.round(handler.position) / 100),
		};
	}

	/**
	 * Calculate the colors of the gradient.
	 * @param {number} amount
	 * @returns {string[]}
	 */
	#calculateColors(amount) {
		const { colors, positions } = this.#getGradient();
		if (colors.length === 1 || amount === 1) return Array(amount).fill(chroma(colors.at(-1)).hex());
		const mode = this.#field("mode").value;
		const scale = mode === "bez" ? chroma.bezier(colors).scale() : chroma.scale(colors).mode(mode);
		return scale.domain(positions).colors(amount);
	}

	/**
	 * The outline of a color
	 * @param {string} color
	 * @returns {string}
	 */
	#getOutline(color) {
		return chroma(color)[this.#field("outlineMode").value](Number(this.#field("outlineIntensity").value)).hex();
	}

	#updateColors() {
		// Keep the last colors while all points of the gradient are deleted
		if (this.#grapick.getHandlers().length) {
			const amount = this.#field("smoothGradient").checked
				? 100
				: game.settings.get(MODULE_ID, "core.estimations")[0].estimates.length;
			this.#colors = this.#calculateColors(amount);
		}
		this.#outlines = this.#colors.map((color) => this.#getOutline(color));

		this.element.querySelector(".gradient-example").replaceChildren(...this.#colors.map((color) => {
			const span = document.createElement("span");
			span.style.backgroundColor = color;
			return span;
		}));
		this.#updateSample();
	}

	/** Show what the estimates will look like. */
	#updateSample() {
		const sample = this.element.querySelector(".estimate-sample");
		sample.style.fontFamily = `"${this.#field("fontFamily").value}"`;
		sample.style.fontSize = `${this.#field("fontSize").value}px`;

		const deadColor = this.#field("deadColor").value;
		sample.style.setProperty("--nhe-dead", deadColor);
		sample.style.setProperty("--nhe-dead-outline", this.#getOutline(deadColor));
		for (let i = 0; i < FRAMES; i++) {
			const index = Math.round((i / (FRAMES - 1)) * (this.#colors.length - 1));
			sample.style.setProperty(`--nhe-frame-${i}`, this.#colors[index]);
			sample.style.setProperty(`--nhe-frame-${i}-outline`, this.#outlines[index]);
		}
	}

	/* -------------------------------------------- */
	/*  Saving                                      */
	/* -------------------------------------------- */

	/** @this {StyleSettings} */
	static async #reset() {
		await this.resetSettings([
			...MENU_SETTINGS.map((key) => `core.menuSettings.${key}`),
			...VARIABLES.map((key) => `core.variables.${key}`),
		]);
	}

	/** @this {StyleSettings} */
	static async #onSubmit(event, form, formData) {
		const { outlineMode, ...settings } = formData.object;
		const updates = Object.fromEntries(Object.entries(settings).map(([key, value]) => [`core.menuSettings.${key}`, value]));
		updates["core.menuSettings.outline"] = outlineMode;

		const gradient = this.#getGradient();
		if (gradient.colors.length) updates["core.menuSettings.gradient"] = gradient;

		const { deadColor, useColor } = settings;
		Object.assign(updates, useColor
			? {
				"core.variables.colors": this.#colors,
				"core.variables.outline": this.#outlines,
				"core.variables.deadColor": deadColor,
				"core.variables.deadOutline": this.#getOutline(deadColor),
			}
			: {
				"core.variables.colors": ["#FFFFFF"],
				"core.variables.outline": ["#000000"],
				"core.variables.deadColor": "#FFFFFF",
				"core.variables.deadOutline": "#000000",
			});
		await this.saveSettings(updates);
	}
}
