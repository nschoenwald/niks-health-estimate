import { getHarmFraction } from "./_shared.js";
import EstimationProvider from "./templates/Base.js";

export default class bandOfBladesEstimationProvider extends EstimationProvider {
	filteredTypes = ["role", "chosen", "minion", "\uD83D\uDD5B clock"];

	fraction(token) {
		return getHarmFraction(token.actor.system.harm);
	}
}
