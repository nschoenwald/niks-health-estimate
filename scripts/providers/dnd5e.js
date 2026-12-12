import { getSetting } from "../context.js";
import EstimationProvider from "./templates/Base.js";

const { SetField, StringField } = foundry.data.fields;

export default class dnd5eEstimationProvider extends EstimationProvider {
	addTemp = true;

	breakOnZeroMaxHP = "zero";

	estimations = [
		...this.estimations,
		{
			name: "Vehicles",
			estimates: [
				{ value: 0, label: _loc("NHE.core.estimates.vehicles.0") },
				{ value: 20, label: _loc("NHE.core.estimates.vehicles.1") },
				{ value: 40, label: _loc("NHE.core.estimates.vehicles.2") },
				{ value: 60, label: _loc("NHE.core.estimates.vehicles.3") },
				{ value: 80, label: _loc("NHE.core.estimates.vehicles.4") },
				{ value: 100, label: _loc("NHE.core.estimates.vehicles.5") },
			],
			actorTypes: ["vehicle"]
		},
	];

	extraEstimationFields = {
		creatureTypes: new SetField(new StringField({
			choices: Object.fromEntries(
				Object.entries(CONFIG.DND5E.creatureTypes)
					.map(([key, data]) => ([key, data.label]))),
			validationError: "must be a value in CONFIG.DND5E.creatureTypes",
		}), {
			label: "NHE.DND5E.creatureTypes",
			stacked: true
		}),
		customCreatureTypes: new SetField(new StringField(), {
			label: "NHE.DND5E.customCreatureTypes",
			stacked: true
		}),
	};

	filteredTypes = ["encounter", "faction", "group"];

	vehicleConfig = true;

	fraction(token) {
		const hp = token.actor.system.attributes.hp;
		// Maximum HP reduced to 0, e.g. by a vampire's bite
		if (hp.max > 0 && hp.effectiveMax <= 0) return 0;
		const temp = getSetting("core.addTemp") ? Number(hp.temp) || 0 : 0;
		return Math.min((hp.value + temp) / hp.effectiveMax, 1);
	}

	breakCondition(token) {
		return super.breakCondition(token) || this.breakAttribute(token) === null;
	}

	getTokenEstimate(token, estimation) {
		const { creatureTypes, customCreatureTypes } = estimation;
		const { value, custom } = token.actor.system.details?.type ?? {};

		if (creatureTypes.size && creatureTypes.has(value)) return true;
		if (custom && customCreatureTypes.size) {
			const slug = custom.slugify();
			if (customCreatureTypes.some((type) => type.slugify() === slug)) return true;
		}
		return super.getTokenEstimate(token, estimation);
	}
}
