// Follows the sound over time, and describes it for the visualizations.

import { BAND_COUNT, smooth } from "./bands.js";

// A hit is a band jumping this far above its recent average. Lower finds more hits.
const HIT_JUMP = 0.18;
const HIT_MIN_LEVEL = 0.25;
const HIT_GAP_SECONDS = 0.15; // The shortest time between hits in one band.
const AVERAGE_SECONDS = 0.25;
const BEAT_GAP_SECONDS = 0.12;

export class Listener {
  levels = new Array(BAND_COUNT).fill(0);
  #averages = new Array(BAND_COUNT).fill(0);
  #sinceHit = new Array(BAND_COUNT).fill(Infinity);
  #sinceBeat = Infinity;

  /**
   * Take in the latest band levels, and return:
   * - levels: the eight levels, smoothed
   * - volume: overall loudness, 0 to 1
   * - pitch: where most of the sound is, from 0 (bass) to 1 (treble)
   * - hits: sudden sounds since the last update, as [{ band, strength }]
   * - beat: the strongest hit, or null. One drum often hits several bands at once,
   *   so this is better for big effects.
   */
  update(targets, seconds) {
    const hits = [];
    targets.forEach((target, band) => {
      this.levels[band] = smooth(this.levels[band], target, seconds);

      const jump = target - this.#averages[band];
      this.#sinceHit[band] += seconds;
      if (jump > HIT_JUMP && target > HIT_MIN_LEVEL && this.#sinceHit[band] > HIT_GAP_SECONDS) {
        hits.push({ band, strength: Math.min(1, 0.4 + jump) });
        this.#sinceHit[band] = 0;
      }
      this.#averages[band] += jump * (1 - Math.exp(-seconds / AVERAGE_SECONDS));
    });

    let beat = null;
    this.#sinceBeat += seconds;
    if (hits.length && this.#sinceBeat > BEAT_GAP_SECONDS) {
      beat = hits.reduce((best, hit) => (hit.strength > best.strength ? hit : best));
      this.#sinceBeat = 0;
    }

    const levels = [...this.levels];
    const volume = levels.reduce((sum, level) => sum + level, 0) / BAND_COUNT;
    const weights = levels.map((level) => level ** 2);
    const total = weights.reduce((sum, weight) => sum + weight, 0);
    const pitch = total > 0.0001
      ? weights.reduce((sum, weight, band) => sum + weight * band, 0) / total / (BAND_COUNT - 1)
      : 0;
    return { levels, volume, pitch, hits, beat };
  }
}
