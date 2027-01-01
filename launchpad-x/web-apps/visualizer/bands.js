// Turns an audio spectrum into eight levels from 0 (quiet) to 1 (loud).

export const BAND_COUNT = 8;

// The centres of the first and last bands, as shown under the bars.
const LOWEST_CENTRE_HZ = 58;
const HIGHEST_CENTRE_HZ = 15000;

// Each band is the same musical width: just over an octave.
const BAND_RATIO = (HIGHEST_CENTRE_HZ / LOWEST_CENTRE_HZ) ** (1 / (BAND_COUNT - 1));
export const BAND_CENTRES = Array.from(
  { length: BAND_COUNT },
  (_, i) => LOWEST_CENTRE_HZ * BAND_RATIO ** i,
);
const LOWEST_EDGE_HZ = LOWEST_CENTRE_HZ / Math.sqrt(BAND_RATIO);
const upperEdge = (band) => BAND_CENTRES[band] * Math.sqrt(BAND_RATIO);

// Music is usually weaker at high frequencies, so lift each band a bit more
// than the one below it.
const LIFT_PER_BAND_DB = 1.5;

// The quietest and loudest sounds the bars show, before sensitivity is added.
const QUIET_DB = -50;
const LOUD_DB = -10;

// What a full-volume sine wave adds up to in an AnalyserNode's spectrum, so that
// it measures 0 dB.
const FULL_SCALE_POWER = 0.0762;

// How quickly bars rise and fall, in seconds. Lower is faster.
const RISE_SECONDS = 0.02;
const FALL_SECONDS = 0.18;

/** Eight levels from AnalyserNode.getFloatFrequencyData() values. */
export function bandLevels(spectrum, sampleRate, sensitivityDb = 0) {
  const hzPerBin = sampleRate / 2 / spectrum.length;
  const power = new Array(BAND_COUNT).fill(0);
  let band = 0;
  for (let bin = Math.ceil(LOWEST_EDGE_HZ / hzPerBin); bin < spectrum.length; bin++) {
    while (band < BAND_COUNT && bin * hzPerBin >= upperEdge(band)) band++;
    if (band === BAND_COUNT) break;
    power[band] += 10 ** (spectrum[bin] / 10);
  }
  return power.map((sum, i) => {
    const db = 10 * Math.log10(sum / FULL_SCALE_POWER) + i * LIFT_PER_BAND_DB + sensitivityDb;
    return Math.min(1, Math.max(0, (db - QUIET_DB) / (LOUD_DB - QUIET_DB)));
  });
}

/** Move a level towards its target: quickly up, slowly down. */
export function smooth(level, target, seconds) {
  const time = target > level ? RISE_SECONDS : FALL_SECONDS;
  return target + (level - target) * Math.exp(-seconds / time);
}
