import { getSetting } from "../context.js";
import EstimationProvider from "./templates/Base.js";

const { SetField, StringField } = foundry.data.fields;

export default class pf2eEstimationProvider extends EstimationProvider {
	addTemp = true;

	breakOnZeroMaxHP = "zero";

	estimations = [
		...this.estimations,
		{
			name: "Vehicles & Hazards",
			estimates: [
				{ value: 0, label: _loc("NHE.core.estimates.vehicles.0") },
				{ value: 20, label: _loc("NHE.core.estimates.vehicles.1") },
				{ value: 40, label: _loc("NHE.core.estimates.vehicles.2") },
				{ value: 60, label: _loc("NHE.core.estimates.vehicles.3") },
				{ value: 80, label: _loc("NHE.core.estimates.vehicles.4") },
				{ value: 100, label: _loc("NHE.core.estimates.vehicles.5") },
			],
			actorTypes: ["vehicle", "hazard"]
		},
	];

	extraEstimationFields = {
		creatureTraits: new SetField(new StringField({
			choices: Object.fromEntries(
				Object.entries(CONFIG.PF2E.creatureTraits)
					.map(([key, label]) => [key, _loc(label)])
			),
			validationError: "must be a value in CONFIG.PF2E.creatureTraits",
		}), {
			label: "PF2E.SETTINGS.Homebrew.CreatureTraits.Name",
			stacked: true
		}),
	};

	filteredTypes = ["loot", "party"];

	fraction(token) {
		const { hp } = token.actor.system.attributes;
		let { max } = hp;
		if (token.actor.type === "familiar" && token.actor.system?.master) {
			const master = token.actor.system.master;
			max = token.actor.hitPoints.max ?? 5 * game.actors.get(master.id).system.details.level.value;
		}
		const temp = getSetting("core.addTemp") && hp.temp ? hp.temp : 0;
		const sp = game.settings.get("pf2e", "staminaVariant") && getSetting("PF2E.staminaToHp") && hp.sp
			? hp.sp
			: { value: 0, max: 0 };
		return Math.min((hp.value + sp.value + temp) / (max + sp.max), 1);
	}

	refreshToken(token, flags) {
		if (!flags.refreshDistanceLabel || this.parent.settings.position !== "a") return;
		const { distanceDisplay } = game.pf2e.settings;
		const label = this.parent.getLabel(token);
		if (distanceDisplay && label?.visible) {
			const labelEl = document.getElementById("token-hover-distance");
			if (!labelEl) return;
			let y = parseFloat(labelEl.style.getPropertyValue("--position-y"));
			y -= label.height;
			labelEl.style.setProperty("--position-y", `${y}px`);
		}
	}

	get settings() {
		return {
			"PF2E.staminaToHp": {
				type: Boolean,
				default: true,
			},
			"PF2E.hideHazardHP": {
				type: Boolean,
				default: true,
			},
			"PF2E.hideVehicleHP": {
				type: Boolean,
				default: false,
			}
		};
	}

	breakCondition(token) {
		return (token.actor.type === "vehicle" && getSetting("PF2E.hideVehicleHP"))
			|| (token.actor.type === "hazard" && getSetting("PF2E.hideHazardHP"))
			|| super.breakCondition(token);
	}

	getTokenEstimate(token, estimation) {
		const { creatureTraits, statusEffects } = estimation;
		const { traits } = token.actor;

		if (statusEffects.size && token.actor.hasCondition(...statusEffects)) return true;
		if (creatureTraits.size && creatureTraits.intersects(traits)) return true;
		return super.getTokenEstimate(token, estimation);
	}
}
