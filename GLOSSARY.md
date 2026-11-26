# Work-o-mat

A personal, offline app for iOS devices (iPhone and iPad) made of a small set of full-screen Tools. It starts with a minimalist Timer.

## App

**Tool**:
One full-screen thing work-o-mat does. You are always in exactly one Tool.
_Avoid_: mode, screen, app, page

**Controls**:
The layer that a Tap shows or hides on top of the current Tool. It's hidden by default.
_Avoid_: menu, toolbar, overlay

**Tool Picker**:
The part of the Controls that switches between Tools. It's absent while only one Tool exists.
_Avoid_: nav, menu, switcher

**Tap**:
A touch that barely moves (under about 10 px) before it lifts. Anything that moves further is a Drag.

**Drag**:
A touch that moves vertically far enough not to be a Tap.
_Avoid_: swipe, scroll

## Timer

**Timer**:
The Tool that counts down a number of minutes you set by Dragging. It's a single countdown, with no work/break cycles and no rounds.
_Avoid_: pomodoro

**Minutes Left**:
The whole number the Timer shows, which is the time remaining rounded up to the next minute. Seconds appear only as the Time Left.
_Avoid_: time, duration, counter

**Time Left**:
The time remaining as minutes and seconds (`MM:SS`, seconds rounded up), shown small at the top of the screen, beside the Minutes Left, while the Controls are showing during a Countdown or while Paused. While a Drag sets the time with the Controls showing, it shows the number being set as `MM:00`.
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
The state when a Countdown has reached zero. The 0 pulses slowly until a Tap clears it.
_Avoid_: done, expired, alarm

**Ink**:
What you've written with your finger on the Timer's background, underneath the Minutes Left. It stays until you clear it.
_Avoid_: drawing, sketch, notes, doodle, marker

**Pen**:
The state in which a moving touch lays down Ink in the chosen color instead of setting the Minutes Left.
_Avoid_: draw mode, marker, brush

**Stroke**:
The Ink laid down by one touch while the Pen is on, from when the finger goes down to when it lifts. Undo removes Strokes one at a time.
_Avoid_: line, mark, path

**Clear**:
Taking all the Ink off the Timer at once. It sets the Ink aside, so an Undo straight after brings it all back, until the next Stroke is finished. A Tap that ends Finished only stops the pulsing 0 and is not a Clear.
_Avoid_: erase, wipe, reset, delete
