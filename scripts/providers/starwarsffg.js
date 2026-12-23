import { createVehicleTable } from "./_shared.js";
import EstimationProvider from "./templates/Base.js";

export default class starwarsffgEstimationProvider extends EstimationProvider {
	breakOnZeroMaxHP = "zero";

	estimations = [
		...this.estimations,
		createVehicleTable("Vehicles", ["vehicle"]),
	];

	filteredTypes = ["hazard"];

	vehicleConfig = true;

	fraction(token) {
		let hp = token.actor.system.stats.wounds;
		if (token.actor.type === "vehicle") {
			hp = token.actor.system.stats.hullTrauma;
		}
		return Math.min((hp.max - hp.value) / hp.max, 1);
	}

	breakAttribute(token) {
		return this.isVehicle(token)
			? token.actor.system.stats.hullTrauma.max
			: token.actor.system.stats.wounds.max;
	}
}
