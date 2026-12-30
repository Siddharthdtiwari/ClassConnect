# Tuition Hub App

The mobile app for Tuition Hub Education Center (Marol, Andheri East, Mumbai), built with [Expo](https://expo.dev) and React Native.

- **Students:** dashboard, fees, attendance, scores, leaderboard, timetable, study material, syllabus, profile.
- **Faculty (teachers, admins, owner):** students, batches, attendance, fees, tests, reports, timetable, syllabus, study material, teachers.
- Same colours and fonts as the Tuition Hub website and the web portal (`/login`).

## Backend

| Env variable | Default | Used for |
| --- | --- | --- |
| `EXPO_PUBLIC_TUITIONHUB_API_URL` | `https://tuitionhub.vercel.app/api/v1` | Login and all school data (the Tuition Hub server, in this repository) |
| `EXPO_PUBLIC_SOLUTIONS_API_URL` | `https://classconnect.madebygrads.me/api` | The Solutions tab (the shared solutions library) |

Both are optional. To use a local server, copy `.env.example` to `.env` and change the addresses.

## Run it

```bash
npm install
npx expo start
```

Open it in a development build, an Android emulator, an iOS simulator or Expo Go.

## Rules the server enforces (the app must follow them)

- Changing a password needs the current password (`currentPassword`), and the user is logged out afterwards.
- Photos and files are limited to 4 MB.
- Editing a student or switching them active/inactive is for admin and owner only. "Delete student" deactivates; records are kept.
- Other students' login IDs are not sent in leaderboards.

## Project structure

- `src/app/` screens (Expo Router): login at `index.tsx`, tabs under `(tabs)/`
- `src/api/client.ts` the API client (token stored securely)
- `src/context/` login and theme state
- `src/components/` shared glass cards, buttons and inputs
- `assets/images/` Tuition Hub logo, app icon, splash and Android icons
