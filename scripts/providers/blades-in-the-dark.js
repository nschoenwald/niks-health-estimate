import { getHarmFraction } from "./_shared.js";
import EstimationProvider from "./templates/Base.js";

export default class bladesInTheDarkEstimationProvider extends EstimationProvider {
	filteredTypes = ["npc", "crew", "factions", "\uD83D\uDD5B clock"];

	fraction(token) {
		return getHarmFraction(token.actor.system.harm);
	}
}
