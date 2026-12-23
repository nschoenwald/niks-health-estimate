import { createVehicleTable } from "./_shared.js";
import EstimationProvider from "./templates/Base.js";

export default class wfrp4eEstimationProvider extends EstimationProvider {
	breakOnZeroMaxHP = "zero";

	estimations = [
		...this.estimations,
		createVehicleTable("Vehicles", ["vehicle"]),
	];

	vehicleConfig = true;

	fraction(token) {
		const hp = token.actor.system.status.wounds;
		return hp.value / hp.max;
	}

	breakAttribute(token) {
		return token.actor.system.status.wounds.max;
	}
}
