// The visualizations. Each one is { name, create }, and create() returns a function
// that is called for every update:
//
//   draw(sound, seconds) -> 64 colours
//
// `sound` comes from listener.js, and `seconds` is the time since the last update.
// Colours are [red, green, blue], each 0 to 1, row by row from the bottom left pad.
// Add an entry to VISUALIZATIONS to make a new one.

export const SIZE = 8;
const PAD_COUNT = SIZE * SIZE;
const BLACK = [0, 0, 0];

const clamp = (value) => Math.min(1, Math.max(0, value));
const randomInt = (count) => Math.floor(Math.random() * count);
const scale = (colour, amount) => colour.map((channel) => channel * amount);
const add = (a, b) => a.map((channel, i) => clamp(channel + b[i]));
/** How far to move towards a target to cover most of the way in `time` seconds. */
const ease = (seconds, time) => 1 - Math.exp(-seconds / time);

/** Calls colourAt(x, y) for every pad. x is 0 on the left, y is 0 at the bottom. */
const paint = (colourAt) =>
  Array.from({ length: PAD_COUNT }, (_, i) => colourAt(i % SIZE, Math.floor(i / SIZE)));

/** A bright colour from its hue in degrees: 0 red, 120 green, 240 blue. */
function hueColour(hue) {
  const channel = (offset) => clamp(Math.abs(((hue / 60 + offset) % 6) - 3) - 1);
  return [channel(0), channel(4), channel(2)];
}

/** Blue when quiet, through green and yellow, to red when loud. */
export const levelColour = (level) => hueColour(220 * (1 - level));

/** Red for bass, through the rainbow, to violet for treble. */
const bandColour = (band) => hueColour((band / 7) * 275);

/** One column per band. The top lit pad dims as the level drops. */
function bars() {
  return ({ levels }) =>
    paint((x, y) => scale(levelColour(levels[x]), clamp(levels[x] * SIZE - y)));
}

/** Every beat sends out a ring: bass from the bottom, treble from the top. */
function ripples() {
  const PADS_PER_SECOND = 9;
  const MOST_RINGS = 6;
  let rings = [];
  return ({ beat }, seconds) => {
    for (const ring of rings) ring.age += seconds;
    if (beat) {
      rings.push({
        x: Math.random() * 7,
        y: beat.band,
        age: 0,
        life: 0.9 - beat.band * 0.06, // Bass rings last longest, so they spread furthest.
        colour: scale(bandColour(beat.band), beat.strength),
      });
    }
    rings = rings.filter((ring) => ring.age < ring.life).slice(-MOST_RINGS);
    return paint((x, y) => rings.reduce((colour, ring) => {
      const distance = Math.hypot(x - ring.x, y - ring.y);
      const onRing = clamp(1.1 - Math.abs(distance - ring.age * PADS_PER_SECOND));
      return add(colour, scale(ring.colour, onRing * Math.sqrt(1 - ring.age / ring.life)));
    }, BLACK));
  };
}

/** The newest sound is the bottom row, and older sound moves up. */
function waterfall() {
  const ROW_SECONDS = 0.15;
  const rows = Array.from({ length: SIZE }, () => new Array(SIZE).fill(0));
  let rowAge = 0;
  return ({ levels }, seconds) => {
    rowAge += seconds;
    if (rowAge >= ROW_SECONDS) {
      rowAge %= ROW_SECONDS;
      rows.pop();
      rows.unshift([...levels]);
    }
    // Keep each row's loudest moment, so short sounds aren't missed.
    rows[0] = rows[0].map((level, x) => Math.max(level, levels[x]));
    return paint((x, y) => {
      const level = rows[y][x];
      return scale(levelColour(level), level * (1 - y * 0.08));
    });
  };
}

/** Bass feeds the flames, and treble hits throw off sparks. */
function fire() {
  const FLICKER_SECONDS = 0.08;
  const EMBER_HEIGHT = 1.3; // In pads, when there's no sound.
  const TALLEST = 9;
  const targets = new Array(SIZE).fill(EMBER_HEIGHT);
  const heights = new Array(SIZE).fill(0);
  let sparks = [];
  let flickerAge = Infinity;
  let time = 0;

  // Black, red, orange, yellow, then nearly white.
  const heatColour = (heat) => [clamp(heat * 2.2), clamp(heat * 1.6 - 0.45), clamp(heat * 2 - 1.5)];

  return ({ levels, hits }, seconds) => {
    const bass = Math.max(levels[0], levels[1], levels[2] * 0.8);
    time += seconds;
    flickerAge += seconds;
    if (flickerAge >= FLICKER_SECONDS) {
      flickerAge = 0;
      for (let x = 0; x < SIZE; x++) {
        // Each column flares up at its own pace, to make separate flames.
        const flare = 0.5 + 0.5 * Math.sin(time * (1.9 + ((x * 5) % 8) * 0.35) + x * 2.4);
        const flicker = 0.3 + flare * 0.5 + Math.random() * 0.35;
        targets[x] = EMBER_HEIGHT + bass * TALLEST * flicker;
      }
    }
    targets.forEach((target, x) => {
      heights[x] += (target - heights[x]) * ease(seconds, target > heights[x] ? 0.04 : 0.15);
    });

    for (const spark of sparks) spark.y += spark.speed * seconds;
    for (const { band } of hits) {
      if (band >= 5) sparks.push({ x: randomInt(SIZE), y: 1, speed: 8 + Math.random() * 6 });
    }
    sparks = sparks.filter((spark) => spark.y < SIZE);

    const strength = 0.45 + bass * 0.6; // Embers are red, and loud flames nearly white.
    const frame = paint((x, y) => heatColour(clamp(1 - y / heights[x]) * strength));
    for (const spark of sparks) {
      const pad = Math.floor(spark.y) * SIZE + spark.x;
      frame[pad] = add(frame[pad], [1, 0.8, 0.3]);
    }
    return frame;
  };
}

/** A soft blob that swells with the volume, red for bass to pale blue for treble. */
function glow() {
  let size = 0;
  let tone = 0;
  let time = 0;
  return ({ volume, pitch }, seconds) => {
    size += (volume - size) * ease(seconds, volume > size ? 0.1 : 0.45);
    tone += (pitch - tone) * ease(seconds, 0.5);
    time += seconds;
    // Drift slowly, so a steady sound doesn't look frozen.
    const centreX = 3.5 + Math.sin(time * 0.5) * 0.8;
    const centreY = 3.5 + Math.cos(time * 0.37) * 0.8;
    const radius = 1 + size * 6;
    const colour = hueColour(tone * 230).map((channel) => channel + (1 - channel) * tone ** 2 * 0.6);
    return paint((x, y) => {
      const distance = Math.hypot(x - centreX, y - centreY) / radius;
      return scale(colour, clamp(1 - distance ** 2) * clamp(size * 2));
    });
  };
}

/** Stars light up at random and fade. Pitch sets the colour, loudness the number. */
function starfield() {
  const FADE_SECONDS = 0.5;
  const STARS_PER_SECOND = 9; // For each band, at its loudest.
  let stars = new Array(PAD_COUNT).fill(BLACK);
  const light = (band, brightness) => {
    stars[randomInt(PAD_COUNT)] = scale(bandColour(band), brightness);
  };
  return ({ levels, hits }, seconds) => {
    stars = stars.map((star) => scale(star, Math.exp(-seconds / FADE_SECONDS)));
    levels.forEach((level, band) => {
      if (Math.random() < level ** 2 * STARS_PER_SECOND * seconds) light(band, 0.2 + level * 0.8);
    });
    for (const { band, strength } of hits) {
      for (let i = 0; i < 3; i++) light(band, strength);
    }
    return stars;
  };
}

/** Conway's Game of Life. Beats drop in new cells, and the edges wrap around. */
function life() {
  // Small shapes that grow or travel, as [x, y] cells.
  const SHAPES = [
    [[1, 0], [2, 1], [0, 2], [1, 2], [2, 2]], // glider
    [[1, 0], [2, 0], [0, 1], [1, 1], [1, 2]], // R-pentomino
    [[0, 0], [1, 0], [2, 0], [1, 1]], // T-tetromino
  ];
  const SILENT = 0.02;
  let cells = new Array(PAD_COUNT).fill(null); // A colour, or null when empty.
  let shown = new Array(PAD_COUNT).fill(BLACK);
  let age = 0;

  const wrap = (x, y) => ((y + SIZE) % SIZE) * SIZE + ((x + SIZE) % SIZE);

  function nextGeneration(isSilent) {
    cells = cells.map((cell, i) => {
      const x = i % SIZE;
      const y = Math.floor(i / SIZE);
      const neighbours = [];
      for (const dx of [-1, 0, 1]) {
        for (const dy of [-1, 0, 1]) {
          const neighbour = (dx || dy) && cells[wrap(x + dx, y + dy)];
          if (neighbour) neighbours.push(neighbour);
        }
      }
      // Some patterns never die, so clear them gradually once the sound stops.
      if (isSilent && (!cell || Math.random() < 0.25)) return null;
      if (cell) return neighbours.length === 2 || neighbours.length === 3 ? cell : null;
      if (neighbours.length !== 3) return null;
      // New cells mix their parents' colours, at full brightness.
      const mix = [0, 1, 2].map((c) => neighbours.reduce((sum, colour) => sum + colour[c], 0));
      return scale(mix, 1 / Math.max(...mix));
    });
  }

  return ({ beat, volume }, seconds) => {
    age += seconds;
    if (age >= 0.3 - volume * 0.15) {
      age = 0;
      nextGeneration(volume < SILENT);
    }
    if (beat) {
      const x = randomInt(SIZE);
      const y = randomInt(SIZE);
      for (const [dx, dy] of SHAPES[randomInt(SHAPES.length)]) {
        cells[wrap(x + dx, y + dy)] = bandColour(beat.band);
      }
    }
    shown = shown.map((colour, i) => {
      const target = cells[i] ?? BLACK;
      const amount = ease(seconds, cells[i] ? 0.03 : 0.15);
      return colour.map((channel, c) => channel + (target[c] - channel) * amount);
    });
    return shown;
  };
}

export const VISUALIZATIONS = {
  bars: { name: "Bars", create: bars },
  ripples: { name: "Ripples", create: ripples },
  waterfall: { name: "Waterfall", create: waterfall },
  fire: { name: "Fire", create: fire },
  glow: { name: "Breathing glow", create: glow },
  starfield: { name: "Starfield", create: starfield },
  life: { name: "Game of Life", create: life },
};
