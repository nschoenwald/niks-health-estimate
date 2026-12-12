/**
 * This module's context: ids, logging and cached setting reads for every file.
 * Other files import from here, never from `main.js`.
 *
 * @introduced v14.0.0
 */
import { createContext } from "./utils/create-context.js";

/** Id of the original Health Estimate module this one is forked from. */
export const LEGACY_ID = "healthEstimate";

export const MODULE_NAME = "Nik's Health Estimate";

export const { MODULE_ID, log, getSetting } = createContext({ moduleId: "niks-health-estimate", label: MODULE_NAME });

/**
 * The running {@link HealthEstimate} instance. It is also the module's public API.
 * @returns {HealthEstimate|undefined}
 */
export const getManager = () => game.modules.get(MODULE_ID)?.api;
