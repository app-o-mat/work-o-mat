# Work-o-mat

A calm, offline timer for the iPad and iPhone, installed on the home screen. The screen shows one huge number, the minutes left, on a dark slate background. You set it with one Drag, and you can write notes on it with your finger.

It has one Tool so far, the Timer. The words used below (Tap, Drag, Countdown, Pen, Ink…) are defined in [`GLOSSARY.md`](GLOSSARY.md).

## Install

1. Put this folder, as it is, on any static HTTPS host. It can sit at the root or in a subpath, and there's no build step.
2. Open the address in Safari on the iPad or iPhone.
3. Tap **Share**, then **Add to Home Screen**.

Open Work-o-mat from the home screen. From then on it works with no network at all. Only the home-screen app is supported, not a normal Safari tab.

## The Timer

### Setting and starting

- **Drag up** anywhere to raise the Minutes Left, and **Drag down** to lower them. About 40% of the screen's shorter side is 25 minutes, on any device. The number stays between 0 and 99.
- **Let go above 0** to start the Countdown straight away. There's no start button.
- **Drag during a Countdown** to change it. Counting carries on from the new number when you let go.
- **Drag down to 0 and let go** to cancel a Countdown.

The number shows whole minutes, rounded up, so 25 shows 25 straight away and 0 arrives exactly when time is up. There are no sounds and no vibrations.

At 0, the words "Swipe up to set timer" show at the top as a reminder. They go as soon as a Drag starts.

### The Controls

- **Tap** anywhere (a touch that barely moves) to show the Controls, a strip of dim buttons along the bottom. Tap again to hide them. A Drag never shows or hides them.
- While the Controls are showing during a Countdown, the exact time left shows small at the top as `MM:SS`.
- **Pause** freezes the Countdown and dims the digits. **Resume** carries on from where it stopped. Dragging while Paused and letting go above 0 starts a fresh Countdown instead.

### Finished

When the Countdown reaches 0, the Controls hide and the 0 pulses slowly.

- **Tap** to stop the pulsing and go back to a quiet 0.
- Or **Drag** to set a new number and start the next Countdown straight away. With the Pen on, see below.

### Sleep, closing and updates

- The screen stays awake while a Countdown runs, and is allowed to sleep at other times. This needs iOS or iPadOS 18.4 or later. On older versions the screen sleeps as usual.
- A Countdown stays correct while the device sleeps or the app is in the background. If you close the app, it reopens exactly as you left it: running, Paused, or Finished if the time ran out meanwhile.
- New versions download in the background while you're online and take over the next time you open the app or bring it to the front. Your Countdown and Ink are kept.

## Writing on the Timer

You can jot down what you're working on, straight onto the Timer's background, underneath the number.

- **Turn the Pen on:** Tap to show the Controls, then tap one of the three color dots (light, red or gray). The dot gets a ring, and the number shrinks to the middle of the screen to make room.
- **Write:** with the Pen on, every touch that moves lays down Ink, like a marker. It never changes the time. A finger and an Apple Pencil work the same way.
- **Change color:** tap another dot.
- **Turn the Pen off:** tap the ringed dot. Drags set the time again.
- **Undo** removes the latest Stroke, one at a time. It works with the Pen on or off. There's no Redo.
- **Clear** removes all the Ink at once, with no confirmation. If that was a mistake, Undo straight away brings it all back. Once you write a new Stroke, the cleared Ink is gone for good.

While the Pen is on, a Tap still shows or hides the Controls and never leaves a dot. So you can hide the Controls, write on a clean screen, and Tap to get them back.

The Pen and the Countdown don't affect each other. Reaching Finished leaves the Pen on, and writing while Finished leaves the 0 pulsing. With the Pen on, starting the next Countdown takes four steps:

1. Tap to stop the pulsing.
2. Tap to show the Controls.
3. Tap the ringed dot to turn the Pen off.
4. Drag to set the time.

Ink stays until you clear it. It survives Countdowns starting and ending, a refresh, closing the app and updates. The Pen itself always starts off when the app reopens.

Ink keeps its size and stays centered when you rotate the device, and anything that falls off the edge comes back when you rotate back. To stop the screen from rotating while you write, use **Rotation Lock** in Control Center. A web app can't lock rotation itself.

## Developing

- **No dependencies and no build step.** Everything is plain HTML, CSS and JavaScript modules, and the folder is deployed as it is. See [`docs/adr/0001-no-dependencies.md`](docs/adr/0001-no-dependencies.md).
- **Tests:** run `node --test`. They cover the Timer's state machine (`tools/timer.js`), which holds all of its behavior. The shell, drawing and service worker are checked by hand on a device.
- **Running it locally:** serve the folder from `localhost` with any static server, for example `python3 -m http.server`. On `localhost` there's no offline cache, so a reload always shows the latest files.
- **Deploying:** bump `VERSION` in `sw.js` whenever a served file changes, and add any new file to its list. Otherwise installed copies keep the old code. See [`docs/adr/0002-offline-cache-with-manual-version.md`](docs/adr/0002-offline-cache-with-manual-version.md).
- **Icons:** `node scripts/make-icons.js` regenerates the home-screen icons in `icons/`.
- **Working on it with an agent:** see [`AGENTS.md`](AGENTS.md).

## Still to check on a device

These checks were never done on a real iPad and iPhone. Check each one in portrait and landscape where it applies, then delete this section.

**Installing and the shell**
- [ ] Added to the home screen, it opens full-screen in airplane mode and shows 0.
- [ ] Served from `localhost`, a change shows up after one reload with no `VERSION` bump. A deployed copy still opens in airplane mode.
- [ ] Start a Countdown and lock the device for a few minutes: the number is right when you come back. Close the app from the app switcher and reopen it: it's the same.
- [ ] On iOS 18.4 or later, the screen stays on through a Countdown longer than the auto-lock time.

**The Timer**
- [ ] A comfortable Drag reaches about 25, and the number counts down.
- [ ] A 1-minute Countdown ends in a pulsing 0 that a Tap clears.
- [ ] The Time Left (`99:00` too) sits centered at the top, clear of the notch and status bar, and fits at both sizes. The seconds tick smoothly, and Paused dims it.
- [ ] The big number keeps its size when the Controls show, and a Drag that starts on the Time Left still works.
- [ ] The "Swipe up to set timer" hint sits where the Time Left goes, fits on one line on the iPhone in portrait, and goes as soon as a Drag starts.

**Ink**
- [ ] Writing is smooth with a finger and an Apple Pencil. Ink sits under the number and reaches under the status bar. Rotating keeps its size and centering.
- [ ] All three colors read well and look soft against the slate.
- [ ] The Undo and Clear icons are clear, easy to tell apart, and easy to hit.
- [ ] The Finished pulse affects only the 0, and Ink stays steady.
- [ ] The small number fits the middle of the screen, stays centered and readable, dims when Paused and pulses when Finished.
- [ ] Ink survives a refresh, closing the app and an update taking over.
- [ ] Tapping the ringed dot turns the Pen off.
- [ ] The Controls fit the iPhone in portrait with all 6 buttons, the buttons are easy to hit without hitting a neighbor, and the top line lines up with the strip.
