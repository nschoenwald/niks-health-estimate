import { isEmpty } from "../utils.js";

/**
 * A table of estimates for vehicles and other things that aren't alive.
 * @param {string} name
 * @param {string[]} actorTypes
 */
export function createVehicleTable(name, actorTypes) {
	return {
		name,
		estimates: [0, 20, 40, 60, 80, 100].map((value, i) => ({
			value,
			label: _loc(`NHE.core.estimates.vehicles.${i}`),
		})),
		actorTypes,
	};
}

/**
 * A table which only replaces the text while a token has a condition.
 * @param {string} label
 * @param {string[]} statusEffects
 */
export function createConditionTable(label, statusEffects) {
	return { name: label, ignoreColor: true, estimates: [{ value: 100, label }], statusEffects };
}

const HARM_WEIGHTS = { light: 1, medium: 3, heavy: 9 };

/**
 * The health fraction in Forged in the Dark systems, by the harm entered in each category.
 * @param {Record<string, Record<string, string>>} harm
 * @returns {number}
 */
export function getHarmFraction(harm) {
	let level = 0;
	for (const [category, entries] of Object.entries(harm)) {
		const count = Object.values(entries).filter((entry) => !isEmpty(entry)).length;
		if (!count) continue;
		if (category === "deadly") return 0;
		level += count * (HARM_WEIGHTS[category] ?? 0);
	}
	return 1 - (level / 18);
}

/**
 * Find hit points by a path the GM entered: "attributes.hp", "system.attributes.hp" and "actor.system.attributes.hp"
 * all work, and so does any other path starting at the token.
 * @param {Token} token
 * @param {string} path
 * @returns {any}
 */
export function getByPath(token, path) {
	if (!path) return undefined;
	const systemPath = `actor.system.${path.trim().replace(/^(actor\.)?(system\.)?/, "")}`;
	return foundry.utils.getProperty(token, systemPath) ?? foundry.utils.getProperty(token, path.trim());
}
