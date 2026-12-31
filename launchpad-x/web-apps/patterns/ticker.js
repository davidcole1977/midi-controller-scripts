// Runs as a worker because browsers slow down page timers in hidden tabs,
// which would freeze the Launchpad whenever another window is in front.
setInterval(() => postMessage(null), 1000 / 30);
