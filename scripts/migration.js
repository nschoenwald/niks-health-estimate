import { LEGACY_ID, MODULE_ID, MODULE_NAME } from "./context.js";

const FLAGS = ["dead", "dontMarkDead", "hideHealthEstimate"];
const KEYBINDINGS = ["markDead", "dontMarkDead", "hideEstimates"];

/**
 * Copy the original Health Estimate's data once, so a world that switches to this fork keeps it. The original data is
 * left untouched, and values already set here win. World settings and flags are copied by the active GM, the display
 * setting and changed keybindings by each user.
 */
export async function migrateFromLegacy() {
	await migrateUser();
	if (!game.user.isActiveGM || game.settings.get(MODULE_ID, "legacyMigrated")) return;
	try {
		const settings = await migrateWorldSettings();
		const flags = await migrateFlags();
		await game.settings.set(MODULE_ID, "legacyMigrated", true);
		if (settings || flags) ui.notifications.info(_loc("NHE.notifications.migrated", { settings, flags }));
	} catch(err) {
		console.warn(`${MODULE_NAME} | Copying the data of Health Estimate failed. It's tried again on the next start.`, err);
	}
}

/**
 * Find a stored world or user setting.
 * @param {string} id			Full setting id
 * @param {string|null} user	The owner of a user setting
 */
const findStored = (id, user = null) =>
	game.settings.storage.get("world").find((setting) => setting.key === id && (setting.user ?? null) === user);

/** Copy all world settings with the same key. A value that isn't valid anymore is skipped. */
async function migrateWorldSettings() {
	let count = 0;
	for (const { key, namespace, scope } of [...game.settings.settings.values()]) {
		if (namespace !== MODULE_ID || scope !== "world") continue;
		const legacy = findStored(`${LEGACY_ID}.${key}`);
		if (!legacy || findStored(`${MODULE_ID}.${key}`)) continue;
		try {
			await game.settings.set(MODULE_ID, key, convertValue(key, legacy.value));
			count++;
		} catch(err) {
			console.warn(`${MODULE_NAME} | Could not copy the setting "${key}".`, err);
		}
	}
	return count;
}

/** Adjust old values to what this module accepts. */
export function convertValue(key, value) {
	switch (key) {
		case "core.breakOnZeroMaxHP":
			// This was a checkbox once
			return { true: "zero", false: "none" }[value] ?? value;
		case "core.estimations": {
			// Choices which don't exist (anymore) would make the whole setting invalid
			const { fields } = game.settings.settings.get(`${MODULE_ID}.${key}`).type.element;
			return value.map((table) => {
				table = { ...table };
				for (const [name, field] of Object.entries(fields)) {
					const choices = field.element?.choices;
					if (!choices || !Array.isArray(table[name])) continue;
					const valid = new Set(Array.isArray(choices) ? choices : Object.keys(choices));
					table[name] = table[name].filter((choice) => valid.has(choice));
				}
				return table;
			});
		}
		default:
			return value;
	}
}

/**
 * The flags to copy from a document's flags, or null if there are none.
 * @param {object} [flags]
 */
export function getLegacyFlags(flags) {
	const legacy = flags?.[LEGACY_ID];
	if (!legacy) return null;
	const own = flags[MODULE_ID] ?? {};
	const copied = FLAGS.filter((flag) => legacy[flag] && !(flag in own));
	return copied.length ? Object.fromEntries(copied.map((flag) => [flag, true])) : null;
}

/** Copy the flags of all tokens, actors and prototype tokens in the world. */
async function migrateFlags() {
	let count = 0;
	for (const scene of game.scenes) {
		const updates = [];
		for (const token of scene.tokens) {
			const flags = getLegacyFlags(token.flags);
			if (flags) updates.push({ _id: token.id, flags: { [MODULE_ID]: flags } });
		}
		if (updates.length) await scene.updateEmbeddedDocuments("Token", updates);
		count += updates.length;
	}

	const updates = [];
	for (const actor of game.actors) {
		const flags = getLegacyFlags(actor.flags);
		const tokenFlags = getLegacyFlags(actor.prototypeToken?.flags);
		if (!flags && !tokenFlags) continue;
		const update = { _id: actor.id };
		if (flags) update.flags = { [MODULE_ID]: flags };
		if (tokenFlags) update.prototypeToken = { flags: { [MODULE_ID]: tokenFlags } };
		updates.push(update);
	}
	if (updates.length) await Actor.implementation.updateDocuments(updates);
	return count + updates.length;
}

/** Copy the current user's display setting and the keybindings changed on this client. */
async function migrateUser() {
	try {
		if (!game.settings.get(MODULE_ID, "legacyUserMigrated")) {
			const legacy = findStored(`${LEGACY_ID}.display`, game.userId);
			const isValid = legacy && (legacy.value in game.settings.settings.get(`${MODULE_ID}.display`).choices);
			if (isValid && !findStored(`${MODULE_ID}.display`, game.userId)) {
				await game.settings.set(MODULE_ID, "display", legacy.value);
			}
			await game.settings.set(MODULE_ID, "legacyUserMigrated", true);
		}

		// Keybindings are stored per client
		const stored = game.settings.get("core", "keybindings") ?? {};
		for (const action of KEYBINDINGS) {
			const legacy = stored[`${LEGACY_ID}.${action}`];
			if (!legacy?.length || stored[`${MODULE_ID}.${action}`]) continue;
			await game.keybindings.set(MODULE_ID, action, legacy);
		}
	} catch(err) {
		console.warn(`${MODULE_NAME} | Could not copy the user settings of Health Estimate.`, err);
	}
}
