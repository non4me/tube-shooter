Fix Hollow Loom (`prototypes/hollow-loom/`) after the independent review `design/review-2.md`, and add the owner's device rule.

A. All five findings of review-2.md. For each: reproduce it first, fix its cause, see it gone. Then look for the same kind of fault
   elsewhere (code swallowed by a comment; text that overlaps at small sizes; a plate that hides play) and fix those too.

B. The owner's words: «желательно что бы был детктор и управление переключалось на удобный режим в зависимости от того на каком
   устройстве игра запущена мобильном или компьюетере» and «если есть мышь использовать ее в приоритете».
   - At the start the game picks a mode: a device with any fine pointer (`any-pointer: fine`) starts in MOUSE mode, even with a touch
     screen; otherwise TOUCH mode. In mouse mode, keys are equally live and touch still works, but the layout stays as it is.
     A device that reports wrongly is corrected by use: the first real mouse movement or key switches to mouse mode; the first touch on a
     device that has shown no mouse switches to touch mode.
   - TOUCH mode is a layout of its own, not a smaller desktop: the title shows only the touch instructions, large; the HUD leaves room for
     notches (`env(safe-area-inset-*)`, `viewport-fit=cover`); buttons at least 48 px within easy reach; the tube is as large as the
     screen allows in portrait and in landscape; no scroll, zoom, text selection, callout or pull-to-refresh can happen while playing;
     turning the phone pauses nothing and re-lays everything out; enemies at the far end stay recognisable on a 390-wide screen.
   - Think through the one-thumb scheme of section 3 as a player: does the thumb hide the play, is a tap to pin the net confusable with a
     short drag, can one fire without moving? Keep it where it is right, change it where it is not, and write the change into
     `design/numbers.md` section 3 with the reason.
   - MOUSE mode's title shows mouse and keys only.
   Write the mode rules into numbers.md too.

Check with real input events at pixel ratios 1, 2 and 3: 1280x720, 1920x1080, 390x844, 844x390, 320x568, 820x1180 (tablet), and an
emulated laptop with a touch screen AND a mouse. Look at a screenshot of title, play with a net out, a prompt, pause and game over in each
mode. Add `prototypes/hollow-loom/check.mjs`, one script without dependencies beyond Node that starts `studio/chrome.sh` over the DevTools
protocol and fails when: the page logs an error, the picture does not fill the canvas at ratio 2, the mode is wrong for each kind of
device, or a tap / click / key does not do its job. Break each of those once on purpose and see the script fail.
Commit. Report what you changed in the controls and why, and what you could not check.
