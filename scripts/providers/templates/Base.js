
export default class EstimationProvider {
	/**
	 * Sets if the "Add Temporary Health" setting is enabled.
	 * @type {Boolean}
	 */
	addTemp = false;

	/**
	 * Sets the default value for the "Hide on tokens with 0 max HP" setting. Hidden if set to false.
	 * @type {false|String}
	 */
	breakOnZeroMaxHP = false;

	/**
	 * Default value of the Death State setting.
	 * @type {Boolean}
	 * */
	deathState = false;

	/**
	 * Default value of the Death State Name setting.
	 * @type {String}
	 */
	deathStateName = _loc("NHE.core.deathStateName.default");

	/**
	 * Configuration for the Death Marker setting.
	 * @param {Boolean} config	Sets if the setting will be visible in the module's settings
	 * @param {Boolean} default	Sets the setting's default value
	 * @type {Object}
	 */
	deathMarker = {
		config: !CONFIG.statusEffects.dead,
		default: CONFIG.statusEffects.dead?.img || "icons/svg/skull.svg",
	};

	/**
	 * Default value of the Estimations setting.
	 * @type {{Array}}
	 */
	estimations = [
		{
			name: "",
			ignoreColor: false,
			// Doesn't need to be ordered, it gets sorted out when displayed and saved.
			estimates: [
				{ value: 0, label: _loc("NHE.core.estimates.states.0") },
				{ value: 25, label: _loc("NHE.core.estimates.states.1") },
				{ value: 50, label: _loc("NHE.core.estimates.states.2") },
				{ value: 75, label: _loc("NHE.core.estimates.states.3") },
				{ value: 99, label: _loc("NHE.core.estimates.states.4") },
				{ value: 100, label: _loc("NHE.core.estimates.states.5") },
			],
			actorTypes: [],
			statusEffects: [],
		},
	];

	/**
	 * Additional data fields for the Estimation setting.
	 * @type {{DataField}}
	 *
	 * @see dnd5eEstimationProvider
	 */
	extraEstimationFields;

	/**
	 * Actor types that are skipped.
	 * @type {string[]}
	 */
	filteredTypes = [];

	/**
	 * Actor types that are never shown as dead, in lower case. Everything else can die, also the types of systems without
	 * a provider of their own.
	 * @type {string[]}
	 */
	inanimateTypes = [
		"container", "deployable", "drone", "hazard", "light", "loot", "mech", "object", "robot", "ship", "spacecraft",
		"space-object", "starship", "trap", "vehicle", "vehicles",
	];

	/**
	 * Sets if the setting will be visible in the module's settings
	 * @type {Boolean}
	 */
	vehicleConfig = false;

	/**
	 * List with actor types that are considered vehicles (e.g. spacecraft, drone, etc)
	 * @type {string[]}
	 */
	vehicleTypes = ["vehicle"];

	/**
	 * Calculates the fraction of the current health divided by the maximum health.
	 * @param {TokenDocument} token
	 * @returns {Number}	Number between 0.0 and 1.0.
	 */
	fraction(token) {
		throw new Error("A subclass of the SystemProvider must implement the fraction method.");
	}

	/**
	 * System-specific logic for the refreshToken hook.
	 * @param {Token} token
	 * @param {Object} flags
	 *
	 * @see pf2eEstimationProvider
	 */
	refreshToken(token, flags) {}

	/**
	 * Returns a set of system-specific settings. All settings are registered as part of this module.
	 *
	 * Names and Hints are unnecessary if they are set as "systemname.setting.name" and "systemname.setting.hint".
	 *
	 * Scope is unnecessary if "world"
	 *
	 * Config is unnecessary if true
	 * @returns {{string: {SettingConfig}}}
	 */
	get settings() {
		return {};
	}

	/**
	 * Whether the token's actor is a vehicle. Used by breakCondition.
	 * @returns {Boolean}
	 *
	 * @see alienrpgEstimationProvider
	 */
	isVehicle(token) {
		return this.vehicleTypes.includes(token.actor.type);
	}

	/**
	 * Whether the token can be shown as dead. Vehicles and objects can't.
	 * @param {Token} token
	 * @returns {Boolean}
	 */
	canDie(token) {
		return !this.isVehicle(token) && !this.inanimateTypes.includes(token.actor.type.toLowerCase());
	}

	/**
	 * Whether the token shouldn't show an estimate.
	 * @param {Token} token
	 * @returns {Boolean}
	 *
	 * @see dnd5eEstimationProvider
	 * @see pf2eEstimationProvider
	 */
	breakCondition(token) {
		const breakOnZeroMaxHP = this.parent.settings.breakOnZeroMaxHP;

		if (this.vehicleConfig && this.isVehicle(token) && this.parent.settings.hideVehicleHP) return true;

		// "false" was the original value of "none" for when the setting was a Boolean
		if (this.breakOnZeroMaxHP && !["false", "none"].includes(breakOnZeroMaxHP)) {
			// "true" was the original value of 0 for when the setting was a Boolean
			if (breakOnZeroMaxHP === "zero" || breakOnZeroMaxHP === "true") return this.breakAttribute(token) === 0;
			if (breakOnZeroMaxHP === "one") return this.breakAttribute(token) === 1;
			if (breakOnZeroMaxHP === "zeroOrOne") return this.breakAttribute(token) <= 1;
		}

		return false;
	}

	breakAttribute(token) {
		return token.actor?.system?.attributes?.hp?.max;
	}

	/**
	 * Whether a table of estimates applies to the token: it has conditions, and the token meets all of them.
	 * @param {Token} token
	 * @param {Object} table
	 * @returns {Boolean}
	 *
	 * @see Estimator.getTables
	 */
	matchesTable(token, table) {
		const conditions = this.getConditions(token, table).filter((condition) => condition !== null);
		return conditions.length > 0 && conditions.every(Boolean);
	}

	/**
	 * Check each kind of condition of a table. Systems add their own ones.
	 * @param {Token} token
	 * @param {Object} table
	 * @returns {(Boolean|null)[]}	`null` for a condition that isn't set in this table
	 *
	 * @see dnd5eEstimationProvider
	 */
	getConditions(token, { actorTypes, statusEffects }) {
		return [
			actorTypes.size ? actorTypes.has(token.actor.type) : null,
			statusEffects.size ? this.hasStatus(token, statusEffects) : null,
		];
	}

	/**
	 * Whether the token has at least one of the status effects.
	 * @param {Token} token
	 * @param {Set<string>} statusEffects
	 * @returns {Boolean}
	 *
	 * @see pf2eEstimationProvider
	 */
	hasStatus(token, statusEffects) {
		return statusEffects.intersects(token.actor.statuses);
	}

	/**
	 * This is for the big marker shown on defeated tokens (the skull marker by default).
	 * Only use this if your system doesn't add the marker as an effect.
	 * @returns {Boolean}
	 *
	 * @see swadeEstimationProvider
	 */
	tokenEffects(token) {
		return token.actor.statuses.has(CONFIG.specialStatusEffects.DEFEATED);
	}

	/**
	 * Validates if a given HP object is valid.
	 * @param {TokenDocument} token
	 * @param {{value: Number, max: Number, temp: Number?}} hp	The HP object.
	 * @param {String} hpPath	The HP Data Path.
	 */
	_checkValidHP(token, hp, hpPath) {
		if (hp === undefined || hp === null) {
			if (hpPath === "") {
				throw new Error(
					`The HP is undefined, try using the ${_loc(
						"NHE.core.custom.FractionHP.name"
					)} setting.`
				);
			} else {
				throw new Error(
					`The ${_loc(
						"NHE.core.custom.FractionHP.name"
					)} setting ("${hpPath}") is wrong.`
				);
			}
		} else if (hp.max === undefined) {
			throw new Error(
				`Token ${token.name}'s HP has no maximum value and the estimation can't be calculated without it.`
			);
		}
	}
}

