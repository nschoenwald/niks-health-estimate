/* global chroma, Grapick */
import { calculateColors, getOutline, hasOwnColors } from "../colors.js";
import { MODULE_ID } from "../context.js";
import { BaseSettingsForm } from "./base.js";

const SETTING = "core.style";

/** Number of steps of the sample's animation, see niks-health-estimate.css. */
const FRAMES = 6;

export default class StyleSettings extends BaseSettingsForm {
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
		const style = game.settings.get(MODULE_ID, SETTING);
		const context = {
			deadText: game.settings.get(MODULE_ID, "core.deathStateName"),
			gradient: style.gradient,
			buttons: this._getButtons(),
		};
		const choices = this.#getChoices(style);
		for (const [key, value] of Object.entries(style)) {
			if (key === "gradient") continue;
			const path = `NHE.core.menuSettings.${key}`;
			context[key] = { value, choices: choices[key], name: _loc(`${path}.name`), hint: _loc(`${path}.hint`) };
		}
		context.fontFamily.name = _loc("EDITOR.Font.Title");
		return context;
	}

	/** The options of all dropdowns */
	#getChoices({ fontFamily }) {
		const path = "NHE.core.menuSettings";
		const fonts = [
			...Object.keys(CONFIG.fontDefinitions),
			...Object.keys(game.settings.get("core", "fonts")),
			CONFIG.canvasTextStyle.fontFamily,
			fontFamily, // Keeps a font which isn't installed anymore
		];
		return {
			mode: { bez: "Bezier", rgb: "RGB", hsl: "HSL", lch: "LCH" },
			outline: { darken: _loc(`${path}.outline.darken`), brighten: _loc(`${path}.outline.brighten`) },
			position2: {
				a: _loc(`${path}.position.top`),
				b: _loc(`${path}.position.middle`),
				c: _loc(`${path}.position.bottom`),
			},
			fontFamily: Object.fromEntries(fonts.map((font) => [font, font])),
		};
	}

	/** The form field with a name */
	#field(name) {
		return this.element.querySelector(`[name="${name}"]`);
	}

	async _onRender(context, options) {
		await super._onRender(context, options);
		this.#createGradientEditor(context.gradient);
		for (const name of ["useColor", "scaleToGridSize"]) {
			this.#field(name).addEventListener("change", () => this.#toggleFields());
		}
		for (const name of ["mode", "outline", "outlineIntensity", "smoothGradient", "deadColor"]) {
			this.#field(name).addEventListener("change", () => this.#updateColors());
		}
		for (const name of ["fontFamily", "fontSize"]) {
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

	/** The last gradient with at least one point */
	#gradient;

	/** The points of the gradient from left to right. The last ones while all points are deleted. */
	#getGradient() {
		const handlers = [...this.#grapick.getHandlers()].sort((a, b) => a.position - b.position);
		if (handlers.length) this.#gradient = {
			colors: handlers.map((handler) => handler.color),
			positions: handlers.map((handler) => Math.round(handler.position) / 100),
		};
		return this.#gradient;
	}

	/** The colors of what's entered at the moment */
	#colors;

	#calculateColors() {
		const { estimates } = game.settings.get(MODULE_ID, "core.estimations")[0];
		const style = {
			useColor: true,
			gradient: this.#getGradient(),
			mode: this.#field("mode").value,
			smoothGradient: this.#field("smoothGradient").checked,
			deadColor: this.#field("deadColor").value,
			outline: this.#field("outline").value,
			outlineIntensity: Number(this.#field("outlineIntensity").value),
		};
		this.#colors = calculateColors(style, estimates.length);
		if (!hasOwnColors(style)) return;
		for (const [i, { color }] of estimates.entries()) {
			if (!color) continue;
			this.#colors.colors[i] = color;
			this.#colors.outlines[i] = getOutline(color, style);
		}
	}

	#updateColors() {
		this.#calculateColors();
		this.element.querySelector(".gradient-example").replaceChildren(...this.#colors.colors.map((color) => {
			const span = document.createElement("span");
			span.style.backgroundColor = color;
			return span;
		}));
		this.#updateSample();
	}

	/** Show what the estimates will look like. */
	#updateSample() {
		const { colors, outlines, deadColor, deadOutline } = this.#colors;
		const sample = this.element.querySelector(".estimate-sample");
		sample.style.fontFamily = `"${this.#field("fontFamily").value}"`;
		sample.style.fontSize = `${this.#field("fontSize").value}px`;
		sample.style.setProperty("--nhe-dead", deadColor);
		sample.style.setProperty("--nhe-dead-outline", deadOutline);
		for (let i = 0; i < FRAMES; i++) {
			const index = Math.round((i / (FRAMES - 1)) * (colors.length - 1));
			sample.style.setProperty(`--nhe-frame-${i}`, colors[index]);
			sample.style.setProperty(`--nhe-frame-${i}-outline`, outlines[index]);
		}
	}

	/* -------------------------------------------- */
	/*  Saving                                      */
	/* -------------------------------------------- */

	/** @this {StyleSettings} */
	static async #reset() {
		await this.resetSettings([SETTING]);
	}

	/** @this {StyleSettings} */
	static async #onSubmit(event, form, formData) {
		const { deadColor, ...style } = formData.object;
		await this.saveSettings({
			[SETTING]: {
				...style,
				deadColor: deadColor || undefined, // An empty color picker resets it
				gradient: this.#getGradient(),
			},
		});
	}
}
