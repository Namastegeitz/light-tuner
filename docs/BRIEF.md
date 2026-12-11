# Light Tuner: complete Claude Code prompt, version 3 (phones first)

**How to use it:** put this file and `light-tuner-phone-screen.html` in a new empty folder. Open Claude Code there and type: `Read light-tuner-complete-prompt-v3.md and start.`

---

You are building **Light Tuner** (working name) for **iPhone and Android**. It shifts the screen from true color in the morning to warm, dim light in the evening, then red-only light at night. It follows the user's own wake time, bedtime, time zone and local sunset.

Phones come first. Windows and smart bulbs are later phases and must not slow the phone work.

The app has a lot going on underneath. The user should never feel that. **One big on/off switch, one ring, four buttons.** Everything else lives one tap away.

`light-tuner-phone-screen.html` is a working version of the main screen, already tested. Treat it as the design reference and the starting code. This prompt holds the research, the rules, the design and the phases. Save it as `docs/BRIEF.md` first so it survives a new session.

Build in phases. Finish one phase, show me the proof listed for it, then stop and wait for my go-ahead.

# Part 1: Working rules

1. Before any code, write `CLAUDE.md` (stack, commands, these rules) and `PROGRESS.md` (phase checklist). Update `PROGRESS.md` at the end of every work session.
2. Use git. Commit at each working step with a plain-English message.
3. Check current official docs before using any platform API named here. If something here is out of date, tell me and propose the fix.
4. Whenever an add-on, plugin, library or service would clearly help, ask me first. Give one line on what it does, what it costs and what data leaves the device. Do not install it until I say yes.
5. Everything runs on the phone. No accounts, ads, analytics or internet calls. The one later exception is my own smart bulbs over the home network.
6. If a test fails, fix the cause. Never weaken the test.
7. Never say a feature works until you have run it. Say plainly what you could not test.
8. Before adding anything to the main screen, name what it replaces. The main screen never grows.

**Claude Code plugins worth offering me at the start (ask first):**
- Security Guidance, by Anthropic: checks code for security problems as you write it.
- Playwright, by Microsoft: tests the phone screen in a real browser.
- Android Emulator QA, a community plugin: only when the Android phase starts. Check what it can access before recommending it.

# Part 2: The science the app is built on

## Main findings

- **Evening light delays sleep through melanopsin**, a light-sensing pigment that peaks near 480 to 490 nm. It sets the body clock.
- **Blue and green both drive it.** On one measured phone, blue supplies only about half of the signal. The filter must cut blue, green and brightness together.
- **Expert targets at the eye:** at least 250 melanopic lux by day, at most 10 from 3 hours before bed, at most 1 during sleep. Melanopic lux measures how strongly light drives melanopsin.
- **The evening limit counts all light in the room**, not only the screen. That is why the bulbs matter.
- **A phone cannot supply morning light.** At full white, held at 30 cm, it gives only about 18 melanopic lux. The app sends the user outside instead.
- **Color appearance is not the cause.** With the melanopic signal held equal, blue-looking and yellow-looking light had similar effects. Do not assume that "looks warm" means "works".
- **Screens have not been shown to damage the retina.** Measured devices fall well below international limits.
- **Red and near-infrared light are promising but unproven for healthy eyes.** The positive studies are small and mostly from one lab. Larger trials in eye disease are mixed.
- **Red light also carries risk.** Children using 650 nm devices for over a year had fewer cone cells near the center of vision.

## Andrew Huberman and other leading labs

Keep three things apart: what Huberman's Stanford lab **published**, what he **advises** on his podcast and newsletter, and what **other labs** proved. Huberman has drawn criticism from scientists for poorly evidenced health claims, so his advice never counts as proof on its own.

| Source | What it found or says | Kind | What the app does with it |
| --- | --- | --- | --- |
| Lim, Huberman and colleagues 2016, Nature Neuroscience, Stanford | Gene therapy plus daily high-contrast visual stimulation regrew damaged optic nerve fibers and restored part of vision | Published, **mice** | Nothing. A phone cannot do this. Say so on the science page |
| Balban, Spiegel, Huberman and colleagues 2023, Cell Reports Medicine, Stanford | 108 people, 5 minutes a day for 28 days. Slow double-inhale sighs lifted mood more than mindfulness and slowed breathing. **Sleep did not change** | Published, randomized, remote, small groups | The Breathe button. Never claim it improves sleep |
| Huberman newsletter, "Using Light for Health" | Morning light outdoors: 5 to 10 minutes when sunny, 15 to 20 when overcast. Windows do not count. Never look straight at the sun | Advice | The Go Outside timer: 10 minutes sunny, 20 cloudy |
| Huberman newsletter | Bright overhead light early; lamps and dimmer screens from late afternoon; avoid bright light from 10 pm to 4 am, credited to Samer Hattar | Advice, in line with the expert consensus | The evening curve. Set by the user's bedtime, not a fixed 10 pm |
| Huberman podcast | Widening your gaze calms the body | Advice. No trial was found in this search | One step of Rest My Eyes, labeled as a suggestion |
| Huberman podcast, with Glen Jeffery of UCL | 670 nm red light in the morning for eyesight after 40 | Early research from one lab | Nothing. Phone screens do not emit 670 nm |
| Berson, Dunn and Takao 2002, Science, Brown University | Found light-sensing cells in the rat retina that signal the body clock | Published, rats, a founding discovery | Why the filter cuts green as well as blue |
| Fernandez, Hattar and colleagues 2018, Cell, NIMH | A separate path from the eye to mood areas of the brain | Published, **mice** | Background only |
| Burns and colleagues 2021, J Affective Disorders | More than 400,000 UK adults: more daylight hours outdoors went with better mood and sleep | Published, association only | Supports Go Outside |
| Mason, Zee and colleagues 2022, PNAS, Northwestern | 20 adults: one night asleep in 100 lux room light raised heart rate and next-morning insulin resistance | Published, small | Night Light always fades to fully dark |
| TFOS Lifestyle Workshop 2023, The Ocular Surface | Better blinking and regular breaks may ease screen strain. Blue-light blocking does not appear to | Published, expert review | The blink step in Rest My Eyes. Never claim the tint fixes eye strain |

Links: https://www.nei.nih.gov/about/news-and-events/news/use-it-or-lose-it-visual-activity-regenerates-neural-connections-between-eye-and-brain ; https://pmc.ncbi.nlm.nih.gov/articles/PMC9873947 ; https://hubermanlab.com/using-light-for-health/ ; https://ui.adsabs.harvard.edu/abs/2002Sci...295.1070B/abstract ; https://pubmed.ncbi.nlm.nih.gov/30173913/ ; https://pmc.ncbi.nlm.nih.gov/articles/PMC8892387 ; https://pmc.ncbi.nlm.nih.gov/articles/PMC8944904 ; https://publications.aston.ac.uk/id/eprint/45013

**Using his name:** cite the papers on the science page only. Never put Huberman's name, photo or show in the app name, icon, ads, screenshots or store listing, and never suggest he endorses the app.

## What a screen can and cannot emit

| Band | Why it matters | In a screen? | Real source |
| --- | --- | --- | --- |
| Violet, 360-400 nm | Possible brake on short-sightedness, early evidence | No | Daylight |
| Blue, 440-470 nm | Strong body-clock signal | Yes, a main peak | Daylight, screens, LEDs |
| Cyan, about 480-490 nm | Melanopsin's own peak | Little at the peak, but blue and green overlap it | Daylight |
| Amber, 590 nm | One of three bands in a clinic device for dry macular degeneration | Only as a red and green mix | Clinic device |
| Red, about 620-630 nm | Barely affects the body clock, so it suits night use | Yes, a main peak | Screens, LEDs |
| Deep red, 650-670 nm | Used in the color-contrast studies | Almost none | Daylight, special LEDs |
| Near-infrared, 700-1,000 nm | Used in newer lamp and sunlight studies | No | Daylight, old-style bulbs, special LEDs |

Software can turn red, green and blue up or down. It cannot create a missing wavelength. A phone showing full red at 15 cm delivers an estimated 0.006 to 0.009 mW/cm2, against 8 mW/cm2 in the 670 nm study. That is about 1,000 times weaker, and at the wrong wavelength. **The app must never offer or imply red-light therapy.**

## Study library

Save this as `packages/core/data/studies.json` with fields for topic, study, year, journal, design, finding, weight and link. It feeds the in-app "About the science" page. Weight is a judgement: strong, moderate, early, association only, or safety warning.

**Evening light, melatonin and sleep**

| Study | Design | Finding | Weight | Link |
| --- | --- | --- | --- | --- |
| Brown 2022, PLOS Biology | Expert consensus | Day at least 250, evening at most 10, sleep at most 1 melanopic lux | Strong | https://pmc.ncbi.nlm.nih.gov/articles/PMC8929548 |
| Brainard 2001, J Neuroscience | 627 night-time melatonin tests | 446-477 nm suppresses melatonin most | Strong | https://pmc.ncbi.nlm.nih.gov/articles/PMC6763155 |
| Thapan 2001, J Physiology | 22 people, 215 exposures | Independent match, peak near 459 nm | Strong | https://pmc.ncbi.nlm.nih.gov/articles/PMC2278766/ |
| Schollhorn 2023, Communications Biology | 72 men, lab, matched screens | Low-melanopic screens: faster sleep onset, less melatonin suppression | Moderate | https://pubmed.ncbi.nlm.nih.gov/36854795/ |
| Chang 2015, PNAS | Small randomized inpatient crossover | Light-emitting e-readers delayed sleep by nearly 10 minutes against paper | Moderate | https://pmc.ncbi.nlm.nih.gov/articles/PMC4313820 |
| Blume 2024, Nature Human Behaviour | 16 people, 3 conditions | Blue or yellow appearance mattered little at equal melanopic light | Moderate | https://www.ncbi.nlm.nih.gov/pmc/articles/PMC10963261/ |
| BYU 2021, Sleep Health | 167 young adults, 7 nights | Night Shift alone did not improve sleep | Moderate | https://www.eurekalert.org/news-releases/642949 |
| National Sleep Foundation 2024, Sleep Health | 16-expert panel | Screens impair sleep in children and teens; no agreement that light is the cause, or on adults | Strong | https://pure.psu.edu/en/publications/the-impact-of-screen-use-on-sleep-health-across-the-lifespan-a-na/ |
| Windred 2024, PNAS | 88,905 adults, about 8 years | Brightest nights linked to 21-34% higher death risk, brightest days to 17-34% lower | Association only | https://www.ukbiobank.ac.uk/publications/brighter-nights-and-darker-days-predict-higher-mortality-risk-a-prospective-analysis-of-personal-light-exposure-in-88000-individuals/ |

**Screen blue light and the retina**

| Study | Design | Finding | Weight | Link |
| --- | --- | --- | --- | --- |
| O'Hagan 2016, Eye | Lamps, computers, tablets and phones measured | None came near safety limits, even with long viewing | Strong | https://pmc.ncbi.nlm.nih.gov/articles/PMC4763136 |
| SCHEER 2018, European Commission | Expert review of LEDs | No evidence of direct harm in normal use; long-term use should be monitored | Strong | https://health.ec.europa.eu/document/download/9eb31fe0-a7b8-4128-bd19-3105af2686cd_en |
| Cochrane 2023, Singh | 17 randomized trials of blue-filter glasses | Probably no relief of short-term eye strain; retinal protection was never tested | Strong on strain only | https://www.cochrane.org/evidence/CD013244 |

**Red and near-infrared light**

| Study | Design | Finding | Weight | Link |
| --- | --- | --- | --- | --- |
| Shinhmar 2021, Scientific Reports | 20 adults, one 3-minute dose, 670 nm | Color contrast up 12-17% after 3 hours, morning only; no sham light | Early | https://link.springer.com/10.1038/s41598-021-02311-1 |
| Robinson 2026, PLOS One | 55 office workers, 7 days, randomized | Adding 850 nm to an LED lamp improved color vision; assessors not blinded, lamps from the maker | Early | https://journals.plos.org/plosone/article?id=10.1371%2Fjournal.pone.0345340 |
| LIGHTSITE III 2024, Retina | 100 patients with dry macular degeneration | 5.4 letters gained against 3.0 with sham at 13 months; part-funded by the maker | Moderate | https://pmc.ncbi.nlm.nih.gov/articles/PMC10885856/ |
| Cochrane 2021, Henein and Steel | 2 trials, 96 eyes | Benefit in dry macular degeneration uncertain | Strong review, weak evidence | https://pmc.ncbi.nlm.nih.gov/articles/PMC8273038 |
| Protocol AE 2022, Ophthalmology Retina | 135 adults with diabetic macular swelling | 670 nm patch no better than placebo | Strong negative | https://pmc.ncbi.nlm.nih.gov/articles/PMC9011341 |
| Grewal 2020, J Clinical Medicine | 42 people, 670 nm, 12 months | No benefit in macular degeneration; slight dim-light gain in healthy older eyes | Early | https://pmc.ncbi.nlm.nih.gov/articles/PMC7231137/ |
| JAMA Ophthalmology 2025 | 52 child users of 650 nm devices, 47 non-users | Fewer cone cells near the center of vision, some abnormal lesions | Safety warning | https://pmc.ncbi.nlm.nih.gov/articles/PMC12022868 |
| Red-light device testing 2024 | 2 myopia devices measured | 3 minutes approached or exceeded the safe limit | Safety warning | https://pubmed.ncbi.nlm.nih.gov/38180093/ |

**Daylight, violet light and short-sightedness**

| Study | Design | Finding | Weight | Link |
| --- | --- | --- | --- | --- |
| He 2015, JAMA | 1,903 six-year-olds, randomized by school | 40 extra minutes outdoors a day cut new cases from 39.5% to 30.4% over 3 years | Strong | https://www.pubmed.gov/26372583/ |
| Ha 2025, JAMA Network Open | 45 studies, 335,524 people | Each extra daily hour of screen time linked to 21% higher odds | Association only | https://www.ncbi.nlm.nih.gov/pmc/articles/PMC11846013/ |
| Torii 2017, EBioMedicine | Chicks, plus contact-lens wearers | 360-400 nm violet light slowed eye lengthening | Early | https://pmc.ncbi.nlm.nih.gov/articles/PMC5233810 |
| Cincinnati Children's and UAB 2026, Cell Reports Medicine | Laboratory research | Indigo light, scarce in white LEDs, may help prevent short-sightedness | Early | https://scienceblog.cincinnatichildrens.org/?p=11891 |

**Breaks and eye strain**

| Study | Design | Finding | Weight | Link |
| --- | --- | --- | --- | --- |
| Talens-Estarelles 2023, Contact Lens and Anterior Eye | 29 people, 2 weeks of 20-20-20 reminders | Less strain and dryness; gains faded within a week of stopping | Early | https://pubmed.ncbi.nlm.nih.gov/35963776/ |
| Johnson 2023, SUNY | 40-minute task, 4 break schedules | Breaks made no significant difference | Early | https://soar.suny.edu/entities/publication/1e55de5e-9ba8-4fb0-97a8-0f218d83a90a |

This is a selection of leading studies, not a full systematic review. Four were checked at article level (Brown, Shinhmar, LIGHTSITE III, Robinson) and the rest from abstracts or summaries. Open each link and confirm its finding before publishing the science page.

# Part 3: What each platform allows

| Platform | Whole-screen color control | Method | Main limit |
| --- | --- | --- | --- |
| Windows | Yes | Full-screen color matrix in the Magnification API | Microsoft advises against the older gamma-ramp method |
| Android | Partly | See-through layer over all apps, plus the built-in Night Light | Touches pass through only up to 80% opacity by default |
| iPhone | No | Shortcuts automations that switch Night Shift, Reduce White Point and Color Filters | An app can color only its own screens |
| Phone flashlight | Brightness only | Android 13 or higher has a public brightness control; a native iPhone app can set the level too | White light only, and a web app cannot rely on it |
| Smart bulbs (later phase) | Yes, the whole room | Local home-network control | Depends on the brand |

## The fastest on/off switch on each phone

An app cannot tint the whole iPhone by itself, but the user can still have one-press control. Offer these in setup, best first.

**iPhone**
1. **Triple-click the side button.** With Color Filters chosen under Settings, Accessibility, Accessibility Shortcut, three clicks turn the red tint on or off anywhere. No app needed. https://support.apple.com/guide/iphone/quickly-turn-accessibility-features-on-or-off-iph3e2e31a5/ios
2. **The switch inside our app.** Tapping On opens `shortcuts://x-callback-url/run-shortcut?name=Light%20Tuner%20On` with `x-success` set to return to the app. A matching Off shortcut does the reverse. The shortcuts set Color Filters, Night Shift and Reduce White Point where Apple offers the action. https://support.apple.com/guide/shortcuts/use-x-callback-url-apdcd7f20a6f/ios
3. **Control Center and the Action button.** The same shortcuts can be added to both.

Check every action name on the current iOS version first. If a switch cannot read the phone's real state, label it as a button ("Turn on", "Turn off"), never as a toggle that might be wrong.

**Android**
1. **The switch inside our app**, which starts or stops the layer directly.
2. **Quick Settings tile** and a home-screen widget, both one tap.
3. **Notification buttons:** Off, and Pause 1 minute.

# Part 4: How similar apps work

Checked on December 10, 2026 from App Store and Google Play listings and the makers' own pages. Nobody installed or tested these apps. Ratings and prices change, so recheck before using them in marketing.

## Android

| App | How it works | Size and rating | Reported problems |
| --- | --- | --- | --- |
| Twilight | Red filter layer that fades with local sunset and sunrise. Also offers alarm-based, custom and always-on times. Dims below the phone's minimum. Optional accessibility service covers notifications and the lock screen. Controls Philips Hue and IKEA Dirigera lights. | 10M+ installs, 4.6 | Filter must be paused for clean screenshots |
| Night Screen | Plain color layer over all apps. Custom red, green and blue mix. Auto schedule with a 1 to 4 hour fade. | 500K+ installs, 4.0 | Intrusive ads, including a bright full-screen ad before the filter starts; one user says the layer interfered with the Play Store and password manager |
| LumiGuard | Layer drawn through the accessibility service. Adjusts to room light, has per-app settings and dims below the minimum. | 100K+ installs, about 4.1 | Filter switches off while its toggle still says On; warmth and strength locked together; six steps to switch it back on |
| Amberglow (was Orionian Night Filter) | Calculates the true color of warm light and takes blue away instead of painting orange on top. 1700 to 4500 K. Separate Intensity and Dim. No internet permission at all. Free timer with a 20-minute fade; sunset and wind-down are paid. | 100+ installs, no rating yet | None shown |
| Circadian: Your Natural Rhythm | Reminders tied to sunrise, sunset and wake time. Its listing does not say it changes the screen. | 100K+ installs, 4.2 | One user's reminders stopped after two days |

## iPhone

| App | How it works | Price and rating | Reported problems |
| --- | --- | --- | --- |
| Red Mode | Guides the user to switch on Apple's red Color Filter, installs ready-made Shortcuts, then uses Shortcuts automations to switch it at night and off in the morning | $0.99; 3.7 from 6 ratings | Setup confused a reviewer, whose screen turned black and white |
| Sundown Sleep Light | Rear flashlight glows off a wall while the screen fades from warm to deep red, then black. 1 to 120 minutes. Calibrates to the room once. | Free, Pro $4.99 once; too few ratings | Room light stops when you leave the app |
| Readlight | Turns the phone screen into a dim reading lamp with a sleep timer | Free with optional purchases; too few ratings | Makes vision claims with no evidence |
| Opsin | Shows one next action, a dawn alarm, travel plans, Lock Screen countdowns and optional HomeKit lights. Its "Screen Shield" is a guide to setting up Apple's own filter. | $9.99 a month or about $79 a year; 4.2 from 5 ratings | None shown |

## Computers

| App | How it works | Price | Limits |
| --- | --- | --- | --- |
| f.lux | Shifts color from about 5500 K to 1200 K around sunset and the user's wake time | Free for personal use, paid for companies | Deepest warmth needs admin rights and a reboot; some PCs show an untinted mouse cursor; flickers if Windows Night Light is also on; not in the iPhone App Store |
| LightBulb | Adjusts screen gamma on a sun or manual schedule, with hotkeys and a whitelist for color work | Free, open source, MIT license | Windows only; in maintenance mode |
| Iris | Color plus brightness control, break reminders and presets | About $9.99 to $14.99 once | Described by a competitor as cluttered |
| CircadianShield | Follows the sun's position in 11 phases, dims below the system minimum, has flicker modes and a break timer | $27 or $47 once | No smart bulbs, no phone version |
| Windows Night Light | Built-in warm slider on a schedule | Free | No extra dimming and no per-app control |

The Iris and CircadianShield facts come from CircadianShield's own website, so treat its comparisons as marketing.

## What this teaches us

1. **The gap:** none of these 14 runs one bedtime-led schedule across the PC, the phone and the bulbs together. For version one, win on simplicity: one switch that works on the first try.
2. **iPhone apps confirm the limit.** The ones checked either guide the user through Apple's own filter or light up only their own screen.
3. **Trust wins.** Repeated complaints are about ads, toggles that lie, confusing setup and reminders that stop. Each one is now a rule below.
4. **Claims are loose.** Several listings promise to protect vision without evidence. Do not copy that wording.

## Rules taken from those complaints

- No ads, ever. Never show a bright screen while the filter is on.
- Every switch shows the filter's real state, read back from the system, not the last button pressed.
- Back on in one tap from the tray, the notification or the quick tile.
- Warmth and brightness are always separate controls.
- A one-minute pause, and an automatic pause for screenshots where the platform allows it.
- The layer never blocks permission screens, store installs or password managers.
- Setup guides show a picture of the correct result, and a "my screen looks wrong" button that walks back every step.

**Originality:** learn from features, but do not copy any app's code, name, icon, artwork or store text. LightBulb's code may be reused only under its MIT license, with its notice kept. Check that the final product name is free before launch.

**Sources:** play.google.com listings for com.urbandroid.lux, com.androxus.screendimmer, com.paget96.bluelightfilter, com.orionian.nightfilter and com.crestcoder.circadian; apps.apple.com listings id6759926783, id6807182599, id6541750866 and id6788143818; https://twilight.urbandroid.org/doc/ ; https://justgetflux.com/faq.html ; https://github.com/Tyrrrz/LightBulb ; https://circadianshield.com/vs/flux

# Part 5: The day curve

Bedtime leads and the sun comes second. In southern New Jersey on December 10 the sun sets at about 4:36 pm, far too early for night mode.

| Phase | Starts | Screen warmth | Screen brightness | Bulbs |
| --- | --- | --- | --- | --- |
| Morning | Wake time, after a 30-minute fade up | 6500 K, no filter | 100% | Coolest white the bulb has, 100% |
| Day | 2 hours after wake | 6500 K, no filter | 100% | Cool or neutral white, 100% |
| Late day | Sunset, only if it falls before wind-down | Eases to 4000 K | Eases to 60% | Eases to 3000 K, 70% |
| Wind-down | 3 hours before bed | 4000 K, 3400 K, 2700 K, then 1900 K at bedtime | 60%, 45%, 30%, 15% | 2700 K to the warmest the bulb has, 50% down to 10% |
| Night | Bedtime, reached within 1 hour | Red only | 8% | Off, or dim red at 5% when the user turns one on |

The bulb values are starting points. The studies do not test these exact settings, so let the user adjust every one.

- If sunset falls after wind-down starts, skip the late-day phase. Ease from day to the wind-down start over the 60 minutes before it.
- Scheduled changes should be too slow to notice. Manual changes take about 1 second.
- Deep dimming is opt-in. Until the user turns it on, screen brightness stops at 20%, so bedtime and night use 20% instead of 15% and 8%.
- Store the curve as editable JSON, not hard-coded numbers.
- Offer four schedule modes: follow my bedtime (default), follow the sun only, custom times, and always on. Shift workers need the last two.
- Let the user set how long fades take, from 1 minute to 4 hours.

# Part 6: The main screen

The reference file shows all of this working. Match it, then improve only with my agreement.

**The idea:** the light switch in the hall, set inside a sundial. Noon at the top of the ring, midnight at the bottom.

**Layout, top to bottom, on one phone screen at 390 x 760:**
1. App name, "Why it works" and "Settings". Plain text buttons.
2. **The ring with the switch inside it.** The ring shows the day in five colored arcs and a round marker for now. The circle in the middle is the on/off switch. It says **On** or **Off** in large type, with "Tap to turn off" or "Tap to turn on" below.
3. One line for the time: "Now 9:30 pm. Drag the ring to look ahead." Dragging previews any time of day, and a "Back to now" button appears.
4. One headline and one sentence on what is happening and what comes next, such as "Winding down. Red light takes over at 11:00 pm."
5. **Four buttons, two by two**, each with one icon, one short name and one short note: Go outside, Rest my eyes, Breathe, Night light.
6. "Tint my whole phone", which opens setup.

Nothing else goes on this screen. No menus, tabs, charts, badges, streaks, pop-ups or ads.

**The four buttons**

| Button | What it opens |
| --- | --- |
| Go outside | Sunny 10 minutes or Cloudy 20. Large countdown while a drawn sun rises. Afterward the button says "Done today" |
| Rest my eyes | Starts at once, 20 seconds: look far away, let your view go wide, blink slowly |
| Breathe | 1, 3 or 5 minutes. A circle grows for a breath in, a little more, then shrinks for a long breath out. The pace of 3, 1.2 and 6.8 seconds is a starting point, so let the user slow it down |
| Night light | Full screen, amber to red or red only, fading to black over 10, 20 or 45 minutes. Buttons hide after 6 seconds and return on a tap |

**Color**

The background follows the sky. The tint is a real multiply of each color channel, so the app always shows what it is doing.

| Phase | Background | Text | Switch when on |
| --- | --- | --- | --- |
| Morning | #FFDF86 gold | #2E1D00 | White |
| Day | #6FC3F5 sky blue | #06263B | White |
| Late day | #FF9F70 apricot | #36101A | White |
| Wind-down | #351029 plum | #FFF1E6 | #8E3D1E ember |
| Night | #1A0406 near black | #FFF1E6 | #4D0F0A dark ember |

Daytime buttons: yellow #FFDC3C, blue #0B5699, white, red #B3121D. Evening buttons use darker versions, so nothing on the screen is bright at night. In red-only light every label must still read clearly, so check contrast after the tint is applied, not before.

**Type:** Atkinson Hyperlegible Next, free, designed by the Braille Institute for easy reading. Body text 17 px, nothing below 14 px. Support the phone's larger-text setting.

**Feel**
- One tap does one thing. Every button is at least 44 px tall and reachable with one thumb.
- Changes fade over 0.6 seconds. Nothing pulses or flashes.
- Plain words a ten-year-old can follow. Kelvin, melanopic and lux never appear outside "Why it works".
- Works with VoiceOver and TalkBack, a keyboard, and reduced motion.
- **First run is three questions, one per screen:** when do you wake, when do you go to bed, iPhone or Android. Then straight to the main screen, switched on.

**Settings** holds only: wake time, bedtime, city, evening warmth, dimming, deep dimming, fade length, schedule mode and reset.

# Part 7: Safety and wording rules

**Safety**
- Never pulse, strobe or flash a screen or bulb. Flicker can trigger seizures in some people.
- Never tell users to hold a bright screen, the flashlight or a red lamp close to the eye.
- Never add UV light of any kind. UV harms eyes, and prolonged exposure leads to cataracts.
- No red-light feature aimed at children.
- A reset must always be one action away, and the screen must always stay readable.
- Breathe carries this line: "Stop if you feel dizzy. Ask a doctor first if you are pregnant or have a heart, lung, seizure or eye condition." The Stanford study left out people with several of these conditions.
- Go Outside carries this line: "Face toward the sun, never straight at it."

**Wording, enforced by a test**

Create `COPY_RULES.md`, and a test that scans every user-facing string and fails on banned wording.

- **Allowed:** warmer, dimmer, comfortable, wind down, follows your bedtime, estimate.
- **Banned:** treat, cure, heal, repair, prevent, therapy, medical, clinically proven, doctor recommended, protects your eyes, protects your retina, macular, myopia, eye disease, fixes eye strain, improves sleep, Huberman.
- Two places are exempt: the "About the science" page, which must describe studies accurately, and the fixed disclaimer.
- Disclaimer: "Light Tuner is a comfort tool, not a medical device. See an eye doctor about any eye symptoms."
- Reason: the FDA's January 2026 general wellness guidance gives low-risk products room when claims stay on general wellness, such as sleep. Disease or treatment claims can bring in medical-device rules. Guidance: https://www.fda.gov/media/90652/download

# Part 8: Build phases

## Phase 0: prove the on/off switch on both phones

Nothing else matters if the switch is not easy. Make the smallest possible test of each and have me try it.

- **iPhone:** write exact steps for me to build two shortcuts, "Light Tuner On" and "Light Tuner Off", then a one-button web page that runs them through the Shortcuts link. Report which of Color Filters, Night Shift, Reduce White Point and brightness the current iOS lets a shortcut change, and how many taps and screen jumps each switch takes.
- **iPhone, no app:** the triple-click route from Part 3.
- **Android:** a tiny app with a layer, a switch and a Quick Settings tile. Check that touches pass through, text stays readable and Off always clears it.

**Proof:** a short table for each route: taps needed, seconds taken, and whether it ever showed the wrong state. Recommend one default per phone, then wait.

## Phase 1: shared engine

TypeScript package `packages/core`. Pure functions, no platform code, strict mode, tested with Vitest.

**Sun times**
- `sunTimes(date, lat, lon, timeZone)` using the NOAA equations. The reference file already has a working sunset version to test against.
- Location comes from a city or ZIP picked by the user, looked up in a bundled offline list, with a time-zone default until they pick. Do not require GPS.
- Return a clear "no sunrise" or "no sunset" result for polar days.
- Must match these within 2 minutes:

| Place | Date | Sunrise | Sunset |
| --- | --- | --- | --- |
| 39.75, -74.98, America/New_York | 2026-12-10 | 07:10 | 16:36 |
| 39.75, -74.98, America/New_York | 2026-06-21 | 05:32 | 20:31 |
| 37.02, -7.93, Europe/Lisbon | 2026-12-10 | 07:34 | 17:15 |
| 37.02, -7.93, Europe/Lisbon | 2026-06-21 | 06:12 | 20:54 |

**Curve**
- `curveAt(instant, settings)` returns `{ phase, kelvin or "red", brightness, bulbKelvin or "red" or "off", bulbBrightness }` from the table in Part 5, smoothly interpolated.

**Color maths**
- Convert Kelvin to sRGB gains with the Tanner Helland approximation. Check values (0 to 255): 6500 K = 255, 254, 250; 4000 K = 255, 206, 166; 3400 K = 255, 190, 135; 2700 K = 255, 167, 87; 1900 K = 255, 132, 0.
- Screen values are gamma-encoded, so a brightness of `b` becomes a multiplier of `b^(1/2.2)` on each channel.
- Output a 5x5 matrix for Windows and plain RGB gains for other platforms.
- **Layer solver for Android.** A see-through layer can take blue away, not only paint orange. For a target white `T = (r, g, b)`, encoded from 0 to 1 with dimming included:
  - `show = max(min(r, g, b), 1 - maxOpacity)`
  - layer opacity = `1 - show`
  - layer color = `(T - show) / (1 - show)` for each channel, limited to 0 to 1
- Return the contrast ratio with each result: luminance of white over luminance of black after blending, with 0.0005 added to both. Luminance = `0.2126*R^2.2 + 0.7152*G^2.2 + 0.0722*B^2.2`. Check values, within 10%: 4000 K at 60% = opacity 0.48, contrast 20 to 1. 3400 K at 45% = opacity 0.63, contrast 9 to 1. 2700 K at 30% = opacity 0.80, contrast 4 to 1.

**Body-clock light estimate**
- Relative score for white = 100, with R, G, B from 0 to 1 as encoded values: `score = (1.5*R^2.2 + 29.1*G^2.2 + 33.7*B^2.2) / 64.3 * 100`.
- It is fitted to published measurements of one phone: https://pmc.ncbi.nlm.nih.gov/articles/PMC7970181/table/T2
- Expected color-only scores, within 2 points: 6500 K = 97, 4000 K = 51, 3400 K = 39, 2700 K = 25, 1900 K = 13, red only = 2.
- Show it as "about 25% of your screen's daytime body-clock light". Never show it as lux, and label it an estimate. Do not apply it to bulbs.

**Tests must cover:** bedtime after midnight, night-shift schedules, daylight-saving changes both ways, flying from New Jersey to Portugal, sunset after wind-down starts, and polar days.

**Proof:** all tests passing, plus a printed 24-hour curve for New Jersey on 2026-12-10 and 2026-06-21.

## Phase 2: the phone web app

Installable web app (PWA) in `apps/phone`, built from `light-tuner-phone-screen.html` on top of `packages/core`. It works on both phones, offline, and deploys as static files.

- Move the reference file's sun, curve and color code into the tested core. Keep the screen looking and behaving the same.
- Add the first-run questions, "add to home screen" steps and an offline mode.
- The On switch uses the route I picked in Phase 0 for that phone.
- Setup screens show a picture of the correct result for each step, a "my screen looks wrong" button, and a full undo. Warn that the iPhone filter must be Color Tint, because Grayscale turns the screen gray.
- Reminders for wind-down and breaks where the phone allows them. Say plainly where it does not.
- State on the main screen, in one line, that the page colors itself and setup tints the rest.

**Proof:** offline test, install test on a real phone with my help, screenshots at 360, 390 and 430 px in all five phases, and every button pressed in a test. Ask me before deploying it anywhere public.

## Phase 3: Android app

Native Kotlin in `apps/android`, with the same main screen from Part 6. Port the core and test it against a shared JSON file of expected values exported from `packages/core`.

- Use the layer solver from Phase 1 so the layer takes blue away and blacks stay as dark as possible.
- A layer still has a limit, because it lifts blacks as it warms. Keep contrast at 7 to 1 or better by default, which allows roughly 3400 K at 45% brightness. For stronger warmth, guide the user to Android's own Night Light and use a plain black layer for dimming on top.
- Show the contrast trade-off in plain words: "Warmer, but text is harder to read".
- Use `TYPE_APPLICATION_OVERLAY`. Read the touch limit from `getMaximumObscuringOpacityForTouch()`.
- Without an accessibility service the layer may not cover the status bar, notifications or lock screen. Twilight and Amberglow offer it as an optional extra. Ask me before adding it, because it brings extra Google Play review and worries users.
- Ship without the internet permission, so Android itself guarantees nothing leaves the phone. Bulbs stay controlled by the PC or the hub.
- Investigate an optional advanced mode where the user grants `WRITE_SECURE_SETTINGS` once over USB so the app can drive Night Light directly. Report whether it works on current Android versions before building it.
- Keep it alive with a foreground service and a quick-settings tile. The notification always has Off and one-minute Pause buttons.
- Add home-screen widgets and an optional reading-light mode that uses the flashlight at low strength on Android 13 or higher.

**Proof:** emulator screenshots in each phase, touches working through the layer, the filter surviving a restart, every switch matching the real state, a password manager and a Play Store install working with the filter on, and reminders still firing after several days of simulated time.

## Phase 4: native iPhone app

Ask me before starting. It needs a paid Apple developer membership, and a Mac or a cloud Mac build service. Tell me the current cost of each first.

A native app still cannot tint the whole iPhone. It earns its place with things the web app cannot do:

- The main screen from Part 6, with a Control Center button and Siri phrases for on and off.
- Ready-made Shortcuts with the user's own times filled in where Apple allows it, so setup takes fewer steps.
- Sunset Light using the rear flashlight bounced off a wall plus the screen, calibrated once per room. State that it stops when the user leaves the app.
- Lock Screen widget and Live Activity counting down to wind-down.
- A wake alarm that can follow sunrise, if the current iOS version allows third-party alarms.
- Optional HomeKit lights on the same curve.
- No account, no data collection, and an accurate App Store privacy label.

**Proof:** screenshots in each phase, a full Shortcuts setup done from scratch and then fully undone, and a written check against Apple's current review rules.

## Phase 5: Windows tray app

Electron and TypeScript in `apps/windows`, using `packages/core`. The filter engine runs in the main process so it keeps working with the window closed. Start only after I approve the phone apps.

**Prove this first.** Make the smallest possible Windows script that tints the whole desktop, holds for 5 seconds, then restores it.

- Use `Magnification.dll`: `MagInitialize`, `MagSetFullscreenColorEffect` with a 5x5 float matrix, then `MagUninitialize`. Call it from Node through `koffi` (64-bit only).
- Test a warm matrix and a red-only matrix.
- Check each of these: several monitors, HDR on and off, full-screen video, Windows Night Light on at the same time, and what happens if the process is killed while the tint is on.
- Also check the faults f.lux users meet: an untinted mouse cursor, monitors on USB or DisplayLink adapters, a clash with maker tools such as Lenovo Eye Care or NVIDIA color settings, and tinted screenshots.
- Confirm it needs no admin rights, registry change or reboot.
- Do not use `SetDeviceGammaRamp` as the main method. Propose it as a fallback only if the matrix method fails on this PC.

Show me a short table of what worked. Stop and give me options if the matrix method fails.

**Must have**
- Tray icon whose color matches the current phase. Click it to open the tuner.
- **The tuner:** one 24-hour ring showing the sun's arc, the curve and a "now" marker. Drag wake and bed times on the ring. Two sliders adjust warmth and brightness for the current phase. A hold-to-compare button shows the unfiltered screen while pressed.
- Presets: True Color, Reading, Wind-down, Night Red. Manual changes last until the next phase, or until "back to auto".
- **Pause list:** switches the filter off while chosen apps are in front. Start it with Blender, Photoshop and video editors, because tinted screens ruin color work.
- **Per-app profiles:** besides pausing, an app can have its own warmth and brightness, such as a reading profile for PDFs.
- Pause for 1 minute, 1 hour, or until tomorrow.
- Global hotkeys for warmer, cooler, dimmer and brighter.
- Reset key: Ctrl+Alt+0 restores the normal screen at once, from anywhere.
- Recalculate right after sleep, clock change, time-zone change or a monitor being plugged in.
- On quit or crash, the screen returns to normal.
- If Windows Night Light is on, tell the user how to turn it off so the two do not stack.
- Start with Windows, as a setting that is off until chosen.
- Break reminder, off by default: every 20 minutes, look 20 feet away for 20 seconds and blink.
- Morning prompt, off by default: go outside, with a simple timer.
- "About the science" page, built from `studies.json`, that says what is not proven.

**Design**
- The app obeys its own rules: after sunset its interface uses only warm, dark colors, with no white or blue.
- The ring is the one bold element. Keep everything else quiet, with large readable numbers and plain words.
- Keyboard accessible, with screen-reader labels and reduced-motion support.

**Proof:** a run that plays 24 hours in 60 seconds, screenshots of the tuner at 9 am, 5 pm, 9 pm and 1 am, idle CPU and memory figures, and the reset key working with the app frozen or closed. If the reset cannot work in one of those cases, say so and show what restores the screen instead.

## Phase 6: smart bulbs

Add a `packages/lights` module used by the Windows app.

- **Ask me first:** which bulb brand I own, whether it has a hub, and which rooms to include. If I have none yet, build against a simulated bulb and recommend two options with current prices.
- Write one adapter interface: `discover`, `pair`, `listLights`, `setWhite`, `setColour`, `off`, `getState`. Build only the adapter for my brand, plus the simulator. Likely candidates are Philips Hue through its local bridge, LIFX over the local network, or Matter.
- Local network only. Do not use a cloud account unless the brand has no local option, and ask me before you do.
- Store pairing keys in the Windows credential store, never in plain text or git.
- Let the user pick rooms and set each one to follow the curve, follow it more gently, or stay out.
- Read each bulb's real warmth range and clamp to it. White-only bulbs skip red and use their warmest, dimmest setting.
- **The user's hand always wins.** If someone changes or switches a light by hand, leave that room alone until the next phase or until "back to auto".
- Never switch on a light that is off, except for a wake-up fade the user has turned on.
- Never switch off or dim below 20% any room marked stairs, hallway, kitchen or bathroom while its light is in use.
- If a bulb or hub is offline, show it quietly and retry slowly. Never let it slow the screen filter.
- Check whether the hub can store the schedule itself, so the lights keep working with the PC off. If it cannot, say so in the app.

**Proof:** simulator tests for every rule above, then a real test on one room with my permission.

## Phase 7: extras

Build these in this order. Ask me before starting each one, with its cost and risk in one line.

1. **Real monitor brightness** over DDC/CI, so dimming uses the backlight where the monitor supports it.
2. **Settings transfer** between PC and phone by QR code or file. No server.
3. **Browser extension** with a warm reading mode for computers where the Windows app cannot be installed.
4. **Selling it:** installer signing, license keys and payments. List every fee and account needed before building anything. Never put payment keys in the code.
   - Price markers from similar apps: $0.99 (Red Mode), $4.99 once (Sundown Pro), $9.99 to $14.99 once (Iris), $27 to $47 once (CircadianShield), $79 a year (Opsin).
   - Suggested starting point for me to decide on: core filter free, one-time price for bulbs, per-app profiles and the phone link. No ads and no subscription.

# Start now

1. Save this brief as `docs/BRIEF.md` and open `light-tuner-phone-screen.html` to see the design.
2. Ask me only what you cannot work out yourself: iPhone or Android, which model, my usual wake time and bedtime, and which plugins from Part 1 I approve.
3. Write `CLAUDE.md` and `PROGRESS.md`.
4. Do Phase 0 and show me the table.
