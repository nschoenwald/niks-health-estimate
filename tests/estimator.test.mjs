import { createTable, createToken, hp, settings } from "./foundry-stub.mjs";
import assert from "node:assert/strict";
import { beforeEach, describe, test } from "node:test";

const { calculateColors } = await import("../scripts/colors.js");
const { Estimator } = await import("../scripts/estimator.js");
const { createProvider } = await import("../scripts/providers/_module.js");

const STYLE = {
	useColor: true,
	smoothGradient: true,
	gradient: { colors: ["#FF0000", "#00FF00"], positions: [0, 1] },
	mode: "hsl",
	deadColor: "#990000",
	outline: "darken",
	outlineIntensity: 3,
};

/** An estimator with the default settings of a system */
function createEstimator(systemId = "test", { style, ...options } = {}) {
	game.system.id = systemId;
	const provider = createProvider(systemId);
	const estimator = new Estimator(provider);
	const estimations = provider.estimations.map(createTable);
	estimator.settings = {
		showDescription: 0,
		showDescriptionTokenType: 0,
		breakOnZeroMaxHP: provider.breakOnZeroMaxHP || "none",
		hideVehicleHP: false,
		estimations,
		deathStateName: "Dead",
		showDead: false,
		NPCsJustDie: true,
		deathMarker: "dead.svg",
		style: { ...STYLE, ...style },
		...calculateColors({ ...STYLE, ...style }, estimations[0].estimates.length),
		...options,
	};
	provider.parent = estimator;
	return estimator;
}

const describeToken = (estimator, data) => estimator.getEstimation(createToken(data))?.desc;

beforeEach(() => {
	settings.clear();
	settings.set("niks-health-estimate.core.custom.FractionMath", 0);
	game.user.isGM = true;
});

describe("estimates", () => {
	test("follow the health", () => {
		const estimator = createEstimator();
		const texts = [10, 9, 6, 4, 1].map((value) => describeToken(estimator, { system: hp(value) }));
		assert.deepEqual(texts, ["Unharmed", "Barely Injured", "Injured", "Badly Injured", "Near Death"]);
	});

	test("don't round a token with a lot of health to dead or unharmed", () => {
		const estimator = createEstimator();
		assert.equal(describeToken(estimator, { system: hp(1, 5000) }), "Near Death");
		assert.equal(describeToken(estimator, { system: hp(4999, 5000) }), "Barely Injured");
	});

	test("are missing without valid health", () => {
		assert.equal(describeToken(createEstimator(), { system: hp(0, 0) }), undefined);
	});

	test("are marked for the GM and hidden from players", () => {
		const estimator = createEstimator();
		const token = createToken({ system: hp(10), flags: { hideHealthEstimate: true } });
		const { desc, hidden } = estimator.getEstimation(token);
		assert.deepEqual([desc, hidden, estimator.isAllowed(token)], ["Unharmed*", true, true]);
		game.user.isGM = false;
		assert.equal(estimator.isAllowed(token), false);
	});
});

describe("dead tokens", () => {
	test("NPCs die at 0 hit points, whatever their type is called", () => {
		for (const type of ["npc", "NPC", "creature"]) {
			assert.equal(describeToken(createEstimator(), { type, system: hp(0) }), "Dead", type);
		}
	});

	test("vehicles and objects don't", () => {
		for (const type of ["vehicle", "Vehicle", "object", "hazard"]) {
			assert.equal(describeToken(createEstimator(), { type, system: hp(0) }), "Unconscious", type);
		}
	});

	test("player characters don't just die", () => {
		assert.equal(describeToken(createEstimator(), { system: hp(0), actor: { hasPlayerOwner: true } }), "Unconscious");
	});

	test("follow their flags", () => {
		const estimator = createEstimator();
		assert.equal(describeToken(estimator, { type: "Player", system: hp(5), flags: { dead: true } }), "Dead");
		assert.equal(describeToken(estimator, { system: hp(0), flags: { dontMarkDead: true } }), "Unconscious");
	});

	test("die in tables which don't start at 0", () => {
		const system = (value) => ({ health: { total: { value }, max: 10 } });
		const estimator = createEstimator("splittermond");
		assert.equal(describeToken(estimator, { system: system(0) }), "Dead");
		assert.equal(describeToken(estimator, { system: system(1) }), "splittermond.woundMalusLevels.doomed");
	});

	test("keep the text of a condition", () => {
		const estimator = createEstimator();
		estimator.settings.estimations.push(createTable({
			ignoreColor: true, statusEffects: ["dying"], estimates: [{ value: 100, label: "Dying" }],
		}));
		assert.equal(describeToken(estimator, { system: hp(0), statuses: ["dying"] }), "Dying");
	});

	test("are recognized by combat, status and death marker", () => {
		const system = hp(5);
		const estimator = createEstimator("test", { showDead: true });
		assert.equal(describeToken(estimator, { system, combatant: { defeated: true } }), "Dead");
		assert.equal(describeToken(estimator, { system, statuses: ["dead"] }), "Dead");
		const effects = [{ active: true, img: "dead.svg" }];
		assert.equal(describeToken(estimator, { system, effects }), "Badly Injured");
		estimator.provider.deathMarker.config = true; // A system without a "dead" status
		assert.equal(describeToken(estimator, { system, effects }), "Dead");
		assert.equal(describeToken(estimator, { system, effects: [{ active: false, img: "dead.svg" }] }), "Badly Injured");
	});
});

describe("tables", () => {
	const estimates = (label) => [{ value: 100, label }];

	test("the last matching one wins", () => {
		const estimator = createEstimator();
		estimator.settings.estimations.push(
			createTable({ statusEffects: ["a"], estimates: estimates("A") }),
			createTable({ statusEffects: ["b"], estimates: estimates("B") })
		);
		assert.equal(describeToken(estimator, { system: hp(5), statuses: ["a", "b"] }), "B");
		assert.equal(describeToken(estimator, { system: hp(5), statuses: ["a"] }), "A");
	});

	test("all kinds of conditions have to match", () => {
		const estimator = createEstimator("dnd5e");
		estimator.settings.estimations.push(createTable({
			creatureTypes: ["undead"], customCreatureTypes: ["Ice Ghost"], statusEffects: ["bloodied"], estimates: estimates("Rotten"),
		}));
		const describeType = (type, statuses) =>
			describeToken(estimator, { system: { ...hp(5), details: { type } }, statuses });
		assert.equal(describeType({ value: "undead" }, ["bloodied"]), "Rotten");
		assert.equal(describeType({ value: "custom", custom: "ice ghost" }, ["bloodied"]), "Rotten");
		assert.equal(describeType({ value: "undead" }, []), "Badly Injured");
		assert.equal(describeType({ value: "beast" }, ["bloodied"]), "Badly Injured");
	});

	test("one that ignores colors keeps the color of the other", () => {
		const estimator = createEstimator();
		const { color } = estimator.getEstimation(createToken({ system: hp(5) }));
		estimator.settings.estimations.push(createTable({ ignoreColor: true, statusEffects: ["a"], estimates: estimates("A") }));
		const special = estimator.getEstimation(createToken({ system: hp(5), statuses: ["a"] }));
		assert.deepEqual([special.desc, special.color], ["A", color]);
	});

	test("spread the colors without a smooth gradient", () => {
		const estimator = createEstimator("test", { style: { smoothGradient: false } });
		const { colors } = estimator.settings;
		assert.equal(colors.length, 6);
		assert.deepEqual([0, 1, 2].map((index) => estimator.getColorIndex(0.5, index, 3)), [0, 3, 5]);
	});

	test("can have own colors without a smooth gradient", () => {
		const getColors = (style, statuses = []) => {
			const estimator = createEstimator("test", { style });
			const { estimations } = estimator.settings;
			estimations[0].estimates[2].color = "#0000ff";
			estimations.push(createTable({
				ignoreColor: true, statusEffects: ["a"], estimates: [{ value: 100, label: "A", color: "#ffffff" }],
			}));
			const { color, stroke } = estimator.getEstimation(createToken({ system: hp(5), statuses }));
			return [color, stroke];
		};
		const [color, outline] = getColors({ smoothGradient: false });
		assert.equal(color, "#0000ff");
		assert.notEqual(outline, "#0000ff");
		assert.deepEqual(getColors({ smoothGradient: false }, ["a"]), [color, outline], "Ignore Color");
		assert.notEqual(getColors({ smoothGradient: true })[0], "#0000ff");
		assert.equal(getColors({ smoothGradient: false, useColor: false })[0], "#FFFFFF");
	});
});
