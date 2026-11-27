# Work-o-Mat

A calm, offline timer for the iPad and iPhone, installed on the home screen. The screen shows one huge number, the minutes left, on a dark slate background. You set it with one Drag, and you can write notes on it with your finger.

It has one Tool so far, the Timer. The words used below (Tap, Drag, Countdown, Pen, Ink…) are defined in [`GLOSSARY.md`](GLOSSARY.md).

## Version

**Version 38.** An installed copy shows the version it's running as `v38` in its Footer, in the bottom-right corner, so you can tell whether it has updated.

## Install

It's running in [GitHub Pages](https://app-o-mat.github.io/work-o-mat/). You could go there and add to Home Screen.

The entire app is client-side and sends no data to the server, but if you want to self host:

1. Put this folder, as it is, on any static HTTPS host. It can sit at the root or in a subpath, and there's no build step.
2. Open the address in Safari on the iPad or iPhone.
3. Tap **Share**, then **Add to Home Screen**.

Open Work-o-Mat from the home screen. From then on it works with no network at all. Only the home-screen app is supported, not a normal Safari tab.

## The Timer

### Setting and starting

- **Drag up** anywhere to raise the Minutes Left, and **Drag down** to lower them. About 40% of the screen's shorter side is 25 minutes, on any device. The number stays between 0 and 99.
- **Let go above 0** to start the Countdown straight away. There's no start button.
- **Drag during a Countdown** to change it. Counting carries on from the new number when you let go.
- **Drag down to 0 and let go** to cancel a Countdown.

The number shows whole minutes, rounded up, so 25 shows 25 straight away and 0 arrives exactly when time is up. There are no sounds and no vibrations.

At 0, the words "Swipe up to set timer" show at the top as a reminder. They go as soon as a Drag starts. While the Pen is on, "Inking" shows there instead.

### The Controls

- **The Controls Button**, a small, dim button with a wrench icon, is always on screen. While the Controls are hidden it sits alone at the bottom center: tap it to show the Controls, a strip of dim buttons along the bottom. Once they're showing, it's the left-most of their buttons, and tapping it hides them again. It never changes the time, and never stops Finished.
- With the Pen off, a **Tap** anywhere (a touch that barely moves) also shows or hides the Controls. A Drag never shows or hides them, and with the Pen on no touch does.
- While the Controls are showing during a Countdown, the exact time left shows small at the top as `MM:SS`, unless the Pen is on.
- **Pause** freezes the Countdown and dims the digits. **Resume** carries on from where it stopped. Dragging while Paused and letting go above 0 starts a fresh Countdown instead.

### Finished

When the Countdown reaches 0, the 0 pulses slowly. The Controls stay as they were, showing or hidden, and you can still show or hide them with the Controls Button. The exact time left doesn't show while Finished.

- **Tap** to stop the pulsing and go back to a quiet 0. The Controls stay as they are. With the Pen on a touch writes instead, see below.
- Or **Drag** to set a new number and start the next Countdown straight away.

### Sleep, closing and updates

- The app pauses Auto-Lock while a Countdown runs, so the screen stays on, and leaves it as set at other times. This needs iOS or iPadOS 18.4 or later. On older versions the screen locks as usual.
- While the Controls are showing, the Footer says what Auto-Lock is doing, before the version (for example `Auto-Lock paused · v38`):
  - `Auto-Lock as set`: no Countdown is running, so the app leaves Auto-Lock to your Settings.
  - `Auto-Lock paused`: a Countdown is running and the screen will stay on.
  - `Can't pause Auto-Lock · Try again`: iOS refused, so the screen may lock during this Countdown. Tap **Try again** to ask iOS once more. Any other touch during a Countdown asks again too, so this rarely stays for long.
  - `Can't pause Auto-Lock before iOS 18.4`: this device needs an update for the screen to stay on.
- A Countdown stays correct while the device sleeps or the app is in the background. If you close the app, it reopens exactly as you left it: running, Paused, or Finished if the time ran out meanwhile.
- New versions download in the background while you're online and take over the next time you open the app or bring it to the front. Your Countdown and Ink are kept. The version running shows tiny in the Footer, in the bottom-right corner (`dev` when served from `localhost`).

## Writing on the Timer

You can jot down what you're working on, straight onto the Timer's background, underneath the number.

- **Turn the Pen on:** show the Controls, then tap one of the three color dots (light, red or gray). The dot gets a ring, the number shrinks to the middle of the screen to make room, and "Inking" shows at the top, in place of the exact time left, for as long as the Pen is on.
- **Write:** with the Pen on, every touch lays down Ink, like a marker, however short: a touch that moves leaves exactly the line it traced, and a touch that doesn't move leaves a round dot, for the dot of an "i" or a period. A touch never changes the time or shows or hides the Controls while the Pen is on. A finger and an Apple Pencil work the same way.
- **Change color:** tap another dot.
- **Turn the Pen off:** tap the ringed dot, or hide the Controls. "Inking" goes, and Drags set the time again.
- **Undo** removes the latest Stroke, one at a time, dots included. It works with the Pen on or off. There's no Redo.
- **Clear** removes all the Ink at once, with no confirmation. If that was a mistake, Undo straight away brings it all back. Once you write a new Stroke, the cleared Ink is gone for good.

The Pen is only ever on while the Controls are showing. Hiding them with the Controls Button turns the Pen off and leaves the Ink as it is, so the next Drag with the Controls hidden always sets the time. Showing the Controls again leaves the Pen off until you tap a dot.

The Pen and the Countdown don't affect each other. Reaching Finished leaves the Pen on and the Controls as they were, and writing while Finished leaves the 0 pulsing. With the Pen on, starting the next Countdown takes two steps:

1. Turn the Pen off, with the ringed dot or the Controls Button.
2. Tap to stop the pulsing, or Drag to set the time and start the next Countdown.

Ink stays until you clear it. It survives Countdowns starting and ending, a refresh, closing the app and updates. The Pen itself always starts off when the app reopens.

Ink keeps its size and stays centered when you rotate the device, and anything that falls off the edge comes back when you rotate back. To stop the screen from rotating while you write, use **Rotation Lock** in Control Center. A web app can't lock rotation itself.

## Developing

- **No dependencies and no build step.** Everything is plain HTML, CSS and JavaScript modules, and the folder is deployed as it is. See [`docs/adr/0001-no-dependencies.md`](docs/adr/0001-no-dependencies.md).
- **Tests:** run `node --test`. They cover the Timer's state machine (`tools/timer.js`), which holds all of its behavior. The shell, drawing and service worker are checked by hand on a device.
- **Running it locally:** serve the folder from `localhost` with any static server, for example `python3 -m http.server`. On `localhost` there's no offline cache, so a reload always shows the latest files.
- **Deploying:** bump `VERSION` in `sw.js` whenever a served file changes, and add any new file to its list. Otherwise installed copies keep the old code. See [`docs/adr/0002-offline-cache-with-manual-version.md`](docs/adr/0002-offline-cache-with-manual-version.md). Change the number in the Version section of this README to match, see [`docs/adr/0003-version-in-readme.md`](docs/adr/0003-version-in-readme.md).
- **Icons:** `node scripts/make-icons.js` regenerates the home-screen icons in `icons/`.
- **Working on it with an agent:** see [`AGENTS.md`](AGENTS.md).
