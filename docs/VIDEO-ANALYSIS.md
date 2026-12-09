# What the video shows, and how this project covers it

**Source:** ~35-minute TikTok screen recording (@ujuzikidigitali), 2,123 one-per-second frames + Swahili transcript (TurboScribe). The transcript stops at the 30-minute mark (free-tier limit); the last ~5 minutes were read from the frames. Frames reviewed: every 10th second, 60 extra high-change moments, and zoomed frames of the prompt document (~270 distinct screens). The audio file itself was not re-transcribed.

## Timeline
| Time | What happens |
|---|---|
| 0:00–1:10 | Same long prompt pasted into **ChatGPT (Codex "GPT-6.1 Sol")** and **Claude Code (Opus 5.5)** — Flutter, admin + customer apps, Snippe payments, Supabase/R2, GitHub-Actions APK, CLIs for Cloudflare/Firebase/Supabase/Neon/Convex connected |
| 1:10–3:00 | Both build in parallel. Claude finishes first (≈20 min); ChatGPT keeps going and hits its **weekly limit at ~93% after ~50 min**, so he uses a free reset. Claude used ~60% of its session / 27% weekly |
| 3:00–4:00 | Meanwhile he generates food photos with ChatGPT, and shows his own fine-tuned **Swahili Whisper** dictation |
| 4:00–5:40 | APKs on the phone: `wyb-admin`, `wyb-staff`, `wyb-client`, `wyb-customer` (Claude's = first pair, ChatGPT's = second) |
| 5:40–18:00 | **Claude's build** (orange/cream, dark mode): admin login → orders/menu/team/messages/settings → service-area tree → add meal → customer onboarding popup → order flow (qty, "nisivyovihitaji", delivery/pickup, ward, payment phone, summary, **real M-Pesa USSD push**) → admin sees order → assigns courier (Emma) → courier app (Nimefika/Delivered) → customer notifications timeline |
| 18:00–31:00 | **ChatGPT's build**: bottom-tab admin (Oda/Menyu/Wasambazaji/Zaidi), courier stats Leo/Wiki/Mwezi, onboarding slides editor, menu with drinks tab, 3-slide onboarding + region/district, trending, voice + AI search, drinks add-ons, real payment, order detail sheet (Anza kuandaa / Mpe msambazaji / Sitisha), courier app, chat |
| 31:00–35:00 | Final comparison; customer notifications; ChatGPT app caching/voice, then back to the Claude/ChatGPT usage screens |

## The prompt's requirements (read from the frames) → where they live here
| Requirement | Implemented in |
|---|---|
| Admin logs in, posts meals, receives orders, registers delivery people (name+phone), assigns them; courier notified "kuna order mpya" | `app/(admin)/*`, `StaffEditor`, `CourierPicker`, SQL `assign_courier` (+ notification) |
| Courier takes order, Delivered → admin sees it, courier becomes free; admin can give several orders in one area | `app/(courier)/active.tsx`, status flow `on_the_way → arrived → delivered`; load shown in picker |
| Short admin-controlled onboarding: choose region and district | `app/onboarding.tsx`, `admin/slides.tsx`, `admin/areas.tsx` |
| Client feed with "Weka oda"; **nafuata mwenyewe / niletewe**; delivery fee 1000 default, editable per location in admin | `OrderFlow`, `service_areas.delivery_fee` |
| Star ("Mpya") + best meals ranked at top; trending icon with most-ordered | `isNew()` badge, `app/trending.tsx` (`order_count`) |
| Pop-ups instead of long forms; drinks/extras alongside the meal (admin-managed); exceptions "nisivyovihitaji" | `Sheet`, drinks tab in `menu.tsx`, ingredient chips |
| Ward choice per order; success page "Order yako imepokelewa"; notification icon (top right) + thank-you message | `OrderFlow`, `notifications.tsx` |
| Search by typing and **by speaking**; **AI semantic search**; breakfast/lunch/dinner filter | `home.tsx`, `Voice.tsx`, `ai-search`, `transcribe` |
| Floating **"Uliza"** button → AI answers about services/menu, suggests meals, controlled in admin | `Assistant.tsx`, `ai-assist`, `admin/settings.tsx` |
| Order history, ratings | history ✓ · ratings ✗ (not built) |
| **Snippe** payments | `create-payment`, `payment-webhook` |
| Device caching; backend + object storage; compressed WebP images; "verify every requirement before saying Done" | `expo-image` disk cache; Supabase + Storage; WebP resize in `uploadImage()`; the test suites below |
| APK via GitHub Actions | `.github/workflows/android-apk.yml` |
| Flexible layouts for any screen, Android + iPhone | `Page`, `Sheet` (max-width on tablets, safe areas, keyboard avoidance) |

## Observations (my reading; the transcript is machine-generated Swahili)
* **Claude's run** finished first and cost less quota; its customer app felt faster (images load quickly, dark mode clean) and showed real payments working first try.
* **ChatGPT's run** was slower and consumed 93% of a weekly allowance; its customer app had the richer feature list (onboarding slides, trending, voice, drinks) but the presenter noted **image caching failed** and voice recording had rough edges.
* Both ended with a working M-Pesa USSD payment and the same three-role architecture; the differences were speed, quota cost, caching, and polish.

## What this project takes from each
Claude's build: calm admin, service-area tree, clean dark mode, fast images. ChatGPT's build: onboarding slides, trending, drinks add-ons, voice + semantic search, order detail sheet with "Sitisha oda", courier stats. Fixes for the problems seen: disk-cached images (`expo-image`), server-side totals and payment verification, tests that exercise every role end-to-end.

## Verification done in this environment
* Metro bundles for **web and Android (Hermes)** succeed; strict `tsc` clean.
* Real browser (Chromium) walk-through, zero console errors: onboarding → sign-up → 3-step order → payment → tracking → admin cooks + assigns → courier arrives + delivers → customer notifications; also menu edit, courier registration, service areas.
* Database: 46 adversarial security checks on a real PostgreSQL 16; the app's Supabase client run against real PostgREST (33 checks).
* **Not possible here, so untested:** building the APK/IPA (no Android SDK / Apple tooling), live Snippe/OpenAI/push calls, a physical device, real Supabase Auth/Realtime (stand-ins used for auth in tests).
