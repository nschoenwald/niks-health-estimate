import { getSetting } from "../context.js";
import EstimationProvider from "./templates/Base.js";

export default class worldbuildingEstimationProvider extends EstimationProvider {
	/** The source of the compiled rule */
	#code;

	/** The GM's rule, compiled when it changes. It has to be synchronous to return a number. */
	#rule;

	fraction(token) {
		const code = getSetting("worldbuilding.simpleRule");
		if (code !== this.#code) {
			this.#rule = new Function("token", code);
			this.#code = code;
		}
		return this.#rule(token);
	}

	get settings() {
		return {
			"worldbuilding.simpleRule": {
				type: new foundry.data.fields.JavaScriptField({
					initial: "const hp = token.actor.system.health; return hp.value / hp.max"
				}),
			},
		};
	}
}
