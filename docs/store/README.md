# Releasing Light Tuner

Store rules and prices below were read from Google's and Apple's own pages on December 11, 2026. They change, so check again before paying.

## Decide these first

1. **The app's ID.** Both apps use `app.lighttuner` now. Once you upload, it can never change on either store, and someone else may already have it. Choose one you control, often your own web address backwards, such as `com.yourname.lighttuner`. I can switch it everywhere in one step.
2. **A contact email** that you are happy to show publicly. Both stores ask for one, and so does the privacy policy (`privacy.html`, which has a marked blank).
3. **Where the privacy policy lives.** Both stores need a web address for it, even though the app collects nothing. One option is free GitHub Pages hosting. I will ask before putting anything online.

## Google Play

**Cost:** US$25, once. Google checks a government photo ID and a card in your legal name. You must be 18 or older.

**New personal accounts must test first:** at least 12 testers, opted in for 14 days in a row, before the app can go public. Google then reviews the request, usually within 7 days. Internal testing has no such rule, so you can put it on your own phone straight away.

1. Make the upload key, once. This asks you for a password and keeps it in the Windows Credential Manager:
   ```powershell
   powershell -ExecutionPolicy Bypass -File tools\make-upload-key.ps1
   ```
   Back up `%USERPROFILE%\light-tuner-keys\upload.jks` and its password somewhere safe. If you lose them, Google can reset the upload key, but it takes time.
2. Build the signed bundle (`release\LightTuner.aab`) and a signed APK for your own phone:
   ```powershell
   powershell -ExecutionPolicy Bypass -File tools\build-release.ps1
   ```
3. In Play Console, create the app, keep Play App Signing on (the default), and upload the bundle to **Internal testing**.
4. Fill in **App content** with these answers:

| Form | Answer |
| --- | --- |
| Privacy policy | The hosted copy of `privacy.html` |
| Ads | No ads |
| App access | All features work without any sign-in |
| Content rating | Answer the questionnaire honestly. Nothing in the app is violent, sexual, gambling or user-generated |
| Target audience | 18 and over. Keeps the app out of the children's rules, and matches the brief: no red-light feature aimed at children |
| Data safety | No data collected. No data shared |
| Foreground service | Type: special use. Description and video: see below |
| Health apps | Google's text is unclear about every app having to answer. If asked, say it offers wellness features (a wind-down routine and screen comfort), no medical features, and reads no health data |

**Foreground service declaration.** Paste this:

> Light Tuner keeps a see-through color layer over the screen that follows the user's own wake time and bedtime, warming and dimming it through the evening. The layer has to stay in place while other apps are open, which is the whole point of the app. If Android stopped the service, the screen would flash back to full brightness and blue light in the middle of the evening. The user starts it with the switch in the app, and can stop it at any time from the notification, the Quick Settings tile or the widget.

Google also wants a short video. Record it on your phone: open the app, tap the circle, allow "Display over other apps", come back, open another app to show the tint staying, then pull down the notification and tap Off.

5. Run a **Closed test** with 12 people for 14 days, then apply for production.

## Apple App Store

**Cost:** US$99 a year for the Apple Developer Program. You can join from the Apple Developer app on an iPhone with Face ID or Touch ID and two-step sign-in. Individuals photograph a government ID. The App Store lists your legal name as the seller.

**No Mac needed.** Apple's build tools only run on a Mac, but GitHub lends one by the minute:

- Free for public projects.
- For private projects, a free GitHub account includes US$12 of build time a month. Mac time costs US$0.062 a minute, so about 190 minutes.
- One iPhone build and test run should take roughly 10 to 15 minutes, about US$0.60 to US$0.90. That is my estimate, not yet measured.

1. Put the project on GitHub as a **private** project. I'll ask before doing this, because it is the first time the code would leave this PC.
2. The **iPhone** workflow then builds the iPhone app and runs its tests on a simulated iPhone, whenever something it uses changes. The **Android** workflow runs the Android tests on every change. Neither needs an Apple account.
3. After joining Apple's program:
   - In App Store Connect, create the app with the bundle ID.
   - Under Users and Access, Integrations, make an **App Store Connect API key**.
   - In the GitHub project's settings, add four secrets: `APPLE_TEAM_ID`, `ASC_KEY_ID`, `ASC_ISSUER_ID` and `ASC_KEY_P8`.
4. Run the **TestFlight** workflow from the Actions tab, then install the app on your iPhone through the TestFlight app.
5. Fill in the listing from `app-store/listing.md`, add the screenshots, and send it for review.

**Review risk:**
- Apple's rule 4.2 rejects apps that are mostly a repackaged website. Light Tuner's main screen is a web page built into the app. It also has widgets, a Control Center button, Siri phrases, a Shortcuts action, notifications and the flashlight, which together should count as a real app. Still, Apple may disagree.
- If it does, the fix is to rebuild the main screen in Apple's own SwiftUI, about a day's work.

## What has and has not been checked

- **Android:** builds cleanly, and the release bundle is about 215 KB. 67 tests pass on simulated Android 9, 13 and 15. Not yet run on a real phone or the Android emulator.
- **iPhone:** the Swift code has not been compiled. This PC cannot run Apple's tools, so the iPhone workflow is its first real build.
  - What is tested here: the engine file it runs (76 engine tests), the page's iPhone bridge (browser tests), the project file's structure, and every user-facing string.
  - Expect a few small compile fixes on the first run.
