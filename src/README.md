# I RIDE — Yobby Technology (private and confidential)

## Stack
Expo (React Native + web) for one codebase: Android APK, PWA, later iOS. Supabase for auth, database, storage and realtime.

## Setup
1. `npx create-expo-app@latest iride-app`, then delete its `app` / `src` folders and copy these files in.
2. `npx expo install expo-router expo-location react-native-webview @supabase/supabase-js @react-native-async-storage/async-storage react-native-url-polyfill @expo/vector-icons`
3. Create a Supabase project, run `001_core.sql`, then `002_social.sql` and `003_market.sql`, from `supabase/migrations/`.
4. `.env`: `EXPO_PUBLIC_SUPABASE_URL=` and `EXPO_PUBLIC_SUPABASE_ANON_KEY=`
5. `npx expo start` · APK: `npx eas-cli build -p android --profile apk` · PWA: set `"web":{"output":"static"}` in app.json, `npx expo export -p web`
6. Add `public/icon-192.png` and `icon-512.png`. Make your first admin in the SQL editor: set `profiles.is_admin = true`.

## Feature status (your sections A–O)
| Feature | Database | Screen |
|---|---|---|
| Feed, likes | done | basic |
| Comments, follows | done | basic |
| Blocks, reports | done | block only |
| Map, fuel, tap-to-navigate | done | basic (shops layer to add) |
| Trips, invites, live sharing | done | basic (sharing while the trip screen is open) |
| Marketplace, shop onboarding, admin approval | done | basic (no photos yet) |
| Garage, service log, tickets | done | basic |
| Profiles, rider search | basic fields | basic (no photos yet) |
| Clubs, discussions, reviews, messages, notifications, SOS | next migration | to build |
| Ride recording, camera, Media Studio, live video, payments, admin panel | — | to build |

## Fixes to the original plan
- **Screen-off tracking:** a PWA cannot do it reliably. Ride recording and live GPS belong in the APK.
- **Public location:** blurred to about 1 km and expires within 2 hours, to protect riders from stalking and bike theft.
- **Speed:** keep top speed private; no speed leaderboards.
- **SOS:** free for everyone. Safety should not be paywalled.
- **Video cost:** use a managed service (e.g. LiveKit or Mux) and limit minutes by plan.
- **Offline:** cache routes and queue ride points; riders lose signal on tours.

## Plans (starting prices to test with riders)
| | Free | Gold ~KES 299/mo | Platinum ~KES 699/mo |
|---|---|---|---|
| Social, map, SOS | yes | yes | yes |
| Trips you can host | 2 a month | unlimited | unlimited |
| Ride history | 30 days | full | full + analytics |
| Live video | watch | limited | longer |
| Listings | 3 | 15 | unlimited + boost |

Trip and listing limits are enforced; other plan benefits are not built yet. Payments: M-Pesa (Daraja) locally, Paystack or Stripe (via a supported entity) elsewhere, confirmed by server webhooks only. Google Play generally requires Play Billing for digital subscriptions.

## Order of work
1. Profiles, comments, follows. 2. Trips and live sharing. 3. Shops, marketplace, admin. 4. Payments. 5. Clubs, chat, notifications, video. Add machine learning only once there is real usage data.

## Rider guide (draft)
Create an account → open Ride map → allow location → tap a fuel station or any point → Navigate.

## Terms and privacy (draft, needs a lawyer)
Ride lawfully and never use the phone while moving. Location is shared only when you choose. No abusive, stolen or unsafe listings. SOS does not replace emergency services. You can ask to export or delete your data. Kenya's Data Protection Act 2019 applies; check ODPC registration.

## M-Pesa setup
1. Run `004_plans.sql`.
2. `npx supabase secrets set MPESA_BASE=https://sandbox.safaricom.co.ke MPESA_KEY=... MPESA_SECRET=... MPESA_SHORTCODE=... MPESA_PASSKEY=... MPESA_CALLBACK_SECRET=<long random text>`
3. `npx supabase functions deploy mpesa-pay`, `npx supabase functions deploy mpesa-recheck` and `npx supabase functions deploy mpesa-callback --no-verify-jwt`
4. Test in the sandbox before using live credentials.

Trip and listing limits are now enforced. Still to do: receipts, and refunds.

## Live video (LiveKit)
Create a project at livekit.io, then:
`npx supabase secrets set LIVEKIT_URL=wss://... LIVEKIT_API_KEY=... LIVEKIT_API_SECRET=...`
`npx supabase functions deploy live-token`
Streams are not recorded. Watch the usage limits and price of your LiveKit plan.
