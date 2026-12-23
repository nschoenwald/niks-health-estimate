import { getSetting } from "../context.js";
import { createConditionTable, createVehicleTable } from "./_shared.js";
import EstimationProvider from "./templates/Base.js";

const { SetField, StringField } = foundry.data.fields;

export default class D35EEstimationProvider extends EstimationProvider {
	addTemp = true;

	breakOnZeroMaxHP = "zero";

	estimations = [
		...this.estimations,
		createVehicleTable("Objects", ["object"]),
		createConditionTable(_loc("D35E.Disabled"), ["disabled"]),
		createConditionTable(_loc("D35E.Staggered"), ["staggered"]),
		createConditionTable(_loc("D35E.Unconscious"), ["unconscious"]),
	];

	extraEstimationFields = {
		creatureTypes: new SetField(new StringField({
			choices: Object.values(CONFIG.D35E.creatureTypes),
			validationError: "must be a value in CONFIG.D35E.creatureTypes",
		}), {
			label: "NHE.DND5E.creatureTypes",
			stacked: true
		}),
		customCreatureTypes: new SetField(new StringField(), {
			label: "NHE.DND5E.customCreatureTypes",
			stacked: true
		}),
	};

	filteredTypes = ["trap"];

	vehicleTypes = ["object"];

	fraction(token) {
		const hp = token.actor.system.attributes.hp;
		let addTemp = 0;
		let addNonlethal = 0;
		if (getSetting("core.addTemp")) {
			addTemp = hp.temp;
		}
		if (getSetting("PF1.addNonlethal")) {
			addNonlethal = hp.nonlethal;
		}
		return (hp.value - addNonlethal + addTemp) / hp.max;
	}

	get settings() {
		return {
			"PF1.addNonlethal": {
				type: Boolean,
				default: true,
			},
		};
	}

	getConditions(token, table) {
		const { creatureTypes, customCreatureTypes } = table;
		const { type } = token.actor.system.details;
		const types = new Set(type ? type.split(",").map((type) => type.trim()) : []);
		return [
			...super.getConditions(token, table),
			creatureTypes.size || customCreatureTypes.size
				? creatureTypes.intersects(types) || customCreatureTypes.intersects(types)
				: null,
		];
	}
}
