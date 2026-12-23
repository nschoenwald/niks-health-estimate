import { getSetting } from "../context.js";
import { createVehicleTable } from "./_shared.js";
import EstimationProvider from "./templates/Base.js";

const { SetField, StringField } = foundry.data.fields;

export default class drawsteelEstimationProvider extends EstimationProvider {
	breakOnZeroMaxHP = "zero";

	estimations = [
		{
			estimates: [
				{ value: 0, label: _loc("NHE.core.estimates.states.0") },
				{ value: 33, label: _loc("DRAW_STEEL.ActiveEffect.StaminaEffects.Dying") },
				{ value: 66, label: _loc("DRAW_STEEL.ActiveEffect.StaminaEffects.Winded") },
				{ value: 99, label: _loc("NHE.core.estimates.states.4") },
				{ value: 100, label: _loc("NHE.core.estimates.states.5") },
			],
		},
		{
			name: "NPCs",
			estimates: [
				{ value: 0, label: _loc("NHE.core.estimates.states.0") },
				{ value: 25, label: _loc("DRAW_STEEL.ActiveEffect.StaminaEffects.Dying") },
				{ value: 50, label: _loc("DRAW_STEEL.ActiveEffect.StaminaEffects.Winded") },
				{ value: 99, label: _loc("NHE.core.estimates.states.4") },
				{ value: 100, label: _loc("NHE.core.estimates.states.5") },
			],
			actorTypes: ["npc", "retainer"]
		},
		createVehicleTable("Objects", ["object"]),
		{
			name: "Unconscious",
			ignoreColor: true,
			estimates: [{ value: 100, label: _loc("EFFECT.StatusUnconscious") }],
			statusEffects: ["sleep"]
		},
	];

	extraEstimationFields = {
		keywords: new SetField(new StringField({
			choices: CONFIG.DRAW_STEEL.monsters.keywords,
			validationError: "must be a value in CONFIG.DRAW_STEEL.monsters.keywords",
		}), {
			label: "DRAW_STEEL.Actor.npc.FIELDS.monster.keywords.label",
			stacked: true
		})
	};

	filteredTypes = ["party"];

	vehicleTypes = ["object"];

	fraction(token) {
		const stamina = token.actor.system.stamina;
		return (stamina.value - stamina.min) / (stamina.max - stamina.min);
	}

	get settings() {
		return {
			"draw-steel.hideObjectHP": {
				type: Boolean,
				default: true,
			}
		};
	}

	breakCondition(token) {
		return (token.actor.type === "object" && getSetting("draw-steel.hideObjectHP"))
			|| super.breakCondition(token)
			|| this.breakAttribute(token) === null;
	}

	breakAttribute(token) {
		return token.actor.system.stamina.max;
	}

	getConditions(token, table) {
		const { keywords } = table;
		const { keywords: tokenKeywords } = token.actor.system;
		return [
			...super.getConditions(token, table),
			keywords.size ? !!tokenKeywords && keywords.intersects(new Set(tokenKeywords)) : null,
		];
	}
}
