import { getHarmFraction } from "./_shared.js";
import EstimationProvider from "./templates/Base.js";

export default class scumAndVillainyEstimationProvider extends EstimationProvider {
	filteredTypes = ["ship", "\uD83D\uDD5B clock", "universe"];

	fraction(token) {
		return getHarmFraction(token.actor.system.harm);
	}
}
