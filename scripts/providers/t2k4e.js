import { getSetting } from "../context.js";
import { createVehicleTable } from "./_shared.js";
import EstimationProvider from "./templates/Base.js";

export default class t2k4eEstimationProvider extends EstimationProvider {
	addTemp = true;

	breakOnZeroMaxHP = "zero";

	estimations = [
		...this.estimations,
		createVehicleTable("Vehicles", ["vehicle"]),
	];

	filteredTypes = ["party", "unit"];

	vehicleConfig = true;

	fraction(token) {
		const type = token.actor.type;
		let hp;
		if (type === "vehicle") {
			hp = token.actor.system.reliability;
		} else {
			hp = token.actor.system.health;
		}
		let temp = 0;
		if (type !== "vehicle" && getSetting("core.addTemp")) {
			temp = hp.temp;
		}
		return Math.min((temp + hp.value) / hp.max, 1);
	}

	breakAttribute(token) {
		return this.isVehicle(token)
			? token.actor.system.reliability.max
			: token.actor.system.health.max;
	}
}
