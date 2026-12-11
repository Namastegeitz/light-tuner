# Wording rules

Every word a user can see follows these rules. `apps/phone/test/copy.spec.ts` checks the web app and the Android strings, and fails on banned words.

**Allowed:** warmer, dimmer, comfortable, wind down, follows your bedtime, estimate.

**Banned:** treat, cure, heal, repair, prevent, therapy, medical, clinically proven, doctor recommended, protects your eyes, protects your retina, macular, myopia, eye disease, fixes eye strain, improves sleep, Huberman.

**Also kept off every screen except "Why it works":** kelvin, melanopic, lux.

**Two exemptions**
1. The "Why it works" page (`apps/phone/src/science.ts`, `packages/core/data/studies.json`, and the Android science text), which must describe studies accurately.
2. The fixed disclaimer, word for word: "Light Tuner is a comfort tool, not a medical device. See an eye doctor about any eye symptoms."

**Why:** the FDA's January 2026 general wellness guidance gives low-risk products room while claims stay on general wellness. Claims about disease or treatment can bring in medical-device rules. https://www.fda.gov/media/90652/download

**Style:** plain words a ten-year-old can follow. Say what happens, then what comes next.
