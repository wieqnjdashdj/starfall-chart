// STARFALL CHART — the discovery log: every scan, find and warning the survey
// makes, kept in order with the mission clock time it happened at.

export const LOG_KINDS = {
  info: '#8fb4d8',
  discovery: '#ffd27a',
  success: '#5ee6a8',
  warning: '#ff9a5c',
};

export function createLog() {
  return { entries: [] };
}

/** Append an entry. `clock` is the mission time in seconds. */
export function addLog(log, kind, text, clock) {
  log.entries.push({ kind, text, clock });
  if (log.entries.length > 40) log.entries.shift();
  return log.entries[log.entries.length - 1];
}

/** The last `count` entries, oldest first, for the HUD panel. */
export function recentLog(log, count) {
  return log.entries.slice(-count);
}

/** "MM:SS" for a mission clock in seconds. */
export function clockText(seconds) {
  const total = Math.max(0, Math.floor(seconds));
  const mm = String(Math.floor(total / 60)).padStart(2, '0');
  const ss = String(total % 60).padStart(2, '0');
  return `${mm}:${ss}`;
}
