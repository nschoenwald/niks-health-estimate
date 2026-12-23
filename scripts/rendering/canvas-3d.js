/** Shows the estimates above the tokens of the 3D Canvas module. */
export class Canvas3DRenderer {
	/** @param {HealthEstimate} manager */
	constructor(manager) {
		this.manager = manager;
	}

	/**
	 * Sprite materials by text and colors.
	 * @type {Map<string, Promise<SpriteMaterial>>}
	 */
	#materials = new Map();

	/**
	 * The material each 3D token should show at the moment. `null` if it should show none.
	 * @type {WeakMap<object, string|null>}
	 */
	#keys = new WeakMap();

	/** The 3D Canvas module's counterpart of a token. */
	#getToken3D(token) {
		if (!game.Levels3DPreview?._active || token.isPreview) return null;
		return game.Levels3DPreview.tokens?.[token.id] ?? null;
	}

	/**
	 * Show the estimate above the 3D token. The sprite is only replaced when the text or its colors change.
	 * @param {Token} token
	 * @param {Estimation} estimation
	 */
	async draw(token, { desc, color, stroke }) {
		const token3d = this.#getToken3D(token);
		if (!token3d?.mesh) return;
		const materialKey = `${desc}|${color}|${stroke}`;
		const key = `${materialKey}|${token3d.d}|${token3d.factor}`;
		if (this.#keys.get(token3d) === key) return;
		this.#keys.set(token3d, key);
		let request;
		try {
			request = this.#materials.get(materialKey);
			if (!request) {
				request = this.#createMaterial(desc, color, stroke);
				this.#materials.set(materialKey, request);
			}
			const material = await request;
			// The estimate changed or was hidden, or the style changed, while the material was loading
			if (this.#keys.get(token3d) !== key || this.#materials.get(materialKey) !== request) return;

			const sprite = new game.Levels3DPreview.THREE.Sprite(material);
			sprite.center.set(0.5, 0.5);
			sprite.userData.ignoreIntersect = true;
			sprite.userData.ignoreHover = true;
			const width = material.userData.width / token3d.factor;
			const height = material.userData.height / token3d.factor;
			sprite.scale.set(width, height, 1);
			sprite.position.set(0, token3d.d + (height / 2) + 0.042, 0);
			this.#removeSprite(token3d);
			token3d.healthEstimate = sprite;
			token3d.mesh.add(sprite);
		} catch(err) {
			if (this.#materials.get(materialKey) === request) this.#materials.delete(materialKey);
			this.manager.reportError(token, err);
		}
	}

	hide(token) {
		const token3d = this.#getToken3D(token);
		if (!token3d) return;
		this.#keys.set(token3d, null);
		if (token3d.healthEstimate) token3d.healthEstimate.visible = false;
	}

	#removeSprite(token3d) {
		if (token3d.healthEstimate) token3d.mesh?.remove(token3d.healthEstimate);
		token3d.healthEstimate = null;
	}

	/** Remove all sprites and free their textures, e.g. because their style changed. */
	clear() {
		for (const token of canvas.tokens?.placeables ?? []) {
			const token3d = this.#getToken3D(token);
			if (!token3d) continue;
			this.#keys.delete(token3d);
			this.#removeSprite(token3d);
		}
		for (const request of this.#materials.values()) {
			request.then((material) => {
				material.map?.dispose();
				material.dispose();
			}, () => {}); // Failed requests were reported by draw
		}
		this.#materials.clear();
	}

	/**
	 * Creates a sprite material from a PIXI.Text.
	 * @returns {Promise<SpriteMaterial>}
	 */
	async #createMaterial(desc, color, stroke) {
		const { THREE } = game.Levels3DPreview;
		const text = new PIXI.Text(desc, this.manager.labels.getTextStyle(color, stroke));
		const container = new PIXI.Container();
		container.addChild(text);
		try {
			const base64 = await canvas.app.renderer.extract.base64(container);
			const material = new THREE.SpriteMaterial({
				map: await new THREE.TextureLoader().loadAsync(base64),
				transparent: true,
				alphaTest: 0.1,
			});
			Object.assign(material.userData, { width: text.width, height: text.height });
			return material;
		} finally {
			container.destroy({ children: true });
		}
	}
}
