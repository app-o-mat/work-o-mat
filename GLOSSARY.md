# Work-o-Mat

A personal, offline app for iOS devices (iPhone and iPad) made of a small set of full-screen Tools. It starts with a minimalist Timer.

## App

**Launch Screen**:
What iOS shows from the moment you open the app until the Timer appears: the hourglass picture from the app's icon, centered on the dark background. iOS shows it and takes it away; the app itself never draws it.
_Avoid_: splash, splash screen, loading screen

**Tool**:
One full-screen thing Work-o-Mat does. You are always in exactly one Tool.
_Avoid_: mode, screen, app, page

**Controls**:
The layer that the Controls Button, or a Tap, shows or hides on top of the current Tool. It's hidden by default.
_Avoid_: menu, toolbar, overlay

**Controls Button**:
The one button that is always on screen: it shows the Controls, or hides them once they're showing. It sits at the bottom center while the Controls are hidden, and first among their buttons while they're showing.
_Avoid_: wrench, tools icon, menu button, toggle

**Footer**:
The tiny, dim line in the bottom-right corner. It always shows the version running, and while the Controls are showing it also shows whether Auto-Lock is Paused, before the version and a dot.
_Avoid_: status bar, version label, corner

**Tool Picker**:
The part of the Controls that switches between Tools. It's absent while only one Tool exists.
_Avoid_: nav, menu, switcher

**Auto-Lock**:
The iOS feature, set in Settings → Display & Brightness, that dims and locks the screen after it's been left alone for a while. The app can't read or change the setting, only pause it.
_Avoid_: wake lock, sleep, screen timeout, idle timer

**Auto-Lock Paused**:
The app holding Auto-Lock off, which it asks iOS for while a Countdown runs. iOS can refuse, and before iOS 18.4 the app can't ask at all.
_Avoid_: wake lock, screen on, awake, keep-alive, no-sleep

**Try Again**:
The button in the Footer, after iOS refused Auto-Lock Paused, that asks iOS again from a tap. It shows only while the Controls are showing.
_Avoid_: retry, link, refresh

**Tap**:
A touch that barely moves (under about 10 px) before it lifts, while the Pen is off. Anything that moves further is a Drag. While the Pen is on there are no Taps: every touch is a Stroke.

**Drag**:
A touch, while the Pen is off, that moves far enough in any direction not to be a Tap. Only its vertical movement sets the Minutes Left.
_Avoid_: swipe, scroll

## Timer

**Timer**:
The Tool that counts down a number of minutes you set by Dragging. It's a single countdown, with no work/break cycles and no rounds.
_Avoid_: pomodoro

**Minutes Left**:
The whole number the Timer shows, which is the time remaining rounded up to the next minute. Seconds appear only as the Time Left.
_Avoid_: time, duration, counter

**Time Left**:
The time remaining as minutes and seconds (`MM:SS`, seconds rounded up), shown small at the top of the screen, beside the Minutes Left, while the Controls are showing during a Countdown or while Paused, unless the Pen is on. While a Drag sets the time with the Controls showing, it shows the number being set as `MM:00`.
_Avoid_: clock, seconds, timestamp

**Hint**:
The words "Swipe up to set timer", shown small at the top whenever the Minutes Left are 0 and the Pen is off, idle or Finished. It goes the moment a touch becomes a Drag. Its words say "Swipe" on purpose, as plain wording for people; everywhere else the gesture is a Drag.
_Avoid_: tip, prompt, help, placeholder

**Countdown**:
The Timer when it's running towards zero. Letting go of a Drag above zero starts or restarts it, and Dragging during it changes the Minutes Left.
_Avoid_: session, pomodoro, run

**Paused**:
The state when a Countdown is stopped partway through. The Minutes Left stay frozen until it's resumed.
_Avoid_: stopped, held

**Finished**:
The state when a Countdown has reached zero. The 0 pulses slowly until a Tap or a Drag clears it, which can only happen with the Pen off.
_Avoid_: done, expired, alarm

**Ink**:
What you've written with your finger or an Apple Pencil on the Timer's background, underneath the Minutes Left. It stays until you clear it.
_Avoid_: drawing, sketch, notes, doodle, marker

**Pen**:
The state in which every touch lays down Ink in the chosen color instead of setting the Minutes Left. It's only ever on while the Controls are showing: hiding them turns it off.
_Avoid_: draw mode, marker, brush

**Pen Label**:
The word "Inking", shown small at the top while the Pen is on, in place of the Time Left.
_Avoid_: banner, status, mode indicator

**Stroke**:
The Ink laid down by one touch while the Pen is on, from when the finger goes down to when it lifts. A touch that doesn't move leaves a Stroke that is a single dot. Undo removes Strokes one at a time.
_Avoid_: line, mark, path

**Clear**:
Taking all the Ink off the Timer at once. It sets the Ink aside, so an Undo straight after brings it all back, until the next Stroke is finished. A Tap that ends Finished only stops the pulsing 0 and is not a Clear.
_Avoid_: erase, wipe, reset, delete
