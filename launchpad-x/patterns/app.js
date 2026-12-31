import {
  LIVE_MODE, PROGRAMMER_MODE, findLaunchpad, hexToRgb7, padNumber, rgbMessage,
} from "../launchpad.js";
import { PATTERNS, blend, padColour, rainbow } from "./patterns.js";

const $ = (id) => document.getElementById(id);

let output = null;
let playing = true;
let time = 0;
let lastTick = performance.now();

// Pads in screen order (top row first), each with its preview square.
const pads = [];
for (let y = 7; y >= 0; y--) {
  for (let x = 0; x < 8; x++) {
    const square = $("grid").appendChild(document.createElement("div"));
    pads.push({ x, y, pad: padNumber(y + 1, x + 1), square, shown: "", sent: "" });
  }
}

for (const [key, { name }] of Object.entries(PATTERNS)) {
  $("pattern").add(new Option(name, key));
}

function currentPalette(pattern) {
  if (pattern.oneColour) {
    const colour = hexToRgb7($("colour").value);
    return () => colour;
  }
  if ($("palette").value === "rainbow") return rainbow;
  return blend(hexToRgb7($("colourA").value), hexToRgb7($("colourB").value));
}

function draw() {
  const pattern = PATTERNS[$("pattern").value];
  const palette = currentPalette(pattern);
  const options = { text: $("text").value };
  const changed = [];

  for (const p of pads) {
    const rgb = padColour(pattern, palette, p.x, p.y, time, options);
    const colour = rgb.map((channel) => channel * 2).join(" ");
    if (colour !== p.shown) {
      p.square.style.background = `rgb(${colour})`;
      p.shown = colour;
    }
    if (output && colour !== p.sent) {
      changed.push({ pad: p.pad, rgb });
      p.sent = colour;
    }
  }
  if (changed.length) output.send(rgbMessage(changed));
}

function tick() {
  const now = performance.now();
  // Cap the step so the pattern doesn't jump after the computer sleeps.
  const seconds = Math.min((now - lastTick) / 1000, 0.1);
  lastTick = now;
  if (playing) time += seconds * Number($("speed").value);
  draw();
}

function showConnected(connected, status) {
  $("connect").disabled = connected;
  $("reset").disabled = !connected;
  $("status").textContent = status;
}

function disconnected(status) {
  output = null;
  showConnected(false, status);
}

async function connect() {
  $("connect").disabled = true;
  $("status").textContent = "Connecting…";
  try {
    const found = await findLaunchpad();
    found.onstatechange = ({ port }) => {
      if (output && port.state === "disconnected") disconnected("Launchpad unplugged.");
    };
    found.send(PROGRAMMER_MODE);
    for (const p of pads) p.sent = "";
    output = found;
    showConnected(true, `Connected to ${found.name}.`);
  } catch (error) {
    disconnected(`Could not connect. ${error.message}`);
  }
}

// Programmer mode disables the Launchpad's own Setup menu, so always hand it
// back in Live mode, including when the page closes.
function reset() {
  if (!output) return;
  output.send(LIVE_MODE);
  disconnected("Launchpad is back in Live mode.");
}

function showControls() {
  const pattern = PATTERNS[$("pattern").value];
  const oneColour = Boolean(pattern.oneColour);
  $("textField").hidden = !pattern.hasText;
  $("oneColour").hidden = !oneColour;
  $("colours").hidden = oneColour;
  for (const label of document.querySelectorAll(".blend")) {
    label.hidden = oneColour || $("palette").value !== "blend";
  }
}

$("connect").addEventListener("click", connect);
$("reset").addEventListener("click", reset);
$("palette").addEventListener("change", showControls);
$("pattern").addEventListener("change", () => {
  time = 0; // Start from the beginning, so text scrolls in from the right.
  showControls();
});
$("play").addEventListener("click", () => {
  playing = !playing;
  $("play").textContent = playing ? "Pause" : "Play";
});
window.addEventListener("pagehide", reset);

showControls(); // Browsers can restore earlier form values on reload.
new Worker("ticker.js").addEventListener("message", tick);
