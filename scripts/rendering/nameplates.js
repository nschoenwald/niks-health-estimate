/** Added to the name of a token whose estimate is hidden from players. Only the GM sees it. */
const HIDDEN_MARK = "*";

/** Colors the nameplates of tokens for the "Color Names" display mode. */
export class NameplateRenderer {
	/**
	 * Tokens whose nameplate is colored at the moment.
	 * @type {WeakSet<Token>}
	 */
	#colored = new WeakSet();

	/**
	 * Tokens whose nameplate has the mark for hidden estimates.
	 * @type {WeakSet<Token>}
	 */
	#marked = new WeakSet();

	/**
	 * Color the nameplate of a token, or give it its usual look back.
	 * @param {Token} token
	 * @param {Estimation|null} estimation
	 */
	refresh(token, estimation) {
		const { nameplate } = token;
		if (!nameplate) return;
		const wasMarked = this.#marked.has(token);
		if (!estimation) {
			if (this.#colored.delete(token) || wasMarked) this.#restore(token);
			return;
		}
		nameplate.style.fill = estimation.color;
		nameplate.style.stroke = estimation.stroke;
		this.#colored.add(token);

		if (estimation.hidden) {
			// Foundry writes the name again with every refreshNameplate
			if (!nameplate.text.endsWith(HIDDEN_MARK)) nameplate.text += HIDDEN_MARK;
			this.#marked.add(token);
		} else if (wasMarked) this.#restore(token);
	}

	/** Let Foundry (and other modules) set the text and the style again. Colors are added after that, if needed. */
	#restore(token) {
		this.#marked.delete(token);
		token.renderFlags.set({ refreshNameplate: true });
	}
}
