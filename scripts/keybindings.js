import { MODULE_ID } from "./context.js";

/**
 * Toggle a flag on all controlled tokens in one update. If every token has it already, it's removed from all of them,
 * otherwise it's set on all of them.
 * @param {string} flag
 * @returns {{documents: TokenDocument[], value: boolean}|null}	The changed tokens and the new value.
 */
function toggleFlag(flag) {
	const documents = canvas.tokens?.controlled.map((token) => token.document) ?? [];
	if (!documents.length) return null;
	const value = !documents.every((document) => document.getFlag(MODULE_ID, flag));
	canvas.scene.updateEmbeddedDocuments(
		"Token",
		documents.map((document) => ({ _id: document.id, flags: { [MODULE_ID]: { [flag]: value } } }))
	);
	return { documents, value };
}

/** Tell the GM whether the estimates are now hidden or shown. */
function toggleHideEstimates() {
	const result = toggleFlag("hideHealthEstimate");
	if (!result) return;
	const { documents, value } = result;
	const state = value ? "hidden" : "shown";
	const message = documents.length === 1
		? _loc("NHE.notifications.toggleEstimate", {
			tokenName: documents[0].name,
			term: _loc(`NHE.notifications.terms.${state}.singular`),
		})
		: _loc(`NHE.notifications.toggleEstimates.${state}`, { count: documents.length });
	ui.notifications.info(message, { console: false });
}

export function registerKeybindings() {
	const common = { restricted: true, precedence: CONST.KEYBINDING_PRECEDENCE.NORMAL };
	game.keybindings.register(MODULE_ID, "markDead", {
		...common,
		name: "NHE.core.keybinds.markDead.name",
		hint: "NHE.core.keybinds.markDead.hint",
		onDown: () => void toggleFlag("dead"),
	});
	game.keybindings.register(MODULE_ID, "dontMarkDead", {
		...common,
		name: "NHE.core.keybinds.dontMarkDead.name",
		hint: _loc("NHE.core.keybinds.dontMarkDead.hint", { setting: _loc("NHE.core.NPCsJustDie.name") }),
		onDown: () => void toggleFlag("dontMarkDead"),
	});
	game.keybindings.register(MODULE_ID, "hideEstimates", {
		...common,
		name: "NHE.core.keybinds.hideEstimates.name",
		hint: "NHE.core.keybinds.hideEstimates.hint",
		onDown: () => toggleHideEstimates(),
	});
}
