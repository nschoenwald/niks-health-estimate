/** Draws the estimates as texts on the canvas. */
export class LabelRenderer {
	/** @param {HealthEstimate} manager */
	constructor(manager) {
		this.manager = manager;
	}

	/**
	 * The label of each token object. Keyed by the object instead of the id, because drag and config previews share
	 * the id of their original.
	 * @type {Map<Token, PIXI.Text>}
	 */
	#labels = new Map();

	#container;

	#lastZoom;

	get #style() {
		return this.manager.settings.style;
	}

	/** The container of all labels. Foundry destroys it with the interface group whenever the canvas is torn down. */
	get container() {
		if (!this.#container || this.#container.destroyed || this.#container.parent !== canvas.interface) {
			this.#container = canvas.interface.addChild(new PIXI.Container());
			this.#container.eventMode = "none";
			this.#container.interactiveChildren = false;
			this.#container.zIndex = 200;
		}
		return this.#container;
	}

	/** @type {number} */
	get gridScale() {
		const { gridSize, scaleToGridSize } = this.#style;
		return scaleToGridSize ? canvas.dimensions.size / gridSize : 1;
	}

	/** The font size is multiplied by 4 to increase the resolution (see getTextStyle), and scaled down here. */
	get scaleMultiplier() {
		if (game.system.id === "crucible") return 0.25 / 4;
		return 0.25;
	}

	/**
	 * The current zoom level. Always 1 if the Scale to Zoom setting is disabled.
	 * @type {number}
	 */
	get zoomLevel() {
		return this.#style.scaleToZoom ? Math.min(1, canvas.stage.scale.x) : 1;
	}

	/**
	 * The scale of a token's label. The zoom level is applied here and not to the font size, so zooming doesn't have to
	 * render the text again (and never in a huge font).
	 * @param {Token} token
	 * @returns {number}
	 */
	#getScale(token) {
		const tokenScale = this.#style.scaleToTokenSize ? token.document.width : 1;
		return (tokenScale * this.scaleMultiplier) / this.zoomLevel;
	}

	/**
	 * The label of a token, if it has one.
	 * @param {Token} token
	 * @returns {PIXI.Text|undefined}
	 */
	get(token) {
		const label = this.#labels.get(token);
		return label?.destroyed ? undefined : label;
	}

	/**
	 * Create or update the label of a token.
	 * @param {Token} token
	 * @param {Estimation} estimation
	 */
	draw(token, { desc, color, stroke }) {
		let label = this.get(token);
		if (label) {
			// PIXI only renders the text again if one of these is different
			label.text = desc;
			label.style.fill = color;
			label.style.stroke = stroke;
		} else {
			label = this.container.addChild(new PIXI.Text(desc, this.getTextStyle(color, stroke)));
			label.anchor.set(0.5, 1);
			this.#labels.set(token, label);
		}

		const { width, height } = token.document.getSize();
		const offset = (height / 2) * { a: 0, b: 1, c: 2 }[this.#style.position2];
		label.visible = true;
		label.alpha = token.mesh?.alpha ?? 1;
		label.scale.set(this.#getScale(token));
		label.position.set(token.x + (width / 2), token.y + offset + this.#style.position - 2);
	}

	hide(token) {
		const label = this.get(token);
		if (label) label.visible = false;
	}

	destroy(token) {
		const label = this.get(token);
		this.#labels.delete(token);
		label?.destroy();
	}

	/** Remove all labels, e.g. because their style changed. */
	clear() {
		for (const token of [...this.#labels.keys()]) this.destroy(token);
	}

	/** Keep the size of the labels on the screen while zooming. */
	onCanvasPan() {
		if (!this.#style.scaleToZoom) return;
		const { zoomLevel } = this;
		if (zoomLevel === this.#lastZoom) return;
		this.#lastZoom = zoomLevel;
		for (const [token, label] of this.#labels) {
			if (!label.destroyed && label.visible) label.scale.set(this.#getScale(token));
		}
	}

	/**
	 * @param {string} color
	 * @param {string|number} stroke
	 * @returns {object}	The options of a PIXI.TextStyle
	 */
	getTextStyle(color, stroke) {
		const { fontFamily, fontSize, outline } = this.#style;
		return {
			fontSize: fontSize * this.gridScale * 4,
			fontFamily,
			fill: color,
			stroke,
			strokeThickness: 3 * Math.clamp(4 * this.gridScale, 1, 4),
			padding: 5,
			dropShadow: true,
			dropShadowColor: outline === "brighten" ? "white" : "black",
			dropShadowDistance: Math.clamp(5 * this.gridScale, 1, 5),
			lineJoin: "round",
		};
	}
}
