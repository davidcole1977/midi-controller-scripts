import { textColumns } from "./font.js";

// Each pattern maps a pad and a time to { phase, level }:
//   phase  position in the colour cycle (any number, wraps every 1)
//   level  brightness, 0 to 1
// A pattern with oneColour set ignores phase and uses the single colour picker.
// A pattern with hasText set also receives the typed phrase, as { text }.
// x and y run 0-7 from the bottom left. t is in cycles, already scaled by speed.
// To add a pattern, add an entry here; the page picks it up by itself.

const TAU = Math.PI * 2;
const pulse = (cycles) => 0.5 + 0.5 * Math.cos(cycles * TAU);
const fromCentre = (x, y) => Math.hypot(x - 3.5, y - 3.5);

// Fixed pseudo-random number from 0 to 1 for each pad.
const scatter = (x, y) => {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return n - Math.floor(n);
};

// The 8x8 "squid" invader, top row first, in its two marching poses.
const INVADER = [
  ["...##...", "..####..", ".######.", "##.##.##", "########", "..#..#..", ".#.##.#.", "#.#..#.#"],
  ["...##...", "..####..", ".######.", "##.##.##", "########", ".#.##.#.", "#......#", ".#....#."],
];

// Blank columns before the phrase, so it scrolls fully off before it returns.
const TEXT_GAP = Array(8).fill("");

// Remembers the last phrase, so it is only drawn again when it changes.
let phrase = { text: null, columns: [] };
function phraseColumns(text) {
  if (phrase.text !== text) phrase = { text, columns: [...TEXT_GAP, ...textColumns(text)] };
  return phrase.columns;
}

export const PATTERNS = {
  wave: {
    name: "Wave",
    at: (x, y, t) => ({ phase: (x + y) / 14 - t, level: 1 }),
  },
  ripples: {
    name: "Ripples",
    at: (x, y, t) => {
      const d = fromCentre(x, y);
      return { phase: d / 10 - t / 4, level: pulse(d / 3.5 - t) ** 2 };
    },
  },
  spiral: {
    name: "Spiral",
    at: (x, y, t) => ({
      phase: Math.atan2(y - 3.5, x - 3.5) / TAU + fromCentre(x, y) / 8 - t,
      level: 1,
    }),
  },
  drift: {
    name: "Drift",
    at: (x, y, t) => ({
      phase:
        (Math.sin(x / 2 + t * 2) + Math.sin(y / 2.5 - t * 1.4) + Math.sin((x + y) / 4 + t)) / 6 +
        t / 4,
      level: 1,
    }),
  },
  sparkle: {
    name: "Sparkle",
    at: (x, y, t) => ({
      phase: scatter(y, x + 9) + t / 8,
      level: pulse(t * (0.5 + scatter(x + 5, y) / 2) + scatter(x, y)) ** 4,
    }),
  },
  invader: {
    name: "Space Invader",
    oneColour: true,
    at: (x, y, t) => {
      const pose = INVADER[Math.floor(t * 4) % INVADER.length];
      return { phase: 0, level: pose[7 - y][x] === "#" ? 1 : 0 };
    },
  },
  text: {
    name: "Scrolling text",
    hasText: true,
    at: (x, y, t, { text }) => {
      const columns = phraseColumns(text);
      const column = (x + Math.floor(t * 16)) % columns.length;
      return { phase: column / 24, level: columns[column][7 - y] === "#" ? 1 : 0 };
    },
  },
};

/** Fully saturated rainbow colour, 0-127 per channel. */
export function rainbow(phase) {
  return [0, 1 / 3, 2 / 3].map((offset) => {
    const h = (((phase - offset) % 1) + 1) % 1;
    const distance = Math.min(h, 1 - h) * 6;
    return 127 * Math.min(1, Math.max(0, 2 - distance));
  });
}

/** Smooth cycle from colour a to colour b and back. */
export function blend(a, b) {
  return (phase) => {
    const mix = pulse(phase);
    return a.map((channel, i) => channel * mix + b[i] * (1 - mix));
  };
}

/** The colour of one pad as three whole numbers, 0-127. */
export function padColour(pattern, palette, x, y, t, options) {
  const { phase, level } = pattern.at(x, y, t, options);
  return palette(phase).map((channel) => Math.round(channel * level));
}
