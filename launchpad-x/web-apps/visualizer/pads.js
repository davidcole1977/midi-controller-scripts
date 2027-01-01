// Draws the eight levels on the Launchpad's 8x8 grid, one column per band.

import { padNumber, rgbMessage } from "../launchpad.js";

const ROWS = 8;

/** Blue when quiet, through green and yellow, to red when loud. Each channel is 0 to 1. */
export function levelColour(level) {
  const hue = (220 * (1 - level)) / 60;
  const channel = (offset) => {
    const position = (hue + offset) % 6;
    return Math.min(1, Math.max(0, Math.abs(position - 3) - 1));
  };
  return [channel(0), channel(4), channel(2)];
}

/** All 64 pads for eight levels. The top lit pad dims as the level drops. */
export function levelPads(levels) {
  return levels.flatMap((level, x) => {
    const colour = levelColour(level);
    return Array.from({ length: ROWS }, (_, y) => {
      const brightness = Math.min(1, Math.max(0, level * ROWS - y));
      return {
        pad: padNumber(y + 1, x + 1),
        rgb: colour.map((channel) => Math.round(channel * brightness * 127)),
      };
    });
  });
}

/** Remembers what each pad shows, so that only changes are sent. */
export class PadGrid {
  #sent = new Map();

  constructor(output) {
    this.output = output;
  }

  show(levels) {
    const changed = levelPads(levels).filter(({ pad, rgb }) => {
      const colour = rgb.join(" ");
      if (this.#sent.get(pad) === colour) return false;
      this.#sent.set(pad, colour);
      return true;
    });
    if (changed.length) this.output.send(rgbMessage(changed));
  }
}
