/**
 * Just enough of Foundry to load the module's scripts in Node and to calculate estimates. Import this file first.
 */
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";

const root = new URL("../", import.meta.url);

// chroma.js is a classic script which Foundry loads before the module
const cjs = { exports: {} };
new Function("module", "exports", "require", readFileSync(new URL("lib/chroma.min.js", root), "utf8"))(
	cjs, cjs.exports, createRequire(import.meta.url)
);
globalThis.chroma = cjs.exports;

Math.clamp ??= (value, min, max) => Math.min(Math.max(value, min), max);
Set.prototype.intersects ??= function (other) {
	return [...this].some((value) => other.has(value));
};
Set.prototype.some ??= function (test) {
	return [...this].some(test);
};
String.prototype.slugify ??= function () {
	return this.toLowerCase().trim().replace(/\s+/g, "-");
};

const lang = JSON.parse(readFileSync(new URL("lang/en.json", root), "utf8"));
const getProperty = (object, path) => path.split(".").reduce((value, key) => value?.[key], object);
globalThis._loc = (key) => getProperty(lang, key) ?? key;

/** A data field which only remembers its options */
class Field {
	constructor(options = {}) {
		this.options = options;
	}
}

globalThis.foundry = {
	data: { fields: Object.fromEntries(["ArrayField", "BooleanField", "JavaScriptField", "NumberField", "SchemaField",
		"SetField", "StringField"].map((name) => [name, class extends Field {}])) },
	applications: {
		api: { ApplicationV2: class {}, HandlebarsApplicationMixin: (Base) => Base },
		fields: {},
	},
	utils: { debounce: (callback) => callback, getProperty },
};

/** The values which game.settings.get returns, by full id */
export const settings = new Map();

globalThis.Hooks = { on() {}, once() {}, callAll() {} };
globalThis.CONST = { TOKEN_DISPOSITIONS: { SECRET: -2, HOSTILE: -1 } };
globalThis.CONFIG = {
	statusEffects: { dead: { img: "dead.svg" } },
	specialStatusEffects: { DEFEATED: "dead" },
	Canvas: { dispositionColors: { SECRET: 0xA612D4 } },
	D35E: { creatureTypes: {} },
	DND5E: { creatureTypes: {} },
	DRAW_STEEL: { monsters: { keywords: {} } },
	PF2E: { creatureTraits: {} },
};
globalThis.game = {
	system: { id: "test" },
	user: { isGM: true },
	modules: new Map(),
	settings: { get: (namespace, key) => settings.get(`${namespace}.${key}`), settings: new Map() },
};

/**
 * A table of estimates as the setting returns it
 * @param {object} table
 */
export function createTable(table) {
	const sets = ["actorTypes", "statusEffects", "creatureTypes", "customCreatureTypes", "creatureTraits", "swid", "keywords"];
	return { name: "", ignoreColor: false, ...table, ...Object.fromEntries(sets.map((key) => [key, new Set(table[key])])) };
}

/** An unlinked NPC's token */
export function createToken({ type = "npc", system = {}, flags = {}, statuses = [], effects = [], ...data } = {}) {
	return {
		id: "token",
		name: "Token",
		document: { disposition: CONST.TOKEN_DISPOSITIONS.HOSTILE, getFlag: (scope, key) => flags[key] },
		actor: { type, system, effects, statuses: new Set(statuses), hasPlayerOwner: false, getFlag() {}, ...data.actor },
		combatant: data.combatant,
	};
}

/** Hit points where most systems have them */
export const hp = (value, max = 10) => ({ attributes: { hp: { value, max, effectiveMax: max } } });
