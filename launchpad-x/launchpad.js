// Launchpad X message builders and connection.
// Reference: Novation Launchpad X Programmer's Reference Guide.

const HEADER = [0xf0, 0x00, 0x20, 0x29, 0x02, 0x0c];
const END = 0xf7;

const CMD_LED_LIGHTING = 0x03;
const CMD_PROGRAMMER_LIVE = 0x0e;
const LIGHTING_RGB = 0x03;

const sysex = (...body) => [...HEADER, ...body, END];

export const PROGRAMMER_MODE = sysex(CMD_PROGRAMMER_LIVE, 1);
export const LIVE_MODE = sysex(CMD_PROGRAMMER_LIVE, 0);

/** Pad number in Programmer mode. Row 1 is the bottom, column 1 the left. */
export const padNumber = (row, column) => row * 10 + column;

/** "#rrggbb" (0-255 per channel) to the Launchpad's 0-127 range. */
export function hexToRgb7(hex) {
  return [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) >> 1);
}

/** One message that sets any number of pads: [{ pad, rgb: [r, g, b] }, ...] */
export function rgbMessage(pads) {
  return sysex(
    CMD_LED_LIGHTING,
    ...pads.flatMap(({ pad, rgb }) => [LIGHTING_RGB, pad, ...rgb]),
  );
}

/** Ask for MIDI access and find the Launchpad X's "LPX MIDI" port. */
export async function findLaunchpad() {
  if (!navigator.requestMIDIAccess) {
    throw new Error("This browser has no Web MIDI support. Please use Chrome.");
  }
  const access = await navigator.requestMIDIAccess({ sysex: true });
  const outputs = [...access.outputs.values()].filter((o) => o.state === "connected");
  const output = outputs.find((o) => /LPX MIDI/i.test(o.name));
  if (!output) {
    const names = outputs.map((o) => o.name).join(", ") || "none";
    throw new Error(`No "LPX MIDI" port found. MIDI outputs seen: ${names}.`);
  }
  await output.open();
  return output;
}
