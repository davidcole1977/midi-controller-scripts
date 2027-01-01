# midi-controller-scripts

Scripts and small apps for MIDI controllers:

- **[Fluffy Mixer for the Novation Launchpad X](#launchpad-x-fluffy-mixer-for-ableton-live):**
  controls mute, solo and arm in Ableton Live.
- **[Fluffy Mixer for the SHIK N32B](#shik-n32b-fluffy-mixer-for-ableton-live):**
  controls sends, pan and level in Ableton Live.
- **[Patterns for the Launchpad X](#launchpad-x-patterns-prototype):** a browser
  prototype that plays animated patterns.
- **[Audio visualizer for the Launchpad X](#launchpad-x-audio-visualizer-prototype):** a
  browser prototype with seven visualizations that react to sound.

**Use this at your own risk.** It comes as is, with no guarantee that it works or is
safe for your equipment, projects or performances. The author accepts no liability
for any loss or damage, as far as the law allows. Save your work, and test everything
before relying on it live.

## Launchpad X: Fluffy Mixer for Ableton Live

Controls mute, solo and arm for the 8 highlighted tracks in Ableton Live, and
lights the pads to match. Changes made in Live show up on the Launchpad too.

It's a MIDI Remote Script that runs in the Launchpad's Custom mode 4, alongside
Live's built-in Launchpad X script, so clip launching still works as normal.

The built-in script must be running too. Without it, Fluffy Mixer only controls the
first 8 tracks, and the top row of pads stays dark.

| Row | Controls | Colour |
|---|---|---|
| Third from the bottom | Mute | Orange |
| Second from the bottom | Solo | Blue |
| Bottom | Arm | Red |
| Top | Choose a set of 8 tracks | Yellow for the current set, grey for the others |

Solo and arm pads show their full colour when on and a much lighter shade when
off. Mute pads work the other way round, like Live's own track buttons: orange
when the track is playing normally, and much lighter when it's muted. A dark pad
means there's no track there, or the track can't be armed, such as a group. Tracks
inside a folded group are skipped.

Solo and arm follow Live's exclusive settings. With those on, soloing or arming a
track turns it off for all the others. To allow several at once, turn off
the **Exclusive** options for arm and solo in Live's settings.

### Choosing the tracks

The columns are the 8 tracks inside the coloured outline in Live's Session View.
Pads in the top row of the 8x8 grid move the outline: the first pad selects tracks
1 to 8, the second selects 9 to 16, and so on up to 64. Dark pads have no tracks.

To move the outline one track at a time, press **Session**, use the left and right
arrow buttons above the grid, then press **Custom** to go back to Fluffy Mixer. If
the outline doesn't start on a set of 8, none of the top row pads are yellow. The
arrow buttons don't work while Fluffy Mixer is showing, because the Launchpad turns
them off in Custom modes.

### Switching modes

| To use | Press on the Launchpad |
|---|---|
| Fluffy Mixer | **Custom**, then the 4th button down on the right-hand side |
| Clip launching | **Session** (only works while Live is running) |
| Playing notes | **Note** |

The Launchpad remembers the last Custom mode you used, so after the first time
you only need to press **Custom**. Opening a Live Set switches the Launchpad back
to Session mode. Switching modes doesn't change anything in Live.

The four rows in the middle aren't used by Fluffy Mixer. Pressing them in Custom
mode 4 does nothing, and doesn't play armed instruments.

### Setup

Tested with Live 12.4.17 Standard on macOS and Launchpad X firmware 0289. Max for
Live isn't needed. It hasn't been tried on Windows, where the command in step 1 and
the log location below would be different.

1. Link the script into Live's User Library. This assumes the repo is in
   `~/git-repos` and the User Library is in its default location:

   ```bash
   mkdir -p ~/Music/Ableton/User\ Library/Remote\ Scripts && ln -s ~/git-repos/midi-controller-scripts/launchpad-x/remote-scripts/Launchpad_X_Fluffy_Mixer ~/Music/Ableton/User\ Library/Remote\ Scripts/
   ```

2. Plug in the Launchpad X, then start Live, or restart it if it's open.
3. In Live, go to **Settings → Link, Tempo & MIDI** and set two Control Surface
   rows:

   | Control Surface | Input | Output |
   |---|---|---|
   | Launchpad X | Launchpad X (LPX DAW Out) | Launchpad X (LPX DAW In) |
   | Launchpad_X_Fluffy_Mixer | Launchpad X (LPX MIDI Out) | Launchpad X (LPX MIDI In) |

4. On the Launchpad, press **Custom**, then the 4th button down on the right-hand
   side.

To check it, press the first orange pad: the first highlighted track should mute in
Live and the pad should turn much lighter. Unmute the track in Live and the pad
should turn orange.

### Setting up again

- **After a Launchpad factory reset:** repeat step 4. The script uses the factory
  version of Custom mode 4, so there's nothing to restore.
- **If Custom mode 4 has been edited:** reload its factory template with
  [Novation Components](https://components.novationmusic.com).
- **After reinstalling Live:** repeat steps 2 and 3. Repeat step 1 as well if the
  User Library was deleted.
- **On a new Mac, or if this repo moves:** delete any old
  `Launchpad_X_Fluffy_Mixer` link from `Remote Scripts`, then repeat all the
  steps.

### Uninstalling

1. In Live, set the Fluffy Mixer Control Surface row to **None**.
2. Delete the link. This doesn't delete the script itself:

   ```bash
   rm ~/Music/Ableton/User\ Library/Remote\ Scripts/Launchpad_X_Fluffy_Mixer
   ```

### Changing the script

Edit the files in `launchpad-x/remote-scripts/Launchpad_X_Fluffy_Mixer/`, then
restart Live. Live loads whichever git branch is checked out.

The colours are near the top of `fluffy_mixer.py`: `ROWS` for mute, solo and arm, and
`SET_SELECTED_COLOUR` and `SET_AVAILABLE_COLOUR` for the top row. They're numbers from
the [Launchpad's colour palette](https://userguides.novationmusic.com/hc/en-gb/articles/24001475492498-Controlling-the-Launchpad-X-surface).
The pads can look quite different from the chart, so try colours on the Launchpad.
Exact RGB colours are possible, but they turn off the lights on the menu buttons
above the grid.

### Troubleshooting

- **It isn't in the Control Surface menu:** check the link from step 1 and
  restart Live.
- **The pads stay dark:** check the ports in step 3, and that Custom mode 4 is
  selected. Also check that external LED feedback is on, as it is by default: hold
  **Session** to open the Launchpad's settings, and look on the LED page.
- **Only the top row stays dark:** check that the built-in Launchpad X script is set up
  as in step 3.
- **Anything else:** look for `FluffyMixer` or `RemoteScriptError` in
  `~/Library/Preferences/Ableton/Live <version>/Log.txt`.

### Known limitations

The pads can flicker briefly when you arm, unarm or select a track. Live's
built-in Launchpad X script changes the Launchpad's Note mode layout when you move
between a drum rack and another instrument, and the Launchpad blanks the pads when
that happens. Fluffy Mixer can't prevent this, so it relights them as quickly as
it can.

Ableton doesn't officially document the Remote Script API, and Fluffy Mixer uses
internal parts of the built-in script to find and move the highlighted tracks. A Live
update could break either.

## SHIK N32B: Fluffy Mixer for Ableton Live

Controls two sends, pan and level for the 8 highlighted tracks in Ableton Live. Each
column of knobs is a track, laid out like Live's mixer:

| Row | Controls |
|---|---|
| Top | Send A |
| Second | Send B |
| Third | Pan |
| Bottom | Level, up to 0 dB |

The tracks are the same 8 that [Fluffy Mixer on the
Launchpad](#choosing-the-tracks) controls, so choosing a set of tracks there moves the
knobs too. Without Live's built-in Launchpad X script, the knobs control the first 8
tracks. Knobs with no track or send to control do nothing.

You can still set a level above 0 dB in Live. To take it over from the N32B, turn its
knob all the way up, which brings the level down to 0 dB.

### Setup

Tested with Live 12.4.17 Standard on macOS and N32B firmware 4.5.4.

1. Link the script into Live's User Library. This assumes the repo is in
   `~/git-repos` and the User Library is in its default location:

   ```bash
   mkdir -p ~/Music/Ableton/User\ Library/Remote\ Scripts && ln -s ~/git-repos/midi-controller-scripts/n32b/remote-scripts/N32B_Fluffy_Mixer ~/Music/Ableton/User\ Library/Remote\ Scripts/
   ```

2. Plug in the N32B, then start Live, or restart it if it's open.
3. In Live, go to **Settings → Link, Tempo & MIDI** and set a Control Surface row:

   | Control Surface | Input | Output |
   |---|---|---|
   | N32B_Fluffy_Mixer | SHIK N32B V3 | None |

4. Set **Takeover Mode** to **Pick-Up**. The knobs can't move themselves to match
   Live, so with this setting a knob does nothing until it reaches the current value.
   With **None**, the value jumps as soon as you touch the knob. The level knobs
   always work like **Pick-Up**, whatever this is set to.
5. Under **Input Ports** and **Output Ports**, turn off **Track**, **Sync** and
   **Remote** for the N32B. The script doesn't need them.

To check it, turn the bottom left knob through its full range: the first highlighted
track's level should move.

### Troubleshooting

- **The knobs do nothing:** with **Pick-Up**, turn the knob through its full range
  first. Then check that the N32B is on channel 1: hold its upper button for 2
  seconds, then use the two buttons to choose the channel.
- **The wrong things move:** the script needs the N32B's factory settings, where
  knobs 1 to 32 send CC 0 to 31. Check them in [SHIK's
  editor](https://editor.shik.tech), and look for old MIDI mappings in the Live Set.
- **Pan does nothing on one track:** the script doesn't support Live's Split Stereo
  pan mode.
- **Anything else:** look for `N32B` or `RemoteScriptError` in
  `~/Library/Preferences/Ableton/Live <version>/Log.txt`.

To uninstall it, set its Control Surface row to **None** and delete the
`N32B_Fluffy_Mixer` link from `Remote Scripts`.

## Launchpad X: patterns (prototype)

Animated patterns across the 8x8 grid, with speed and colour controls and an
on-screen preview.

1. Close your DAW and plug in the Launchpad X.
2. From the repo root, run `python3 -m http.server 8000 --bind 127.0.0.1`.
3. In Chrome, open <http://localhost:8000/launchpad-x/web-apps/patterns/>.
4. Click **Connect** and allow MIDI access, then choose a pattern.
5. Click **Reset Launchpad** when finished to return it to Live mode.

Choose **Scrolling text** to type a phrase and scroll it across the grid.

Patterns live in `launchpad-x/web-apps/patterns/patterns.js`; add an entry there to
make a new one.

## Launchpad X: audio visualizer (prototype)

Seven visualizations that react to sound, on-screen and on the Launchpad's 8x8 grid if you
connect it. Low frequencies are bass, and high frequencies are treble.

| Visualization | What it shows |
|---|---|
| Bars | Eight frequency bands, bass on the left. Each turns from blue to red as it gets louder |
| Ripples | Each beat sends out a ring: bass from the bottom, treble from the top |
| Waterfall | The same bands as Bars, with the last second or so of sound moving upwards |
| Fire | Bass feeds the flames, and treble hits throw off sparks |
| Breathing glow | A soft blob that swells with the volume, red for bass to pale blue for treble |
| Starfield | Random stars, coloured by pitch. Louder sounds light more of them |
| Game of Life | Each beat drops new cells into Conway's Game of Life |

1. From the repo root, run `python3 -m http.server 8000 --bind 127.0.0.1`.
2. In Chrome, open <http://localhost:8000/launchpad-x/web-apps/visualizer/>.
3. Choose what to listen to:
   - **Audio file** plays a file from your computer.
   - **Computer audio** listens to a browser tab or the whole computer. Chrome asks you
     to share a tab or screen: turn on audio sharing there. The picture isn't used.
   - **Microphone or input** listens to Chrome's chosen audio input.
4. Choose a **Visualization**. You can switch while the sound is playing.
5. Adjust **Sensitivity** if it reacts too little, or is always at full strength.
6. To use the Launchpad, close your DAW, plug the Launchpad in, click **Connect** and
   allow MIDI access. Click **Reset Launchpad** when finished to return it to Live mode.

It uses the Launchpad's Programmer mode, so it doesn't need or change any Custom modes.
Using it while Live is open hasn't been tested.

The sound is only analysed in the browser. It isn't recorded or sent anywhere.

To change things, look in `launchpad-x/web-apps/visualizer/`:

- `visualizations.js` has the visualizations. Add an entry there to make a new one.
- `bands.js` sets the frequency range, and how quickly levels rise and fall.
- `listener.js` sets how big a jump in the sound counts as a beat.

## Licence

Copyright 2026 David Cole. You're free to use, change and share everything here for
any non-commercial purpose. You can also use it to make music, including when you're
paid for it. You can't sell it, or use the code in commercial software.

The full terms are in [LICENSE.md](LICENSE.md): the PolyForm Noncommercial License
1.0.0, plus an additional permission for making music.
