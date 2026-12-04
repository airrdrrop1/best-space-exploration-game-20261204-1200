// VELA SURVEY — the discovery log and the survey objectives.
// One job: remember what was found and what is left to do.

export class DiscoveryLog {
  constructor() {
    this.entries = [];
    this.clock = 0;
  }

  add(text, kind) {
    this.entries.push({ t: this.clock, text, kind: kind || 'info' });
    if (this.entries.length > 40) this.entries.shift();
  }

  recent(n) {
    return this.entries.slice(-n);
  }
}

export function formatClock(seconds) {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}
