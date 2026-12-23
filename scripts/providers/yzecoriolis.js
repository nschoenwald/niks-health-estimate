import { createVehicleTable } from "./_shared.js";
import EstimationProvider from "./templates/Base.js";

export default class yzecoriolisEstimationProvider extends EstimationProvider {
	breakOnZeroMaxHP = "zero";

	estimations = [
		...this.estimations,
		createVehicleTable("Ships", ["ship"]),
	];

	/** Hull Points for ships, Hit Points for everything else. */
	getResource(token) {
		const { hitPoints, hullPoints } = token.actor.system;
		return token.actor.type === "ship" ? hullPoints : hitPoints;
	}

	breakAttribute(token) {
		return this.getResource(token)?.max;
	}

	fraction(token) {
		const hp = this.getResource(token);
		return hp.value / hp.max;
	}
}
