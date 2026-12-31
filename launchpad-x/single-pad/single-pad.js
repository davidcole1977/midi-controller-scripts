import {
  LIVE_MODE, PROGRAMMER_MODE, findLaunchpad, hexToRgb7, padNumber, rgbMessage,
} from "../launchpad.js";

const $ = (id) => document.getElementById(id);
const OFF = [0, 0, 0];

let output = null;
let litPad = null;

for (const id of ["row", "column"]) {
  for (let n = 1; n <= 8; n++) $(id).add(new Option(n, n));
}

function send(message) {
  output.send(message);
  $("message").textContent = message
    .map((byte) => byte.toString(16).toUpperCase().padStart(2, "0"))
    .join(" ");
}

function showConnected(connected, status) {
  $("connect").disabled = connected;
  $("controls").disabled = !connected;
  $("status").textContent = status;
}

function disconnected(status) {
  output = null;
  litPad = null;
  showConnected(false, status);
}

async function connect() {
  $("connect").disabled = true;
  $("status").textContent = "Connecting…";
  try {
    output = await findLaunchpad();
    output.onstatechange = ({ port }) => {
      if (output && port.state === "disconnected") disconnected("Launchpad unplugged.");
    };
    send(PROGRAMMER_MODE);
    showConnected(true, `Connected to ${output.name}, in Programmer mode.`);
  } catch (error) {
    disconnected(`Could not connect. ${error.message}`);
  }
}

function lightPad() {
  const pad = padNumber(Number($("row").value), Number($("column").value));
  const pads = [{ pad, rgb: hexToRgb7($("colour").value) }];
  // Only one pad is lit at a time, so clear the previous one.
  if (litPad !== null && litPad !== pad) pads.unshift({ pad: litPad, rgb: OFF });
  send(rgbMessage(pads));
  litPad = pad;
}

function turnOff() {
  if (litPad === null) return;
  send(rgbMessage([{ pad: litPad, rgb: OFF }]));
  litPad = null;
}

// Programmer mode disables the Launchpad's own Setup menu, so always hand it
// back in Live mode, including when the page closes.
function reset() {
  if (!output) return;
  if (litPad !== null) turnOff();
  send(LIVE_MODE);
  disconnected("Launchpad is back in Live mode.");
}

$("connect").addEventListener("click", connect);
$("light").addEventListener("click", lightPad);
$("off").addEventListener("click", turnOff);
$("reset").addEventListener("click", reset);
window.addEventListener("pagehide", reset);
