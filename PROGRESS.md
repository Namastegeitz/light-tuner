# Progress

Updated December 11, 2026. The brief is `docs/BRIEF.md`. Store release steps are in `docs/store/README.md`.

## Where each part stands

| Part | State | Tested how |
| --- | --- | --- |
| Phase 0: switch tests | Done on this PC. Timings need your phones | Route table in `phase0/RESULTS.md` |
| Phase 1: shared engine (`packages/core`) | Done | 76 tests, sun times within 1 minute of the brief's table |
| Phase 2: web app (`apps/phone`) | Done | 63 browser tests in Microsoft Edge: five phases at three widths, contrast every half hour, buttons, first run, settings, offline, wording, plus the Android and iPhone bridges |
| Phase 3: Android app (`apps/android`) | Done, ready for your phone | 67 tests on simulated Android 9, 13 and 15; lint clean; release bundle 215 KB |
| Phase 4: iPhone app (`apps/ios`) | Written, not yet compiled | Engine, bridge, project file and wording checked here. First compile happens on GitHub's Mac |
| Store release (both) | Ready except for your accounts and decisions | `docs/store/` has the text, pictures, answers and steps |
| Phase 5: Windows tray app | Not started | Waits for your approval of the phone apps, and for Electron and koffi |
| Phase 6: smart bulbs (`packages/lights`) | Rules and simulator done. Brand adapter waits for your bulb brand | 21 simulator tests, one or more for every rule in the brief |
| Phase 7: extras | Not started | Each item needs your yes |

## Android app

- Same main screen as the web app, built into the app; it loads nothing from the internet and has no internet permission.
- A see-through layer over every app follows the day curve. It keeps text at 7 to 1 by the brief's formula. "Warmer, but text is harder to read" allows 3 to 1. "Let my phone's Night Light do the color" turns the layer into plain dimming.
- Every switch reads the real layer: the circle, the Quick Settings tile, the home screen widget and the notification (Off, Pause 1 minute).
- Comes back after a restart only if it was on. Turns itself off, and says so, if the permission is taken away.
- Wind-down reminder by alarm (no exact-alarm permission), eye-break reminder every 20 minutes of tinted screen time, both off by default.
- Reading light: the flashlight at its lowest level, only on phones that can dim it (Android 13 and up).
- The layer rests between changes: about one redraw a minute instead of 60 a second. A test plays five simulated hours to prove it.

**Install on your phone:** copy `release\LightTuner-test.apk` to the phone and open it. Android asks you to allow installs from that app once.

## iPhone app

- Same main screen inside the app, with its own tint (an app cannot tint the whole iPhone).
- Native extras: Home Screen and Lock Screen widgets with a countdown to wind-down, a Night light button for Control Center, two Siri phrases, a Shortcuts action "Is it evening in Light Tuner?", wind-down notifications for the next 30 days, and the flashlight reading light.
- Widgets, reminders and Siri use the same engine file as the web app, run by Apple's JavaScriptCore, so there is no third copy of the engine.

## Smart bulbs

- One adapter interface (discover, pair, connect, listLights, setWhite, setColour, off, getState). Only the simulator exists so far.
- The simulator refuses anything a real bulb could not do, so a test fails if Light Tuner asks for it.
- Every rule in the brief has a test: clamping to each bulb's range, red skipped on white-only bulbs, the hand wins, never switching a light on, the 20% floor in safe rooms, slow retries when offline, a stuck hub never holding anything up, and pairing keys kept only in the credential store.
- Choices the brief left open:
  - "Gently" moves half as far from daytime white and never switches a room off.
  - Stairs, hallway, kitchen and bathroom stay white at night, never red, for safe walking.
  - A light switched off by hand does not put its room on hold, because that would block the night light and the wake-up fade. A light changed or switched on by hand does.
- The phones cannot drive bulbs: the Android app has no internet permission, which also blocks the home network. Bulbs run from the Windows app, or from the hub's own schedule where the brand has one.

## Skills for future apps

Four Claude skills, distilled from this build, are in `claude projects/.claude/skills`:
- `android-webview-app`: an Android app around a local web screen, set up on Windows without admin rights.
- `ios-app-from-windows`: iPhone apps built and tested on GitHub's Macs, then TestFlight.
- `app-store-release`: both stores' costs, forms, limits, pictures, privacy policy and a wording test.
- `shared-core-engine`: one tested engine for web, Android and iPhone.

They load in Claude sessions opened in the `claude projects` folder.

## Not tested yet

- Nothing has run on a real phone. The Android emulator needs a hypervisor driver this PC does not have, and installing one needs an administrator.
- The iPhone app has never been compiled. Expect small fixes on its first build.
- Whether the iPhone flashlight works without asking for camera permission (it should not need it).
- The Phase 0 iPhone timing page has not been opened on an iPhone.
- Store screenshots come from the browser, not from real phones. On Android, the phone's layer is drawn on top to match what a phone screenshot shows.

## Changes from the brief

- Night Shift and the red Color Filter are never combined, because Apple says Night Shift switches color filters off.
- Evening button colors are a little darker than the brief's table, so labels keep 4.5 to 1 after the tint. On Android the app's own evening screen is darker still, because the layer adds haze on top.
- On screens shorter than 797 px, spacing is tighter. The ring keeps its size.
- Five study summaries were corrected after checking the papers, notably Schöllhorn 2023: faster sleep onset appeared only at the brightest screen setting.
- By the stricter web accessibility formula, the Android layer's 7 to 1 is about 4.7 to 1 late at night. The brief's formula is kept, and this is stated here.
- Simulating Android 16 needs Java 21, so the tests simulate Android 15. The app targets Android 16 (API 36), which Google Play requires.

## Waiting on you

- Pick the app ID, contact email and privacy policy host (see `docs/store/README.md`).
- Google Play account (US$25 once) and Apple Developer Program (US$99 a year), when you are ready.
- Putting the code on a private GitHub project, so the iPhone app can be built.
- Electron and koffi for the Windows app, and the Security Guidance plugin: not installed, awaiting your yes.
- Which smart bulbs you own, whether they have a hub, and which rooms to include.
- What "premium bulbs and back lighting" should mean as a paid add-on, and its price. No payment work starts without your yes.
