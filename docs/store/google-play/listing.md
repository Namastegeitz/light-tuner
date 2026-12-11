# Google Play listing

Paste each block into Play Console, under Grow, Store presence, Main store listing. A test checks this file against the wording rules and the length limits.

## App name (30 characters at most)

```
Light Tuner: Evening Light
```

## Short description (80 characters at most)

```
True color by day, warm and dim by bedtime. Follows your own times.
```

## Full description (4,000 characters at most)

```
Light Tuner shifts your whole screen from true color in the morning to warm and dim in the evening, timed to your own bedtime.

YOUR TIMES, NOT THE SUN'S
Tell it when you wake up and when you go to bed. Wind-down starts 3 hours before bed, and the light gets warmer and dimmer step by step. Late night tonight? Change just tonight in two taps. Night shifts and time zone changes are handled for you.

ONE SWITCH, ALWAYS THE REAL STATE
The circle in the middle is the switch. It says On or Off and always matches what your screen is doing. You can also switch from Quick Settings, the notification or a home screen widget. Pause for one minute when you take a screenshot.

SEE THE WHOLE DAY
The ring shows your day in five colors. Drag it to see how your phone will look at any time.

TEXT STAYS EASY TO READ
Light Tuner keeps text clear by default. If you want it warmer still, it says plainly that text gets harder to read, or it can let your phone's own Night Light handle the color while Light Tuner dims.

FOUR SMALL HELPERS
- Go outside: a 10 or 20 minute timer for morning light.
- Rest my eyes: 20 seconds of looking far away.
- Breathe: slow breathing for 1, 3 or 5 minutes, at a pace you can slow down.
- Night light: a warm glow that fades to dark, with an optional low reading light.

PRIVATE BY DESIGN
No account, no ads, no analytics, no tracking. The app has no internet permission, so nothing can leave your phone.

WHY IT WORKS
A plain-words page explains the studies behind it, what they found, and what a phone screen can and cannot do.

Light Tuner is a comfort tool, not a medical device. See an eye doctor about any eye symptoms.
```

## Category and tags

- App category: Health & Fitness (Lifestyle also fits).
- Contact details: an email address you are happy to show publicly.
- Privacy policy: the hosted copy of `docs/store/privacy.html`.

## Graphics in this folder

| Play Console slot | File | Size |
| --- | --- | --- |
| App icon | `icon-512.png` | 512 x 512, no transparency |
| Feature graphic | `feature-graphic.jpg` | 1024 x 500 |
| Phone screenshots | `1-day.jpg` to `5-setup.jpg` | 1080 x 2340 |

Make them again with `npx playwright test -c playwright.store.config.ts` in `apps/phone`, and the icons with `node scripts/icons.ts`.
