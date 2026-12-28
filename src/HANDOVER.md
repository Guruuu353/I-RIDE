# I RIDE handover (Yobby Technology, confidential)

## Run it
`npm install`, then `npx expo start -c`. Website: `npm run web:build` (output in `dist`). APK: `.github/workflows/apk.yml`.

## Backend (Supabase)
- Run `supabase/setup.sql` in the SQL editor. It is safe to run again. (It is generated from `supabase/migrations`.)
- Keys: `public/config.js` (website) or `EXPO_PUBLIC_SUPABASE_URL` / `_ANON_KEY` (app). Never put the service role key in either.
- Auth: set Site URL and Redirect URLs (website address, `iride://**`), configure Google and your own SMTP.
- M-Pesa: see README. Admin: set `profiles.is_admin = true`.

## Layout
`app` screens · `components` shared UI · `lib` helpers · `supabase` database and server functions.

## Status
Built, type-checked and web build passing. Not fully tested on devices.
Missing: push notifications, video and live streaming, profile pictures, background tracking, offline mode, crash detection, media studio, automated tests.
Location sharing, recording and live need their screen kept open.
Public launch needs: device testing, a security review, lawyer-checked terms and privacy policy, paid map tiles.
The README feature table is out of date; use this file.
