// STARFALL CHART — resources: fuel, exotic matter, credits and the chart count.
// Every number the HUD shows comes from here, so the economy has one source.
import { EXOTIC_GOAL, FUEL_MAX, WORLDS_TO_CHART } from './config.js';

export function createResources() {
  return {
    fuel: FUEL_MAX,
    exotic: 0,
    credits: 0,
    charted: 0,
  };
}

/** Drain fuel; returns true while any fuel remains. */
export function drainFuel(res, amount) {
  res.fuel = Math.max(0, res.fuel - amount);
  return res.fuel > 0;
}

/** Top the tank up; returns how much fuel was actually added. */
export function addFuel(res, amount) {
  const before = res.fuel;
  res.fuel = Math.min(FUEL_MAX, res.fuel + amount);
  return res.fuel - before;
}

/** Bank exotic matter from a scan; returns the new total. */
export function gainExotic(res, amount) {
  res.exotic += amount;
  return res.exotic;
}

/** Bank credits from a discovery. */
export function gainCredits(res, amount) {
  res.credits += amount;
  return res.credits;
}

/** Mark one more world charted. */
export function chartOne(res) {
  res.charted = Math.min(WORLDS_TO_CHART, res.charted + 1);
  return res.charted;
}

/** The jump home opens only when the survey is complete and the hold is full. */
export function jumpReady(res) {
  return res.charted >= WORLDS_TO_CHART && res.exotic >= EXOTIC_GOAL;
}

/** One-line objective text for the HUD. */
export function objectiveText(res) {
  return `CHART ${res.charted}/${WORLDS_TO_CHART} WORLDS  ·  EXOTIC ${res.exotic}/${EXOTIC_GOAL}`;
}
