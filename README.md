# WYB — Watch Your Back Restaurant (customer + admin + delivery app)

One Expo / React Native codebase → **Android APK and iPhone**. Three roles share the app and are routed by login:

| Role | Gets |
|---|---|
| **Customer** | Browse as guest, onboarding (slides → region/district), meals feed with Mpya badge, search by typing / **voice** / **AI (semantic)**, breakfast/lunch/dinner filter, trending, 3-step order sheet (qty + drinks + "nisivyovihitaji" → delivery/pickup + ward → pay), **mobile-money payment (USSD push)**, live order tracking, notifications, chat with support, dark mode, floating **"Uliza"** AI assistant |
| **Admin** | Orders board (Mpya → Jikoni → Tayari → Njiani → Zimefika), assign a free courier (a courier can hold several orders), menu manager (food + drinks, photo, price, ingredients that can be removed, meal times, per-region availability, on/off switch), courier registration with regions/districts + Leo / Wiki / Mwezi stats, customer chat inbox, **service areas** (regions → districts, delivery fee per district), extra admins scoped to a region, onboarding-slide editor, AI on/off |
| **Courier** | Assigned orders, call customer, **Nimefika → Delivered**, history with Leo/Wiki/Mwezi counts, chat with support |

Everything is in Swahili. Layouts are flexible (no fixed pixel sizes), respect notches/safe areas, centre on tablets and web, and use disk-cached images.

## 1 — Try it in 2 minutes (no backend)

```bash
npm install
npx expo start          # scan the QR code with Expo Go (Android/iPhone), or press w for web
```
Leave `.env` empty and the app runs in **demo mode** (data lives in memory):
admin `0672 062 020 / admin123` · courier `0615 062 013 / emma1234` · customer: sign up.
Payment is simulated; voice search needs the backend.

## 2 — Go live with Supabase (database, login, realtime, storage)

1. Create a project at supabase.com. In **Authentication → Providers → Email**: enable email, **turn OFF "Confirm email"** (phone numbers are mapped to hidden emails `255…@phone.wybrestaurant.app`).
2. SQL Editor → run `supabase/schema.sql`, then `supabase/seed.sql` (areas, slides, a demo menu — delete the demo menu rows before launch).
3. **Create your first admin** (Authentication → Users → Add user: email `255672062020@phone.wybrestaurant.app`, a password, *Auto-confirm*), then in the SQL editor:
   `update profiles set role='admin', full_name='Main Admin', phone='255672062020' where id = '<that user id>';`
   Leave `regions`/`districts` empty = admin of everywhere. All other staff are created from inside the app.
4. Copy `.env.example` → `.env` and fill the project URL + anon key.
5. Deploy the server functions:
   ```bash
   npm i -g supabase && supabase login && supabase link --project-ref <ref>
   cp supabase/.env.example supabase/.env   # fill it in
   supabase secrets set --env-file supabase/.env
   supabase functions deploy create-payment payment-webhook admin-create-user transcribe ai-search ai-assist push
   ```
6. **Push notifications**: Database → Webhooks → new webhook on table `notifications`, event `INSERT`, type *Supabase Edge Function* → `push`, add header `x-webhook-secret: <PUSH_WEBHOOK_SECRET>`. Needs a development/production build with an EAS `projectId` in `app.json` (`extra.eas.projectId`); Expo Go cannot receive remote push, in-app alerts still work.

### Payments (Snippe — the provider named in the video's prompt)
`create-payment` charges the **server-computed** order total through Snippe (`POST /v1/payments`, USSD push to the customer's phone). `payment-webhook` verifies Snippe's HMAC signature (`X-Webhook-Timestamp` + `X-Webhook-Signature`, 5-minute replay window), **re-fetches the payment from Snippe**, checks the amount, and only then marks the order paid. In the Snippe dashboard set the webhook URL to `https://<ref>.supabase.co/functions/v1/payment-webhook` and put its signing key in `SNIPPE_WEBHOOK_SECRET`.
> I built this from Snippe's public SDK sources (endpoint, headers, signature scheme, min TZS 500, `255…` phones). I could not call their live API, so do one real TZS 500 test payment in their sandbox before launch and compare the response fields in `supabase/functions/_shared/snippe.ts` (`pick()`). `PAYMENT_MODE=mock` lets you test the whole app flow first.

### Voice + AI
`transcribe` (speech → text), `ai-search` (semantic search) and `ai-assist` ("Uliza") call OpenAI by default. To use your own fine-tuned Swahili Whisper, point `TRANSCRIBE_URL` at any OpenAI-compatible `/v1/audio/transcriptions` endpoint. If the AI is down, search silently falls back to on-device synonym search.

## 3 — Build the APK
* **GitHub Actions (as in the video):** push this folder to a repo, add secrets `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY`, run **Actions → Build Android APK**. Download `wyb-android-apk`. (Debug-signed: fine for testing, not Play Store.)
* **EAS (Play Store / iPhone):** `npx eas build -p android --profile preview` (APK) · `--profile production` (AAB) · `-p ios` (needs an Apple Developer account; test with TestFlight).

## 4 — Tests (all runnable in this repo)
| Command | Checks |
|---|---|
| `npm run typecheck` | strict TypeScript, whole app |
| `npm test` | 25-step order lifecycle on the demo backend |
| `psql … -f supabase/schema.sql -f supabase/seed.sql -f supabase/tests/rls_test.sql` | **46 database security checks**: no price forging, no cross-customer reads, role escalation blocked, regional admins scoped, payments only via service role |
| `npm run test:supabase` | the app's real Supabase client code against PostgREST + the schema (33 checks) |
| `deno test supabase/functions/_shared` | payment-webhook signature, replay protection, status mapping |

## Security notes
Prices/totals are computed in the database; orders cannot be inserted or edited by clients; only the payment functions (service role) can mark an order paid; self-signups are always customers; staff are created only by admins via a function; storage uploads are admin-only; chat and notifications are private to their owner; the AI/voice functions are authenticated and rate-limited.

## Not included (on purpose)
Google sign-in (needs your Google Cloud OAuth setup), star ratings, the Cloudflare/Neon/Convex integrations from the video's prompt (Supabase covers database, auth, realtime and storage in one place; swap Storage for Cloudflare R2 inside `uploadImage()` in `src/api/supabase.ts` if you prefer).
