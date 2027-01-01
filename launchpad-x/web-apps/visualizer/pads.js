// Shows a frame of 64 colours on the Launchpad's 8x8 grid.

import { padNumber, rgbMessage } from "../launchpad.js";
import { SIZE } from "./visualizations.js";

/** Remembers what each pad shows, so that only changes are sent. */
export class PadGrid {
  #sent = [];

  constructor(output) {
    this.output = output;
  }

  show(frame) {
    const changed = [];
    frame.forEach((colour, i) => {
      const rgb = colour.map((channel) => Math.round(channel * 127));
      const key = rgb.join(" ");
      if (this.#sent[i] === key) return;
      this.#sent[i] = key;
      changed.push({ pad: padNumber(Math.floor(i / SIZE) + 1, (i % SIZE) + 1), rgb });
    });
    if (changed.length) this.output.send(rgbMessage(changed));
  }
}
