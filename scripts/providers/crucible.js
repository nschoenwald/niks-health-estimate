import { createConditionTable } from "./_shared.js";
import EstimationProvider from "./templates/Base.js";

export default class crucibleEstimationProvider extends EstimationProvider {
	breakOnZeroMaxHP = "zero";

	estimations = [
		...this.estimations,
		// Same idea for Broken (Morale at 0), unless the Actor is already Insane.
		createConditionTable(_loc("ACTIVE_EFFECT.STATUSES.Broken"), ["broken"]),
		// Overrides the label (but not the color) whenever the Actor has gone Insane, since Madness
		// filling up is just as incapacitating as Health/Wounds running out, but uses a separate pool.
		createConditionTable(_loc("ACTIVE_EFFECT.STATUSES.Insane"), ["insane"])
	];

	// Group actors have no resources at all
	filteredTypes = ["group"];

	breakAttribute(token) {
		return token.actor.system.resources.health.max;
	}

	/**
	 * Combines Health and Wounds into a single smooth fraction. Health depletes first, then further damage
	 * is tracked as Wounds filling up towards Health.max + Wounds.max, at which point the Actor dies.
	 * Actors that don't track reserve resources (e.g. most Adversaries) just use plain Health.
	 */
	fraction(token) {
		const { resources, usesReserveResources } = token.actor.system;
		const { health, wounds } = resources;
		if (usesReserveResources && wounds?.max) {
			return (health.value + (wounds.max - wounds.value)) / (health.max + wounds.max);
		}
		return health.max ? health.value / health.max : 1;
	}
}
