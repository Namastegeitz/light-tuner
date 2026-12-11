# iPhone: build and test the on/off switch

Checked against Apple's iOS 27 guides on December 11, 2026. Nobody has run these steps on a real iPhone yet. That is your part.

## Step A: save the red tint once (needed for every route)
1. Settings > Accessibility > Display & Text Size > Color Filters.
2. Turn Color Filters on. Pick **Color Tint**, the last choice. Do not pick Grayscale, which turns the screen gray.
3. Slide Intensity all the way up. Move Hue until the screen is red.
4. Turn Color Filters off. The phone keeps your tint for next time.

## Route 1: three clicks, no app
1. Settings > Accessibility > Accessibility Shortcut. Choose only **Color Filters**.
2. Click the side button three times (the Home button on an iPhone SE). The screen turns red. Three more clicks turn it off.

## Route 2: two shortcuts, run from a web page
1. Open the Shortcuts app and tap **+**. Name it exactly `Light Tuner On`.
2. Search for **Set Color Filters** and add it. Set it to **Turn On**.
3. Optional: add **Set White Point** (this is Reduce White Point) set to Turn On.
4. Optional: add **Set Brightness** and choose 20%.
5. Make a second shortcut named exactly `Light Tuner Off` with each of those set to **Turn Off**, and brightness at your normal level.
6. **Do not add Night Shift to the On shortcut.** Apple says Night Shift removes color filter effects, so the two would fight.

Then, on the PC, run this from the `light-tuner` folder and open the Network address it prints on your iPhone, on the same Wi-Fi:

```powershell
npx vite phase0 --host --open /iphone-switch-test.html
```

## Route 3: Control Center or the Action button
- Control Center: swipe down from the top right, tap **+**, then Add a Control, Shortcut, Choose, and pick `Light Tuner On`. Repeat for Off.
- Action button (iPhone 15 Pro or later): Settings > Action Button, swipe to Shortcut, then Choose a Shortcut.

## What to write down

| Route | Taps | Seconds | Screen jumps | Ever showed the wrong state? |
| --- | --- | --- | --- | --- |
| 1. Three clicks | | | | |
| 2. Web page, On | | | | |
| 2. Web page, Off | | | | |
| 3. Control Center | | | | |

Also note: does **Set Night Shift** show up when you search in Shortcuts? No current Apple page confirms it.
