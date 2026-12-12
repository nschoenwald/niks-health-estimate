import EstimationProvider from "./templates/Base.js";

export default class daggerheartEstimationProvider extends EstimationProvider {
	breakOnZeroMaxHP = "zero";

	estimations = [
		...this.estimations,
		{
			name: _loc("DAGGERHEART.CONFIG.Condition.unconscious.name"),
			estimates: [{ value: 100, label: _loc("EFFECT.StatusUnconscious") }],
			statusEffects: ["unconscious"]
		},
		{
			name: _loc("DAGGERHEART.CONFIG.Condition.dead.name"),
			ignoreColor: true,
			estimates: [{ value: 100, label: "Dead" }],
			statusEffects: ["defeated", "dead"]
		},
		{
			name: _loc("TYPES.Actor.companion"),
			estimates: [
				{ value: 0, label: "Fleeing" },
				{ value: 25, label: "Frightened" },
				{ value: 50, label: "Exhausted" },
				{ value: 99, label: "Winded" },
				{ value: 100, label: "Energetic" },
			],
			actorTypes: ["companion"]
		},
	];

	filteredTypes = ["environment", "npc", "party"];

	organicTypes = ["character", "adversary", "companion"];

	/** Hit Points for characters and adversaries, Stress for companions. */
	getResource(token) {
		const { hitPoints, stress } = token.actor.system.resources;
		return ["adversary", "character"].includes(token.actor.type) ? hitPoints : stress;
	}

	breakAttribute(token) {
		return this.getResource(token).max;
	}

	fraction(token) {
		const resource = this.getResource(token);
		return resource.isReversed
			? (resource.max - resource.value) / resource.max
			: resource.value / resource.max;
	}
}
