---
type: Playbook
title: Google Play declarations
description: "Answers for Play Console App content: Ads, Advertising ID, Data safety (with the Play Console CSV export), Target audience."
tags: [store, google-play, privacy, ads, data-safety]
status: draft
stale_after: "2027-05-28"
generated:
  by: claude-code/claude-opus-5-5
  at: "2026-11-30"
---

# Where

Play Console → Numberwright → **Policy → App content**. Google checks these answers against the app's behavior, its SDKs and the [privacy policy](/store/privacy-policy.md). Missing or wrong answers can block releases.

These answers are based on what the app and the Google Mobile Ads SDK do as of the AdMob release (react-native-google-mobile-ads 17.4.0). **Check the Data safety answers against Google's own data disclosure guidance for the Google Mobile Ads SDK.** It's the authoritative list and changes between SDK versions. Review this page again by the `stale_after` date or after any SDK upgrade.

# 1. Ads

* Does your app contain ads? **Yes.** This adds the "Contains ads" label to the store listing.

# 2. Advertising ID

The APK includes `com.google.android.gms.permission.AD_ID`, added by the AdMob SDK.

* Does your app use advertising ID? **Yes.**
* Purposes: **Advertising or marketing**, **Analytics**, **Fraud prevention, security, and compliance**.

# 3. Data safety

**The submitted answers are in [google-play-data-safety.csv](/store/google-play-data-safety.csv).** It's the Play Console export, and it's the source of truth. To change the form, edit the CSV, import it in Play Console (**Data safety → Import from CSV**), then export again and commit the export so the repo matches what Google has. The `Response value` column holds the answers (`true`/`false`, a URL, or empty for options not selected). Don't rename the machine-readable ID columns, or the import fails.

The app itself sends no data: game stats and settings never leave the device (see [Persistence](/architecture/persistence.md)). Everything declared comes from the AdMob SDK.

## Overview questions

| Question | Answer |
| --- | --- |
| Does your app collect or share any of the required user data types? | Yes |
| Is all of the user data collected by your app encrypted in transit? | Yes, the SDK uses HTTPS |
| Account creation methods | My app does not allow users to create an account |
| Can users log in with accounts created outside the app? | No |
| Do you provide a way for users to request that their data is deleted? | Yes |
| Delete data URL | https://www.justtell.co/privacy#deleting-your-data (the "Deleting your data" paragraph in section 5) |
| Independent security review | Not claimed |

## Data types

Every type below is **collected**, **not processed ephemerally** and **required** (players can't turn collection off, even though EEA, UK and Swiss players can refuse personalized ads; see [Consent](/ads/consent.md)).

| Data type (Play category) | Shared | Collected for | Shared for |
| --- | --- | --- | --- |
| Device or other IDs (advertising ID) | Yes | Advertising or marketing, Analytics, Fraud prevention | Advertising or marketing, Analytics, Fraud prevention |
| App activity: App interactions (ads viewed, tapped) | Yes | Advertising or marketing, Analytics | Advertising or marketing, Analytics |
| Location: Approximate location (from IP address) | Yes | Advertising or marketing, Analytics, Fraud prevention | Advertising or marketing, Analytics, Fraud prevention |
| App info and performance: Crash logs | No | Analytics, Fraud prevention | — |
| App info and performance: Diagnostics | No | Analytics, Fraud prevention | — |

"Fraud prevention" is short for Play's "Fraud prevention, security, and compliance". App functionality, Personalization, Developer communications and Account management are left unselected: the game works without this data, and "Personalization" in Play means customizing the app itself.

## When to update

Re-check the form, and the CSV, when the ads SDK is upgraded, when another SDK that collects data is added, or if accounts, sign-in or online features are added. Compare against Google's data disclosure guidance for the Google Mobile Ads SDK.

# 4. Target audience and content

* Target age groups: **16–17 and 18+ only.** This matches the privacy policy, which says JustTell's services aren't directed at children under 16.
* Selecting younger age groups brings in Google Play's Families policy. That needs Families-certified ad settings (child-directed ad requests) and different policy text, so it's a separate project.

# 5. Other App content items

* **Privacy policy URL:** https://www.justtell.co/privacy
* **Data deletion:** the same answer as Data safety, by email.
* **Content rating questionnaire:** a puzzle game with no violence, user content, gambling or purchases. Answer it honestly. Ads appear in the rating summary.
