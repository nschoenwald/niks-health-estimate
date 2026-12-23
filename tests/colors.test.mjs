import "./foundry-stub.mjs";
import assert from "node:assert/strict";
import { test } from "node:test";

const { calculateColors, calculateGradient } = await import("../scripts/colors.js");
const RED_GREEN = ["#ff0000", "#00ff00"];

test("the default gradient goes from red over yellow to green", () => {
	assert.deepEqual(calculateGradient({ colors: RED_GREEN, positions: [0, 1] }, "hsl", 3), ["#ff0000", "#ffff00", "#00ff00"]);
});

test("the positions of the outer points count", () => {
	for (const mode of ["hsl", "rgb", "lch", "bez"]) {
		const colors = calculateGradient({ colors: RED_GREEN, positions: [0.4, 0.6] }, mode, 11);
		assert.ok(colors.slice(0, 5).every((color) => color === "#ff0000"), mode);
		assert.ok(colors.slice(6).every((color) => color === "#00ff00"), mode);
	}
});

test("points at the same position make a hard edge", () => {
	for (const mode of ["hsl", "bez"]) {
		const colors = calculateGradient({ colors: RED_GREEN, positions: [0.5, 0.5] }, mode, 4);
		assert.deepEqual(colors, ["#ff0000", "#ff0000", "#00ff00", "#00ff00"], mode);
	}
});

test("few or unreadable points still give colors", () => {
	assert.deepEqual(calculateGradient({ colors: ["#0000ff"], positions: [0.5] }, "hsl", 2), ["#0000ff", "#0000ff"]);
	assert.deepEqual(calculateGradient({ colors: ["nope"], positions: [0] }, "hsl", 2), RED_GREEN);
	assert.equal(calculateGradient({ colors: RED_GREEN, positions: [0, 1] }, "hsl", 1).length, 1);
});

test("a style without color is black and white", () => {
	const { colors, outlines, deadColor } = calculateColors({ useColor: false }, 6);
	assert.deepEqual([colors, outlines, deadColor], [["#FFFFFF"], ["#000000"], "#FFFFFF"]);
});
