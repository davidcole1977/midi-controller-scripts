import { LIVE_MODE, PROGRAMMER_MODE, findLaunchpad } from "../launchpad.js";
import { BAND_CENTRES, bandLevels } from "./bands.js";
import { Listener } from "./listener.js";
import { PadGrid } from "./pads.js";
import { SIZE, VISUALIZATIONS, levelColour } from "./visualizations.js";

const $ = (id) => document.getElementById(id);

// Browsers only allow audio to start after a click, so these are made on demand.
let context = null;
let analyser = null;
let playerNode = null;
let spectrum = null;

let stream = null;
let streamNode = null;
let fileUrl = null;

const listener = new Listener();
let draw = null; // The chosen visualization.
let frame = new Array(SIZE * SIZE).fill([0, 0, 0]);
let lastUpdate = performance.now();

let grid = null; // Set while the Launchpad is connected.

const formatHz = (hz) => (hz < 1000 ? `${Math.round(hz)} Hz` : `${(hz / 1000).toFixed(1)} kHz`);

const bars = BAND_CENTRES.map((hz) => {
  const column = $("bars").appendChild(document.createElement("div"));
  const track = column.appendChild(document.createElement("div"));
  track.className = "track";
  const element = track.appendChild(document.createElement("div"));
  element.className = "bar";
  const label = column.appendChild(document.createElement("div"));
  label.className = "label";
  label.textContent = formatHz(hz);
  return element;
});

// The preview squares, in the same order as a frame: from the bottom left.
const squares = [];
for (let y = SIZE - 1; y >= 0; y--) {
  for (let x = 0; x < SIZE; x++) {
    squares[y * SIZE + x] = $("grid").appendChild(document.createElement("div"));
  }
}

for (const [key, { name }] of Object.entries(VISUALIZATIONS)) {
  $("visualization").add(new Option(name, key));
}

const cssColour = (colour) => `rgb(${colour.map((channel) => Math.round(channel * 255)).join(" ")})`;

function chooseVisualization() {
  const key = $("visualization").value;
  draw = VISUALIZATIONS[key].create();
  // The bars have a smoother version of their own on screen.
  $("bars").hidden = key !== "bars";
  $("grid").hidden = key === "bars";
}

// Move everything on by however long it has been since the last update.
function update() {
  const now = performance.now();
  // Cap the step so nothing jumps after the page has been paused.
  const seconds = Math.min((now - lastUpdate) / 1000, 0.1);
  lastUpdate = now;
  if (!analyser) return;
  analyser.getFloatFrequencyData(spectrum);
  const targets = bandLevels(spectrum, context.sampleRate, Number($("sensitivity").value));
  frame = draw(listener.update(targets, seconds), seconds);
}

function drawScreen() {
  update();
  if ($("grid").hidden) {
    bars.forEach((bar, i) => {
      bar.style.transform = `scaleY(${listener.levels[i]})`;
      bar.style.background = cssColour(levelColour(listener.levels[i]));
    });
  } else {
    squares.forEach((square, i) => {
      square.style.background = cssColour(frame[i]);
    });
  }
  requestAnimationFrame(drawScreen);
}

// Runs from a worker, so the pads keep moving while this tab is hidden.
function drawLaunchpad() {
  if (!grid) return;
  update();
  grid.show(frame);
}

async function startAudio() {
  if (!context) {
    context = new AudioContext();
    analyser = new AnalyserNode(context, { fftSize: 4096, smoothingTimeConstant: 0 });
    spectrum = new Float32Array(analyser.frequencyBinCount);
  }
  await context.resume();
}

function stop(status = "Stopped.") {
  $("player").pause();
  $("player").hidden = true;
  $("player").removeAttribute("src");
  if (fileUrl) URL.revokeObjectURL(fileUrl);
  streamNode?.disconnect();
  stream?.getTracks().forEach((track) => track.stop());
  fileUrl = stream = streamNode = null;
  $("stop").disabled = true;
  $("status").textContent = status;
}

async function playFile(file) {
  stop("Loading…");
  try {
    await startAudio();
    if (!playerNode) {
      playerNode = context.createMediaElementSource($("player"));
      playerNode.connect(analyser);
      playerNode.connect(context.destination);
    }
    fileUrl = URL.createObjectURL(file);
    $("player").src = fileUrl;
    $("player").hidden = false;
    $("stop").disabled = false;
    await $("player").play();
    $("status").textContent = `Playing ${file.name}.`;
  } catch (error) {
    stop(`Could not play ${file.name}. ${error.message}`);
  }
}

// Streams only go to the analyser, not the speakers, to avoid feedback.
async function listen(name, getStream) {
  try {
    const found = await getStream();
    if (!found.getAudioTracks().length) {
      found.getTracks().forEach((track) => track.stop());
      throw new Error("No audio was shared. Turn on audio sharing in Chrome's dialog.");
    }
    stop();
    stream = found;
    await startAudio();
    streamNode = context.createMediaStreamSource(new MediaStream(found.getAudioTracks()));
    streamNode.connect(analyser);
    for (const track of found.getTracks()) {
      track.addEventListener("ended", () => {
        if (stream === found) stop(`${name} stopped.`);
      });
    }
    $("stop").disabled = false;
    $("status").textContent = `Listening to ${name.toLowerCase()}.`;
  } catch (error) {
    $("status").textContent = `Could not listen to ${name.toLowerCase()}. ${error.message}`;
  }
}

function showConnected(connected, status) {
  $("connect").disabled = connected;
  $("reset").disabled = !connected;
  $("launchpadStatus").textContent = status;
}

function disconnected(status) {
  grid = null;
  showConnected(false, status);
}

async function connect() {
  $("connect").disabled = true;
  $("launchpadStatus").textContent = "Connecting…";
  try {
    const output = await findLaunchpad();
    output.onstatechange = ({ port }) => {
      if (grid && port.state === "disconnected") disconnected("Launchpad unplugged.");
    };
    output.send(PROGRAMMER_MODE);
    grid = new PadGrid(output);
    showConnected(true, `Connected to ${output.name}.`);
  } catch (error) {
    disconnected(`Could not connect. ${error.message}`);
  }
}

// Programmer mode disables the Launchpad's own Setup menu, so always hand it
// back in Live mode, including when the page closes.
function reset() {
  if (!grid) return;
  grid.output.send(LIVE_MODE);
  disconnected("Launchpad is back in Live mode.");
}

// Chrome's voice call processing would distort music.
const RAW_AUDIO = { echoCancellation: false, noiseSuppression: false, autoGainControl: false };

$("visualization").addEventListener("change", chooseVisualization);
$("openFile").addEventListener("click", () => $("file").click());
$("file").addEventListener("change", () => {
  const [file] = $("file").files;
  if (file) playFile(file);
  $("file").value = ""; // So the same file can be chosen again.
});
$("computer").addEventListener("click", () => listen("Computer audio", () =>
  // Chrome only shares audio along with a screen or tab. The picture isn't used.
  navigator.mediaDevices.getDisplayMedia({ video: true, audio: RAW_AUDIO, systemAudio: "include" })));
$("input").addEventListener("click", () => listen("Microphone or input", () =>
  navigator.mediaDevices.getUserMedia({ audio: RAW_AUDIO })));
$("stop").addEventListener("click", () => stop());

$("connect").addEventListener("click", connect);
$("reset").addEventListener("click", reset);
window.addEventListener("pagehide", reset);

chooseVisualization(); // Browsers can restore the earlier choice on reload.
requestAnimationFrame(drawScreen);
new Worker("../patterns/ticker.js").addEventListener("message", drawLaunchpad);
