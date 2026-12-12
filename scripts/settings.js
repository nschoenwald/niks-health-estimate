import { MODULE_ID } from "./context.js";
import * as forms from "./forms/_module.js";
import { addMenuSetting, addSetting } from "./utils.js";

/**
 * The labels of all status effects by id. `CONFIG.statusEffects` is an array which can also be read by id, so its
 * entries would list each of them twice. Some systems replace it with a plain object.
 * @returns {Record<string, string>}
 */
function getStatusEffects() {
	const { statusEffects } = CONFIG;
	const entries = Array.isArray(statusEffects)
		? statusEffects.map((status) => [status.id, status])
		: Object.entries(statusEffects);
	return Object.fromEntries(entries.map(([id, { name, label }]) => [id, _loc(name ?? label ?? id)]));
}

/**
 * Register all settings except those of the system's provider.
 * @param {HealthEstimate} manager
 */
export const registerSettings = function (manager) {
	const { ArrayField, BooleanField, NumberField, SchemaField, SetField, StringField } = foundry.data.fields;
	const { onSettingChange: onChange, provider } = manager;

	for (const [key, menu] of Object.entries({
		behaviorSettings: {
			label: "NHE.core.menuSettings.behaviorSettings.plural",
			icon: "fas fa-gear",
			type: forms.BehaviorSettings,
		},
		estimationSettings: {
			label: "NHE.core.estimationSettings.title",
			icon: "fas fa-scale-balanced",
			type: forms.EstimationSettings,
		},
		styleSettings: {
			label: "NHE.core.menuSettings.styleSettings.plural",
			icon: "fas fa-palette",
			type: forms.StyleSettings,
		},
	})) game.settings.registerMenu(MODULE_ID, key, { name: menu.label, restricted: true, ...menu });

	addSetting("display", {
		name: "NHE.SETTINGS.display.name",
		hint: "NHE.SETTINGS.display.hint",
		scope: "user",
		type: String,
		default: "default",
		choices: {
			default: "NHE.SETTINGS.display.options.default",
			always: "NHE.SETTINGS.display.options.always",
			nameplate: "NHE.SETTINGS.display.options.nameplate",
			disabled: "NHE.SETTINGS.display.options.disabled",
		},
		// Foundry calls this on every client, also when somebody else changes their own setting
		onChange: (value, options, userId) => {
			if (userId === game.userId) onChange();
		},
	});

	/* Whether the data of the original Health Estimate was copied, see migration.js */
	addMenuSetting("legacyMigrated", { type: Boolean, default: false });
	addMenuSetting("legacyUserMigrated", { scope: "user", type: Boolean, default: false });

	/* Settings for the main settings menu */
	const estimationFields = {
		name: new StringField({ label: "DOCUMENT.FIELDS.name.label", localize: true }),
		ignoreColor: new BooleanField({
			label: "NHE.core.estimationSettings.ignoreColor.name",
			hint: "NHE.core.estimationSettings.ignoreColor.hint",
			localize: true
		}),
		estimates: new ArrayField(
			new SchemaField({
				value: new NumberField({ required: true, min: 0, max: 100, nullable: false }),
				label: new StringField({ required: true })
			})
		),
		actorTypes: new SetField(new StringField({
			choices: Object.fromEntries(CONFIG.Actor.documentClass.TYPES
				.filter((t) => t !== "base" && !provider.filteredTypes.includes(t))
				.map((t) => {
					let label = CONFIG.Actor.typeLabels[t];
					label = label && game.i18n.has(label) ? _loc(label) : t;
					return [t, label];
				})),
			validationError: "must be a value in Actor.TYPES",
		}), {
			label: "NHE.core.estimationSettings.actorTypes",
			stacked: true
		}),
		statusEffects: new SetField(new StringField({
			choices: getStatusEffects(),
			validationError: "must be a value in CONFIG.statusEffects",
		}), {
			label: "NHE.core.estimationSettings.statusEffects",
			stacked: true
		})
	};
	if (provider.extraEstimationFields) {
		Object.assign(estimationFields, provider.extraEstimationFields);
	}
	addMenuSetting("core.estimations", {
		type: new ArrayField(
			new SchemaField(estimationFields),
			{
				empty: false,
				initial: provider.estimations
			}
		),
		onChange,
	});
	addSetting("core.tooltipPosition", {
		config: !game.modules.get("elevation-module")?.active,
		type: String,
		default: "default",
		choices: {
			left: "NHE.core.tooltipPosition.options.left",
			default: "NHE.core.tooltipPosition.options.default",
			right: "NHE.core.tooltipPosition.options.right",
		},
		onChange,
	});

	addSetting("core.addTemp", {
		config: provider.addTemp,
		type: Boolean,
		default: false,
		onChange,
	});
	const breakOnZeroMaxHP = provider.breakOnZeroMaxHP;
	addSetting("core.breakOnZeroMaxHP", {
		config: breakOnZeroMaxHP !== false,
		type: new StringField({
			required: true, initial: breakOnZeroMaxHP || "none", choices: {
				none: "NHE.core.breakOnZeroMaxHP.options.none",
				zero: "NHE.core.breakOnZeroMaxHP.options.zero",
				one: "NHE.core.breakOnZeroMaxHP.options.one",
				zeroOrOne: "NHE.core.breakOnZeroMaxHP.options.zeroOrOne"
			}}),
		onChange,
	});
	addSetting("core.hideVehicleHP", {
		name: "NHE.PF2E.hideVehicleHP.name",
		hint: "NHE.PF2E.hideVehicleHP.hint",
		config: provider.vehicleConfig,
		type: Boolean,
		default: false,
		onChange,
	});

	/* Settings for the behavior menu */
	addMenuSetting("core.combatOnly", {
		type: Boolean,
		default: false,
		onChange,
	});
	addMenuSetting("core.showDescription", {
		type: Number,
		default: 0,
		choices: {
			0: _loc("NHE.core.showDescription.choices.all"),
			1: _loc("NHE.core.showDescription.choices.GM"),
			2: _loc("NHE.core.showDescription.choices.Players"),
		},
		onChange,
	});
	addMenuSetting("core.showDescriptionTokenType", {
		type: Number,
		default: 0,
		choices: {
			0: _loc("NHE.core.showDescription.choices.all"),
			1: _loc("NHE.core.showDescription.choices.PC"),
			2: _loc("NHE.core.showDescription.choices.NPC"),
		},
		onChange,
	});
	addMenuSetting("core.deathState", {
		hint: provider.deathMarker.config
			? _loc("NHE.core.deathState.hint1", {
				setting: _loc("NHE.core.deathStateName.name"),
				setting2: _loc("NHE.core.deathMarker.name"),
			})
			: _loc("NHE.core.deathState.hint2", { setting: _loc("NHE.core.deathStateName.name") }),
		type: Boolean,
		default: provider.deathState,
		onChange,
	});
	addMenuSetting("core.deathStateName", {
		type: String,
		default: provider.deathStateName,
		onChange,
	});
	addMenuSetting("core.NPCsJustDie", {
		type: Boolean,
		hint: _loc("NHE.core.NPCsJustDie.hint", { setting: _loc("NHE.core.deathStateName.name") }),
		default: true,
		onChange,
	});
	addMenuSetting("core.deathMarker", {
		type: String,
		default: provider.deathMarker.default,
		onChange,
	});

	/* Settings for the custom menu */
	addMenuSetting("core.menuSettings.useColor", {
		type: Boolean,
		default: true,
		onChange,
	});
	addMenuSetting("core.menuSettings.scaleToGridSize", {
		type: Boolean,
		default: false,
		onChange,
	});
	addMenuSetting("core.menuSettings.gridSize", {
		type: Number,
		default: 100,
		onChange,
	});
	addMenuSetting("core.menuSettings.scaleToTokenSize", {
		type: Boolean,
		default: true,
		onChange,
	});
	addMenuSetting("core.menuSettings.scaleToZoom", {
		type: Boolean,
		default: false,
		onChange,
	});
	addMenuSetting("core.menuSettings.smoothGradient", {
		type: Boolean,
		default: true,
		onChange,
	});
	addMenuSetting("core.menuSettings.gradient", {
		type: Object,
		default: {
			colors: ["#FF0000", "#00FF00"],
			positions: [0, 1],
		},
	});
	addMenuSetting("core.menuSettings.mode", {
		type: String,
		default: "hsl",
		choices: {
			bez: "Bezier",
			rgb: "RGB",
			hsl: "HSL",
			lch: "LCH",
		},
	});
	addMenuSetting("core.menuSettings.deadColor", {
		type: String,
		default: "#990000",
	});
	addMenuSetting("core.menuSettings.outline", {
		type: String,
		default: "darken",
		choices: {
			darken: _loc("NHE.core.menuSettings.outline.darken"),
			brighten: _loc("NHE.core.menuSettings.outline.brighten"),
		},
		onChange,
	});
	addMenuSetting("core.menuSettings.outlineIntensity", {
		type: Number,
		default: 3,
	});
	addMenuSetting("core.menuSettings.position2", {
		type: String,
		default: "a",
		choices: {
			a: _loc("NHE.core.menuSettings.position.top"),
			b: _loc("NHE.core.menuSettings.position.middle"),
			c: _loc("NHE.core.menuSettings.position.bottom"),
		},
		onChange,
	});
	addMenuSetting("core.menuSettings.position", {
		type: Number,
		default: 0,
		onChange,
	});

	const getFonts = () => {
		const fontSources = {
			...CONFIG.fontDefinitions,
			...game.settings.get("core", "fonts"),
		};
		const fonts = Object.keys(fontSources).reduce((acc, font) => {
			acc[font] = font;
			return acc;
		}, {});

		const defaultFont = CONFIG.canvasTextStyle.fontFamily;
		if (!(defaultFont in fonts)) {
			fonts[defaultFont] = defaultFont;
		}

		return fonts;
	};
	addMenuSetting("core.menuSettings.fontFamily", {
		name: _loc("EDITOR.Font.Title"),
		type: String,
		default: CONFIG.canvasTextStyle.fontFamily,
		choices: getFonts(),
		onChange,
	});
	addMenuSetting("core.menuSettings.fontSize", {
		type: Number,
		default: 24,
		onChange,
	});

	/* Storage for important variables. All following settings are set and read programmatically and do not have associated UI */
	/* Default for variables.colors are pre-calculated with chroma.scale(['#F00','#0F0']).mode('hsl').colors(100)                 */
	/* Default for variables.outline are pre-calculated by running chroma(color).darken(3) on each color in variables.colors   */
	addMenuSetting("core.variables.colors", {
		type: Array,
		default: [
			"#ff0000",
			"#ff0500",
			"#ff0a00",
			"#ff0f00",
			"#ff1500",
			"#ff1a00",
			"#ff1f00",
			"#ff2400",
			"#ff2900",
			"#ff2e00",
			"#ff3400",
			"#ff3900",
			"#ff3e00",
			"#ff4300",
			"#ff4800",
			"#ff4d00",
			"#ff5200",
			"#ff5800",
			"#ff5d00",
			"#ff6200",
			"#ff6700",
			"#ff6c00",
			"#ff7100",
			"#ff7600",
			"#ff7c00",
			"#ff8100",
			"#ff8600",
			"#ff8b00",
			"#ff9000",
			"#ff9500",
			"#ff9b00",
			"#ffa000",
			"#ffa500",
			"#ffaa00",
			"#ffaf00",
			"#ffb400",
			"#ffb900",
			"#ffbf00",
			"#ffc400",
			"#ffc900",
			"#ffce00",
			"#ffd300",
			"#ffd800",
			"#ffde00",
			"#ffe300",
			"#ffe800",
			"#ffed00",
			"#fff200",
			"#fff700",
			"#fffc00",
			"#fcff00",
			"#f7ff00",
			"#f2ff00",
			"#edff00",
			"#e8ff00",
			"#e3ff00",
			"#deff00",
			"#d8ff00",
			"#d3ff00",
			"#ceff00",
			"#c9ff00",
			"#c4ff00",
			"#bfff00",
			"#b9ff00",
			"#b4ff00",
			"#afff00",
			"#aaff00",
			"#a5ff00",
			"#a0ff00",
			"#9bff00",
			"#95ff00",
			"#90ff00",
			"#8bff00",
			"#86ff00",
			"#81ff00",
			"#7cff00",
			"#76ff00",
			"#71ff00",
			"#6cff00",
			"#67ff00",
			"#62ff00",
			"#5dff00",
			"#58ff00",
			"#52ff00",
			"#4dff00",
			"#48ff00",
			"#43ff00",
			"#3eff00",
			"#39ff00",
			"#34ff00",
			"#2eff00",
			"#29ff00",
			"#24ff00",
			"#1fff00",
			"#1aff00",
			"#15ff00",
			"#0fff00",
			"#0aff00",
			"#05ff00",
			"#00ff00",
		],
		onChange,
	});
	addMenuSetting("core.variables.outline", {
		type: Array,
		default: [
			"#5a0000",
			"#5a0000",
			"#5a0000",
			"#5a0000",
			"#5a0000",
			"#5a0000",
			"#5a0000",
			"#5a0000",
			"#5a0000",
			"#5a0000",
			"#5a0000",
			"#5a0000",
			"#5a0000",
			"#5a0000",
			"#5a0000",
			"#5a0000",
			"#5b0000",
			"#5b0000",
			"#5b0000",
			"#5b0000",
			"#5c0000",
			"#5c0000",
			"#5c0000",
			"#5d0000",
			"#5d0000",
			"#5e0000",
			"#5e0000",
			"#5e0000",
			"#5f0100",
			"#5f0a00",
			"#5f1400",
			"#601a00",
			"#601f00",
			"#602500",
			"#602900",
			"#612e00",
			"#613300",
			"#613800",
			"#613c00",
			"#614000",
			"#614500",
			"#614900",
			"#614d00",
			"#615200",
			"#615600",
			"#615a00",
			"#615e00",
			"#616300",
			"#606700",
			"#606b00",
			"#5d6d00",
			"#596d00",
			"#556d00",
			"#506d00",
			"#4c6d00",
			"#476d00",
			"#426c00",
			"#3c6c00",
			"#376c00",
			"#326c00",
			"#2c6c00",
			"#256b00",
			"#1e6b00",
			"#136b00",
			"#056b00",
			"#006a00",
			"#006a00",
			"#006a00",
			"#006a00",
			"#006a00",
			"#006900",
			"#006900",
			"#006900",
			"#006900",
			"#006800",
			"#006800",
			"#006800",
			"#006800",
			"#006800",
			"#006700",
			"#006700",
			"#006700",
			"#006700",
			"#006700",
			"#006700",
			"#006600",
			"#006600",
			"#006600",
			"#006600",
			"#006600",
			"#006600",
			"#006600",
			"#006600",
			"#006600",
			"#006600",
			"#006600",
			"#006600",
			"#006600",
			"#006600",
			"#006600",
		],
		onChange,
	});
	addMenuSetting("core.variables.deadColor", {
		type: String,
		default: "#990000",
		onChange,
	});
	addMenuSetting("core.variables.deadOutline", {
		type: String,
		default: "#340000",
		onChange,
	});
};
