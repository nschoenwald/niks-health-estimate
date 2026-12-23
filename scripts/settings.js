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
 * The look of the estimates, edited in the Style Settings. The colors of the estimates are calculated from it, see
 * colors.js.
 * @returns {SchemaField}
 */
function createStyleField() {
	const { ArrayField, BooleanField, NumberField, SchemaField, StringField } = foundry.data.fields;
	const number = (initial, options = {}) => new NumberField({ required: true, nullable: false, initial, ...options });
	const choice = (initial, choices) => new StringField({ required: true, initial, choices });
	return new SchemaField({
		useColor: new BooleanField({ initial: true }),
		smoothGradient: new BooleanField({ initial: true }),
		gradient: new SchemaField({
			colors: new ArrayField(new StringField(), { initial: ["#FF0000", "#00FF00"] }),
			positions: new ArrayField(number(0, { min: 0, max: 1 }), { initial: [0, 1] }),
		}),
		mode: choice("hsl", ["bez", "rgb", "hsl", "lch"]),
		deadColor: new StringField({ required: true, blank: false, initial: "#990000" }),
		outline: choice("darken", ["darken", "brighten"]),
		outlineIntensity: number(3, { min: 0, max: 10 }),
		fontFamily: new StringField({ required: true, blank: false, initial: CONFIG.canvasTextStyle.fontFamily }),
		fontSize: number(24, { min: 1 }),
		position2: choice("a", ["a", "b", "c"]),
		position: number(0),
		scaleToGridSize: new BooleanField({ initial: false }),
		gridSize: number(100, { min: 1 }),
		scaleToTokenSize: new BooleanField({ initial: true }),
		scaleToZoom: new BooleanField({ initial: false }),
	});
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
				label: new StringField({ required: true }),
				color: new StringField({ required: true, initial: "" }),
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

	addMenuSetting("core.style", { type: createStyleField(), onChange });
};
