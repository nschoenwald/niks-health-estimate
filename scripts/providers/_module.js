import { MODULE_NAME } from "../context.js";
import a5e from "./a5e.js";
import ageSystem from "./age-system.js";
import alienrpg from "./alienrpg.js";
import archmage from "./archmage.js";
import bandOfBlades from "./band-of-blades.js";
import bladeRunner from "./blade-runner.js";
import bladesInTheDark from "./blades-in-the-dark.js";
import CoC7 from "./CoC7.js";
import cosmereRpg from "./cosmere-rpg.js";
import crucible from "./crucible.js";
import CustomSystemBuilder from "./custom-system-builder.js";
import cyberpunkRedCore from "./cyberpunk-red-core.js";
import cyphersystem from "./cyphersystem.js";
import D35E from "./D35E.js";
import daggerheart from "./daggerheart.js";
import dnd4e from "./dnd4e.js";
import dnd5e from "./dnd5e.js";
import drawsteel from "./draw-steel.js";
import ds4 from "./ds4.js";
import dsa5 from "./dsa5.js";
import dungeonworld from "./dungeonworld.js";
import forbiddenLands from "./forbidden-lands.js";
import reveDeDragon from "./foundryvtt-reve-de-dragon.js";
import lancer from "./lancer.js";
import monsterweek from "./monsterweek.js";
import numenera from "./numenera.js";
import od6s from "./od6s.js";
import ose from "./ose.js";
import pbta from "./pbta.js";
import pf1 from "./pf1.js";
import pf2e from "./pf2e.js";
import ryuutama from "./ryuutama.js";
import scumAndVillainy from "./scum-and-villainy.js";
import sfrpg from "./sfrpg.js";
import shadowrun5e from "./shadowrun5e.js";
import splittermond from "./splittermond.js";
import starwarsffg from "./starwarsffg.js";
import swade from "./swade.js";
import swnr from "./swnr.js";
import symbaroum from "./symbaroum.js";
import t2k4e from "./t2k4e.js";
import Generic from "./templates/Generic.js";
import tor2e from "./tor2e.js";
import tormenta20 from "./tormenta20.js";
import trpg from "./trpg.js";
import twodsix from "./twodsix.js";
import uesrpg from "./uesrpg-d100.js";
import weirdwizard from "./weirdwizard.js";
import wfrp4e from "./wfrp4e.js";
import worldbuilding from "./worldbuilding.js";
import wrathAndGlory from "./wrath-and-glory.js";
import yzecoriolis from "./yzecoriolis.js";

/**
 * The provider of each game system, by system id. Other modules add theirs with HealthEstimate#registerProvider.
 * @type {Record<string, typeof EstimationProvider>}
 */
export const providers = {
	a5e,
	"age-system": ageSystem,
	alienrpg,
	archmage,
	"band-of-blades": bandOfBlades,
	"blade-runner": bladeRunner,
	"blades-in-the-dark": bladesInTheDark,
	CoC7,
	"cosmere-rpg": cosmereRpg,
	crucible,
	"custom-system-builder": CustomSystemBuilder,
	"cyberpunk-red-core": cyberpunkRedCore,
	cyphersystem,
	D35E,
	daggerheart,
	dnd4e,
	dnd5e,
	"draw-steel": drawsteel,
	ds4,
	dsa5,
	dungeonworld,
	"forbidden-lands": forbiddenLands,
	"foundryvtt-reve-de-dragon": reveDeDragon,
	lancer,
	monsterweek,
	numenera,
	od6s,
	ose,
	pbta,
	pf1,
	pf2e,
	ryuutama,
	"scum-and-villainy": scumAndVillainy,
	sf2e: pf2e,
	sfrpg,
	shadowrun5e,
	splittermond,
	starwarsffg,
	swade,
	swnr,
	symbaroum,
	t2k4e,
	tor2e,
	tormenta20,
	trpg,
	twodsix,
	"uesrpg-d100": uesrpg,
	weirdwizard,
	wfrp4e,
	worldbuilding,
	"wrath-and-glory": wrathAndGlory,
	yzecoriolis,
};

/**
 * Create the provider of a game system. Systems without one, or whose provider doesn't work with the installed version
 * of the system, get the generic one.
 * @param {string} systemId
 * @returns {EstimationProvider}
 */
export function createProvider(systemId) {
	const Provider = Object.hasOwn(providers, systemId) ? providers[systemId] : Generic;
	try {
		return new Provider();
	} catch(err) {
		console.error(`${MODULE_NAME} | The support for the system "${systemId}" failed. The generic one is used instead.`, err);
		return new Generic();
	}
}
