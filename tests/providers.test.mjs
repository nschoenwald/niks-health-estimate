import { createToken, hp, settings } from "./foundry-stub.mjs";
import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";

const { createProvider, providers } = await import("../scripts/providers/_module.js");
const { getHarmFraction } = await import("../scripts/providers/_shared.js");
const { default: EstimationProvider } = await import("../scripts/providers/templates/Base.js");
const { HealthEstimate } = await import("../scripts/health-estimate.js");

const ID = "niks-health-estimate";

beforeEach(() => settings.clear());

test("every provider can be created and has valid tables", () => {
	for (const [id, Provider] of Object.entries(providers)) {
		const provider = new Provider();
		assert.ok(provider instanceof EstimationProvider, id);
		assert.ok(provider.estimations.length, id);
		for (const [i, { actorTypes, estimates, statusEffects }] of provider.estimations.entries()) {
			assert.ok(estimates.length && estimates.every((e) => Number.isFinite(e.value) && e.label), `${id} ${i}`);
			assert.ok(i === 0 || actorTypes?.length || statusEffects?.length, `${id} ${i} never applies`);
		}
	}
});

test("unknown and broken systems get the generic provider", (t) => {
	const generic = createProvider("unknown").constructor;
	assert.equal(createProvider("toString").constructor, generic);
	providers.broken = class extends EstimationProvider {
		constructor() {
			super();
			throw new Error("Changed system");
		}
	};
	const error = t.mock.method(console, "error", () => {});
	assert.equal(createProvider("broken").constructor, generic);
	assert.equal(error.mock.callCount(), 1);
	delete providers.broken;
});

test("Starfinder 2e uses the provider of Pathfinder 2e with its own settings", (t) => {
	assert.equal(providers.sf2e, providers.pf2e);
	game.system.id = "sf2e";
	settings.set("sf2e.staminaVariant", true);
	settings.set(`${ID}.PF2E.staminaToHp`, true);
	const system = { attributes: { hp: { value: 5, max: 10, sp: { value: 0, max: 10 } } } };
	assert.equal(createProvider("sf2e").fraction(createToken({ system })), 0.25);
});

test("Coriolis hides tokens without hit points, and ships by their hull", () => {
	const provider = createProvider("yzecoriolis");
	provider.parent = { settings: { breakOnZeroMaxHP: "zero" } };
	const isHidden = (type, system) => provider.breakCondition(createToken({ type, system }));
	assert.equal(isHidden("npc", { hitPoints: { value: 0, max: 0 } }), true);
	assert.equal(isHidden("npc", { hitPoints: { value: 0, max: 5 } }), false);
	assert.equal(isHidden("ship", { hullPoints: { value: 0, max: 0 } }), true);
});

test("data paths work with and without actor.system", () => {
	for (const id of ["unknown", "custom-system-builder", "pbta"]) {
		game.system.id = id;
		settings.set(`${ID}.core.custom.FractionMath`, 0);
		for (const path of ["bar.hp", "system.bar.hp", "actor.system.bar.hp", " bar.hp "]) {
			settings.set(`${ID}.core.custom.FractionHP`, path);
			const token = createToken({ system: { bar: { hp: { type: "Resource", value: 2, max: 8 } } } });
			assert.equal(createProvider(id).fraction(token), 0.25, `${id} ${path}`);
		}
	}
});

test("harm", () => {
	assert.equal(getHarmFraction({ light: { one: "", two: " " }, deadly: { one: "" } }), 1);
	assert.equal(getHarmFraction({ light: { one: "Cut", two: "" }, medium: { one: "Burn" }, heavy: { one: "" } }), 1 - (4 / 18));
	assert.equal(getHarmFraction({ light: { one: "" }, deadly: { one: "Dead" } }), 0);
});

test("other modules can register a provider, but only a valid one", () => {
	const api = new HealthEstimate();
	class Custom extends api.EstimationProvider {
		fraction(token) {
			return token.actor.system.attributes.hp.value / 100;
		}
	}
	api.registerProvider("my-system", Custom);
	assert.equal(createProvider("my-system").fraction(createToken({ system: hp(50) })), 0.5);
	assert.throws(() => api.registerProvider("my-system", class {}), /subclass/);
	api.provider = new Custom();
	assert.throws(() => api.registerProvider("my-system", Custom), /hook/);
	delete providers["my-system"];
});
