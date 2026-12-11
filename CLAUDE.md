# Light Tuner

Shifts the screen from true colour in the morning to warm and dim in the evening, then red-only at night.
Phones first. The full brief is `docs/BRIEF.md`. Read it and `PROGRESS.md` before working.

## Stack
- `packages/core`: pure TypeScript, strict, no platform code, no dependencies. Sun times, day curve, colour maths, schedules.
- `apps/phone`: installable web app (Vite, TypeScript, no UI framework). Uses `packages/core`.
- `apps/android`: native Kotlin, no internet permission. The core is ported and checked against `packages/core/data/vectors.json`.
- `packages/lights`: smart-bulb module with a simulator. Local network only.
- `phase0/`: the small on/off switch tests.

## Commands (run from the repo root)
- `npm test`: core tests, bulb tests, then phone app browser tests (uses the installed Microsoft Edge)
- `npm run dev`: phone app on http://localhost:5173
- `npm run build`: static files in `apps/phone/dist`
- `npm run typecheck`
- `npm run curve`: print the 24-hour curve for New Jersey
- `npm run vectors`: re-export the shared test values after any change to the core
- Android: `source tools/android-env.sh`, then `cd apps/android && ./gradlew testDebugUnitTest assembleDebug`

## Working rules (from the brief)
1. Update `PROGRESS.md` at the end of every work session.
2. Commit at each working step with a plain-English message.
3. Check current official docs before using any platform API. If the brief is out of date, say so and propose the fix.
4. Ask before installing any add-on, plugin, library or service: what it does, cost, what data leaves the device.
5. Everything runs on the phone. No accounts, ads, analytics or internet calls. Later exception: the owner's bulbs over the home network.
6. If a test fails, fix the cause. Never weaken the test.
7. Never say a feature works until it has been run. Say plainly what was not tested.
8. Before adding anything to the main screen, name what it replaces. The main screen never grows.

## Hard product rules
- Every switch shows the real state, read back from the system. If it cannot be read, use buttons ("Turn on", "Turn off"), never a toggle.
- Nothing pulses, strobes or flashes. Reset is always one action away.
- Never offer or imply red-light therapy. No UV. No red-light feature aimed at children.
- User-facing words follow `COPY_RULES.md`, enforced by a test.
- Never use Huberman's name outside the science page.
- The owner's wake time and bedtime vary, so times must be quick to change, including for one day only.
