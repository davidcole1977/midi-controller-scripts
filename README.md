# midi-controller-scripts

Scripts and small apps for MIDI controllers.

## Launchpad X: patterns

Animated patterns across the 8x8 grid, with speed and colour controls and an
on-screen preview.

1. Close your DAW and plug in the Launchpad X.
2. From the repo root, run `python3 -m http.server 8000 --bind 127.0.0.1`.
3. In Chrome, open <http://localhost:8000/launchpad-x/web-apps/patterns/>.
4. Click **Connect** and allow MIDI access, then choose a pattern.
5. Click **Reset Launchpad** when finished to return it to Live mode.

Choose **Scrolling text** to type a phrase and scroll it across the grid.

Patterns live in `launchpad-x/web-apps/patterns/patterns.js`; add an entry there to make
a new one.
