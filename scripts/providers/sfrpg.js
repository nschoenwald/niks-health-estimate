import { getSetting } from "../context.js";
import { createVehicleTable } from "./_shared.js";
import EstimationProvider from "./templates/Base.js";

export default class sfrpgEstimationProvider extends EstimationProvider {
	addTemp = true;

	breakOnZeroMaxHP = "zero";

	estimations = [
		...this.estimations,
		{
			name: "Vehicle Threshold",
			estimates: [
				{ value: 0, label: _loc("NHE.core.estimates.thresholds.0") },
				{ value: 50, label: _loc("NHE.core.estimates.thresholds.1") },
				{ value: 100, label: _loc("NHE.core.estimates.thresholds.2") },
			],
			actorTypes: ["vehicle"]
		},
		createVehicleTable("Starships & Drones", ["starship", "drone"]),
	];

	filteredTypes = ["hazard"];

	vehicleConfig = true;

	vehicleTypes = ["starship", "vehicle"];

	fraction(token) {
		const type = token.actor.type;
		const hp = token.actor.system.attributes.hp;
		switch (type) {
			case "npc":
			case "npc2":
			case "drone": {
				const temp = getSetting("core.addTemp") ? hp.temp ?? 0 : 0;
				return Math.min((hp.value + temp) / hp.max, 1);
			}
			case "character": {
				const sp = token.actor.system.attributes.sp;
				const addStamina = getSetting("starfinder.addStamina") ? 1 : 0;
				const temp = getSetting("core.addTemp") ? hp.temp ?? 0 : 0;
				return Math.min((hp.value + (sp.value * addStamina) + temp) / (hp.max + (sp.max * addStamina)), 1);
			}
			default:
				return hp.value / hp.max;
		}
	}

	get settings() {
		return {
			"starfinder.addStamina": {
				type: Boolean,
				default: true,
			},
		};
	}
}
