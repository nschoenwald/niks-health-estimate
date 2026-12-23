import { getSetting } from "../context.js";
import { createVehicleTable } from "./_shared.js";
import EstimationProvider from "./templates/Base.js";

const { SetField, StringField } = foundry.data.fields;

export default class swadeEstimationProvider extends EstimationProvider {
	deathStateName = _loc("SWADE.Incap");

	estimations = [
		{
			estimates: [
				{ value: 0, label: _loc("SWADE.Incap") },
				{ value: 25, label: _loc("NHE.core.estimates.states.1") },
				{ value: 50, label: _loc("NHE.core.estimates.states.2") },
				{ value: 99, label: _loc("NHE.core.estimates.states.3") },
				{ value: 100, label: _loc("NHE.core.estimates.states.5") },
			],
		},
		createVehicleTable("Vehicles", ["vehicle"]),
	];

	extraEstimationFields = {
		swid: new SetField(new StringField(), {
			label: "SWADE.SWID.Long",
			stacked: true
		}),
	};

	vehicleConfig = true;

	fraction(token) {
		const hp = token.actor.system.wounds;
		let maxHP = Math.max(hp.max, 1);
		if (hp.max || token.actor.system.wildcard) {
			const defaultWildCardMaxWounds = getSetting("swade.defaultWildCardMaxWounds");
			maxHP = 1 + (hp.max || defaultWildCardMaxWounds);
		}
		return (maxHP - hp.value) / maxHP;
	}

	get settings() {
		return {
			"swade.defaultWildCardMaxWounds": {
				type: Number,
				default: 3,
				range: {
					min: 1,
					max: 10,
				},
			},
		};
	}

	getConditions(token, table) {
		const { swid } = table;
		return [
			...super.getConditions(token, table),
			swid.size ? token.actor.items.some((i) => swid.has(i.system.swid)) : null,
		];
	}

	tokenEffects(token) {
		return token.actor.statuses.intersects(new Set(["incapacitated", "dead"]));
	}
}
