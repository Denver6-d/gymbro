# Gymbro

**A local-first strength-training tracker for Android: plan programs, log every set, and see your progress. Fully bilingual in English and Arabic.**

**[Download the Android app (APK)](https://github.com/Denver6-d/gymbro/releases/latest)** · Android 7.0 or newer

![React Native](https://img.shields.io/badge/React_Native-0.88-61DAFB?logo=react&logoColor=white)
![Expo SDK 58](https://img.shields.io/badge/Expo_SDK-58-000020?logo=expo&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178C6?logo=typescript&logoColor=white)
![SQLite](https://img.shields.io/badge/SQLite-local--first-003B57?logo=sqlite&logoColor=white)
![Tests](https://img.shields.io/badge/unit_tests-196_passing-2EA44F)

---

## Overview

Gymbro replaces the paper notebook and scattered phone notes that many lifters use. It is built for people who do resistance training and bodybuilding. They can build their own training programs, log workouts quickly on the gym floor, and understand how their strength and training volume change over time.

Everything is stored **on the device**. The app needs no account and no network connection.

## Features

- **Workout tracking**: start a workout from today's planned day or from an empty session. Log weight × reps per set and add exercises mid-session. The active workout survives app restarts, and the screen stays awake while you train.
- **Program planning**: create programs with training and rest days, pick exercises for each day, and reorder days by drag and drop. A "today" card shows the planned session.
- **Exercise library**: 259 built-in exercises, each with English and Arabic names and instructions, primary/secondary muscles, equipment, movement type, and difficulty. You can search, filter, mark favourites, and add custom exercises.
- **Nutrition and macros**: daily calorie and macro targets (protein, fat, carbs) calculated from your profile and goal (maintain / bulk / cut).
- **Progress charts**: per-exercise progress lines, weekly volume charts, a training calendar heatmap, and volume per muscle group with a muscle map.
- **Personal records**: detected automatically from logged sets, with a haptic + animated celebration when a new record is set.
- **Rest timer**: a progress-ring timer that is saved as an end time, so it stays correct across app restarts. It can also send a notification when rest is over.
- **First-run onboarding**: a welcome screen, profile setup, and a **guided spotlight tour** of the main tabs.
- **Daily greeting**: a personal greeting on the home screen that can be turned off in settings.
- **Arabic / English with full RTL**: every screen is translated and mirrors correctly in Arabic, using the Cairo font.
- **Haptics and animations**: short, purposeful motion. All animations respect the system **Reduce Motion** setting.
- **Reminders and data export**: scheduled workout reminders, and CSV export of workouts and sets.
- **Local-first**: all data lives in SQLite on the phone.

## Screenshots

<img src="docs/screenshots/gymbro-1.png" alt="Gymbro screenshot 1" width="100%">

<img src="docs/screenshots/gymbro-2.png" alt="Gymbro screenshot 2" width="100%">

## Tech stack

| Area | Choice |
|---|---|
| Framework | React Native 0.88, React 19, Expo SDK 58 |
| Navigation | Expo Router (file-based routes in `src/app/`) |
| Language | TypeScript (`strict`) |
| Storage | `expo-sqlite` with versioned migrations |
| i18n | i18next + react-i18next, `expo-localization` |
| Motion | react-native-reanimated, react-native-gesture-handler, react-native-svg |
| Device | expo-haptics, expo-notifications, expo-keep-awake, expo-sharing, expo-image-picker |
| Builds | EAS Build (Android APK) |

## Architecture

```
mobile/
├── src/
│   ├── app/        # Screens (Expo Router): tabs, workout session, programs, exercises, settings…
│   ├── domain/     # Pure business logic: volume, records, analytics, nutrition, rest timer, programs
│   ├── data/       # Repository interfaces + SQLite implementations
│   ├── db/         # SQLite client, versioned migrations, seed exercise library
│   ├── state/      # React contexts and hooks (active workout, settings, write queues)
│   ├── ui/         # Design system: theme tokens, shared components, charts, tour, onboarding
│   ├── i18n/       # English & Arabic strings, locale context, number/date formatting
│   └── platform/   # Notifications, reminders, file sharing
├── plugins/        # Expo config plugin (exact alarms)
├── tests/          # Unit tests (Node's built-in test runner)
└── app.json, eas.json
```

**Local-first data layer.** Screens never use SQL directly. They go through repositories (`src/data`), which wrap SQLite. Every table uses device-generated UUIDs, `created_at` / `updated_at` timestamps, and soft deletes (`deleted_at`), so the schema is ready for future sync. Writes run one transaction at a time through an app-wide queue.

**Versioned migrations.** The schema version is stored in `PRAGMA user_version`. Each migration runs inside a transaction, and a migration that has shipped is never edited; changes always go into a new one (currently v1–v17). The exercise library grew through its own migrations (one per muscle group). These use `INSERT OR IGNORE` with stable ids, so they never duplicate rows or overwrite user changes such as favourites.

**Domain logic separated from UI.** Calculations (volume, records, nutrition targets, analytics, tour geometry, drag/reorder models) are plain TypeScript with no React Native imports, so they can be unit-tested in Node.

**Design system.** `src/ui/theme.ts` holds colour, type, spacing, and radius tokens. Shared components (`Button`, `Card`, `TextField`, `BottomSheet`, `SegmentedControl`, `ProgressRing`, charts, …) keep screens consistent.

**i18n and RTL.** All strings live in `src/i18n/en.ts` and `src/i18n/ar.ts`. Layouts use start/end instead of left/right. Components that need physical coordinates handle RTL explicitly, such as the toggle, the drag-to-reorder list, and the tour spotlight.

## Engineering highlights

- **196 unit tests, all passing.** They run on Node's built-in test runner with native TypeScript stripping, so no test framework is installed.
- **Strict type-checking**: `npx tsc --noEmit` passes with no errors.
- **Code-review workflow**: changes are made in small steps, and each one goes through a dedicated read-only review step before merging that checks calculations, input handling, persistence, and navigation.
- **Migrations that preserve user data**: for example, exercises removed from the library are hidden only if they were never used, so past workouts and programs keep working. Profile data was moved into its own table without loss.
- **Accessibility**: all motion honours Reduce Motion, and this is enforced by tests.
- **RTL-correct spotlight tour**: tour targets are measured in physical window coordinates and the overlay is pinned to LTR. The spotlight lands on the correct (mirrored) tab in Arabic, and this is covered by a dedicated test.

## Getting started

### Prerequisites

- Node.js 22.18+ (the test runner relies on native TypeScript stripping and `module.registerHooks`)
- An Android phone with **Expo Go** that supports SDK 58, or an Android emulator

### Install and run

```bash
git clone https://github.com/Denver6-d/gymbro.git
cd gymbro/mobile
npm install
npx expo start        # scan the QR code with Expo Go
```

### Tests and type-check

```bash
npm test
npx tsc --noEmit
```

### Build an APK with EAS

```bash
npx eas-cli@latest login
npx eas-cli@latest build --platform android --profile preview
```

`eas.json` defines `preview` and `production` profiles. Both produce an installable APK. No secrets are stored in the repository: signing credentials are managed by EAS.

## Roadmap

- Cloud accounts and sync across devices (the schema is already sync-ready)
- Subscriptions
- Google Play Store release

---

## ملخص بالعربية

**Gymbro** تطبيق أندرويد لتتبع تمارين المقاومة، يعمل بالكامل على الجهاز دون حساب أو إنترنت. يتيح لك إنشاء برامج تدريبية وتسجيل كل مجموعة (الوزن × التكرارات). يحتوي على مكتبة من 259 تمريناً، ويحسب السعرات والماكروز، ويعرض رسوماً بيانية للتطور، ويكتشف الأرقام القياسية تلقائياً. فيه أيضاً مؤقت راحة وجولة تعريفية للمستخدم الجديد. التطبيق يدعم العربية والإنجليزية مع اتجاه RTL كامل.

بُني بـ React Native وExpo SDK 58 وTypeScript وSQLite. فيه 196 اختباراً ناجحاً، وترحيلات قاعدة البيانات فيه تحافظ على بيانات المستخدم.

## License

MIT — see LICENSE.
