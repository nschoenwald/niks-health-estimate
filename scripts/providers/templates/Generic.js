import { getSetting } from "../../context.js";
import { getByPath } from "../_shared.js";
import EstimationProvider from "./Base.js";

export default class GenericEstimationProvider extends EstimationProvider {
	addTemp = true;

	fraction(token) {
		const hpPath = getSetting("core.custom.FractionHP") || game.system.primaryTokenAttribute || "";
		const hp = hpPath
			? getByPath(token, hpPath)
			: token.actor.system?.attributes?.hp || token.actor.system?.hp;
		let temp = 0;
		if (getSetting("core.addTemp")) temp = Number(hp?.temp) || 0;

		this._checkValidHP(token, hp, hpPath);
		const FractionMath = getSetting("core.custom.FractionMath");
		switch (FractionMath) {
			case 0:
				return Math.min((Number(hp.value) + temp) / Number(hp.max), 1);
			case 1:
			default:
				return (Number(hp.max) + temp - Number(hp.value)) / (Number(hp.max) + temp);
		}
	}

	get settings() {
		const { primaryTokenAttribute } = game.system;
		return {
			"core.custom.FractionHP": {
				type: String,
				default: primaryTokenAttribute || "",
			},
			"core.custom.FractionMath": {
				type: Number,
				default: 0,
				choices: {
					0: _loc("NHE.core.custom.FractionMath.choices.0"),
					1: _loc("NHE.core.custom.FractionMath.choices.1"),
				},
			},
		};
	}
}
