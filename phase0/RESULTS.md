# Phase 0: the on/off switch

| Route | Taps each time | App jumps | Can it show the wrong state? | Status |
| --- | --- | --- | --- | --- |
| iPhone: click the side button 3 times | 3 clicks, works anywhere | None | No. There is no switch to be wrong, the screen itself is the answer | Steps from Apple's guide. **Needs your iPhone** |
| iPhone: web page runs a shortcut | 1 tap | To Shortcuts and back | Yes, if you also use the three clicks. A web page cannot read the tint, so it must say "Turn on" and "Turn off" | Page built but not yet opened. The same link format is tested in the main app. **Needs your iPhone** |
| iPhone: Control Center button | 1 swipe, 1 tap | None expected | Same as above | **Needs your iPhone** |
| Android: switch in the app | 1 tap | None | No. It reads the real layer | See the Android section of PROGRESS.md |
| Android: Quick Settings tile | 1 swipe, 1 tap | None | No. It reads the real layer | See the Android section of PROGRESS.md |

## Recommended defaults
- **iPhone: three clicks of the side button.** It works in every app, needs no internet, page or shortcut, and cannot disagree with itself.
- **Android: the switch in the app, with the Quick Settings tile** for everywhere else.

## What iOS 27 lets a shortcut change

| Setting | Shortcuts action | How sure |
| --- | --- | --- |
| Color Filters | Set Color Filters | Named in published setup guides, not on an Apple page |
| Reduce White Point | Set White Point | Listed in a public directory of Shortcuts actions |
| Brightness | Set Brightness | Not confirmed on a current page |
| Night Shift | Set Night Shift | Not confirmed on a current page |
| Tint color or strength | None found | Set once by hand in Settings |
| Reading whether the tint is on | None found | This is why the page uses two buttons, not a toggle |

**Change from the brief:** it suggested setting Color Filters and Night Shift together. Apple says "Night Shift automatically removes inverted colors and color filter effects". So use Night Shift for warm evenings **or** the red Color Filter at night, never both at once.
https://support.apple.com/guide/iphone/change-display-colors-easier-on-screen-iph3e2e1fb0/ios
