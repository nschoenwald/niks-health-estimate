/* global chroma */

/** Number of colors of a smooth gradient, one per percent. */
const SMOOTH_STEPS = 100;

/** Smallest distance between two points of the gradient. Points at the same position would divide by zero. */
const MIN_DISTANCE = 0.0001;

const DEFAULT_GRADIENT = { colors: ["#FF0000", "#00FF00"], positions: [0, 1] };

/**
 * @typedef {object} EstimateColors
 * @property {string[]} colors		The colors from the worst to the best estimate
 * @property {string[]} outlines	The outline of each color
 * @property {string} deadColor
 * @property {string} deadOutline
 */

/**
 * The points of a gradient from left to right, without colors that can't be read.
 * @param {{colors: string[], positions: number[]}} gradient
 */
function getPoints({ colors = [], positions = [] } = {}) {
	const points = colors
		.map((color, i) => ({ color, position: Number(positions[i]) || 0 }))
		.filter(({ color }) => chroma.valid(color))
		.sort((a, b) => a.position - b.position);
	for (let i = 1; i < points.length; i++) {
		points[i].position = Math.max(points[i].position, points[i - 1].position + MIN_DISTANCE);
	}
	return points;
}

/**
 * Evenly spread colors of a gradient from 0 to 100%. Left of the first and right of the last point, their color is used.
 * @param {{colors: string[], positions: number[]}} gradient
 * @param {string} mode		"bez" or a color space of chroma.js
 * @param {number} amount
 * @returns {string[]}
 */
export function calculateGradient(gradient, mode, amount) {
	let points = getPoints(gradient);
	if (!points.length) points = getPoints(DEFAULT_GRADIENT);
	const colors = points.map((point) => point.color);
	if (points.length === 1 || amount <= 1) return Array(Math.max(1, amount)).fill(chroma(colors.at(-1)).hex());
	const scale = mode === "bez" ? chroma.bezier(colors).scale() : chroma.scale(colors).mode(mode);
	scale.domain(points.map((point) => point.position));
	return Array.from({ length: amount }, (_, i) => scale(i / (amount - 1)).hex());
}

/**
 * The outline of a color.
 * @param {string} color
 * @param {object} style	The value of the "core.style" setting
 * @returns {string}
 */
export function getOutline(color, style) {
	return chroma(color)[style.outline === "brighten" ? "brighten" : "darken"](style.outlineIntensity).hex();
}

/**
 * Whether estimates can have a color of their own. With a smooth gradient, the color shows the exact health instead.
 * @param {object} style	The value of the "core.style" setting
 * @returns {boolean}
 */
export const hasOwnColors = (style) => style.useColor && !style.smoothGradient;

/**
 * The position of an estimate's color, if there is one color per estimate of the default table. Tables with more or
 * fewer estimates are spread over them.
 * @param {number} index	The position of the estimate in its table
 * @param {number} size		The number of estimates in the table
 * @param {number} amount	The number of colors
 * @returns {number}
 */
export function getStageColorIndex(index, size, amount) {
	if (size === amount) return index;
	return size > 1 ? Math.round((index / (size - 1)) * (amount - 1)) : amount - 1;
}

/**
 * Calculate all colors of a style. Only the style itself is saved.
 * @param {object} style	The value of the "core.style" setting
 * @param {number} stages	The number of estimates in the default table, used without a smooth gradient
 * @returns {EstimateColors}
 */
export function calculateColors(style, stages) {
	if (!style.useColor) {
		return { colors: ["#FFFFFF"], outlines: ["#000000"], deadColor: "#FFFFFF", deadOutline: "#000000" };
	}
	const colors = calculateGradient(style.gradient, style.mode, style.smoothGradient ? SMOOTH_STEPS : stages);
	const deadColor = chroma.valid(style.deadColor) ? style.deadColor : "#990000";
	return {
		colors,
		outlines: colors.map((color) => getOutline(color, style)),
		deadColor,
		deadOutline: getOutline(deadColor, style),
	};
}
