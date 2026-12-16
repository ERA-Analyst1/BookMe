# 📖 Book Me

**Speak your days. We'll write your book.**

Book Me is a voice-journaling mobile app (React Native / Expo). You record journal entries by voice,
Book Me transcribes them, stores everything privately in your account, and an AI ghostwriter rewrites
your entries into the chapters of a book, in the style you choose:

| Style | Feel |
| --- | --- |
| Puranic (Sanskrit) | Epic, devotional tale told by a sage, in *Adhyāyas* |
| Quranic-inspired | Short, rhythmic, numbered verses reflecting on signs, patience and mercy |
| Biblical | King James cadence: numbered verses and parables |
| Modern Novel | Contemporary literary fiction with scenes and dialogue |
| Memoir | Warm, honest first-person reflection |

> The scriptural styles are *literary inspirations* only. The writer prompt tells the model never to quote or
> invent real scripture and never to present the book as religious text.

Read your book in the app and export it as **PDF** or **EPUB**.

## How it works

```mermaid
flowchart LR
  A[Record voice] --> B[Upload audio<br/>Supabase Storage]
  B --> C[Edge Function: transcribe<br/>Groq Whisper]
  C --> D[(entries.transcript)]
  D --> E[Create book:<br/>pick entries + style]
  E --> F[Edge Function: write-chapter<br/>Groq Llama]
  F --> G[(chapters)]
  G --> H[Reader + PDF / EPUB export]
```

- **App**: Expo SDK 58, Expo Router, `expo-audio` (recording), `expo-print` (PDF), `jszip` (EPUB), `expo-sharing`.
- **Backend**: Supabase Auth (email + password), Postgres with Row Level Security, private Storage bucket `audio`.
- **AI**: Supabase Edge Functions call Groq's free tier (OpenAI-compatible API). The AI key lives only in
  Edge Function secrets and is **never shipped to the app**. Provider and models are configurable.

### Project layout

```
src/app/                  Expo Router screens
  sign-in.tsx             Email/password auth
  (tabs)/index.tsx        Journal (list of voice entries)
  (tabs)/books.tsx        Your books
  (tabs)/account.tsx      Account / sign out
  record.tsx              Voice recorder
  entry/[id].tsx          Entry detail: playback, transcript, retry
  book/new.tsx            Create a book: title, style, entries
  book/[id].tsx           Reader + export + rewrite
src/lib/                  Supabase client, data API, styles, PDF/EPUB export
supabase/migrations/      Database schema, RLS policies, storage bucket + policies
supabase/functions/       Edge Functions: transcribe, write-chapter (Deno)
```

## Setup

### 1. Prerequisites

- Node.js 20+ and npm
- A free [Supabase](https://supabase.com) project
- The [Supabase CLI](https://supabase.com/docs/guides/cli) (`npm i -g supabase` or `npx supabase`)
- A free [Groq API key](https://console.groq.com/keys)
- The Expo Go app on your phone, or an Android/iOS emulator

### 2. Install

```bash
npm install
```

### 3. Create the database

```bash
npx supabase login
npx supabase link --project-ref <your-project-ref>
npx supabase db push            # applies supabase/migrations (tables, RLS, audio bucket)
```

For the MVP, sign-up is instant. To require email confirmation, enable **Auth → Providers → Email →
Confirm email** in the Supabase dashboard.

### 4. Configure the AI key and deploy the Edge Functions

```bash
cp supabase/functions/.env.example supabase/functions/.env
# edit supabase/functions/.env and set AI_API_KEY=gsk_...
npx supabase secrets set --env-file supabase/functions/.env
npx supabase functions deploy transcribe
npx supabase functions deploy write-chapter
```

Optional settings (defaults shown):

| Secret | Default |
| --- | --- |
| `AI_API_KEY` (or `GROQ_API_KEY`) | *required* |
| `AI_BASE_URL` | `https://api.groq.com/openai/v1` |
| `AI_TRANSCRIBE_MODEL` | `whisper-large-v3` |
| `AI_WRITER_MODEL` | `llama-3.3-70b-versatile` |

Any OpenAI-compatible provider works by changing `AI_BASE_URL` and the model names.

### 5. Configure the app

```bash
cp .env.example .env
```

Set the values from **Supabase dashboard → Project Settings → API**:

```
EXPO_PUBLIC_SUPABASE_URL=https://<project-ref>.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=<anon / publishable key>
```

These are public values; your data is protected by RLS. Never put the Groq key or the Supabase
service-role key in `.env`.

### 6. Run

```bash
npx expo start
```

Scan the QR code with Expo Go (Android) or the Camera app (iOS). Press `a` / `i` for an emulator.

### 7. Build an installable Android APK

The Supabase URL and anon key are baked into the app at build time. An APK built without them
opens on a "Backend not configured" screen.

**GitHub Actions (no local Android SDK needed):** add the repository secrets
`EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY`. Then run the **Android APK**
workflow from the Actions tab, or push to `main`. Download `app-release.apk` from the run's
`BookMe-apk` artifact.

**EAS (Expo cloud):** `npx eas-cli login`, then `npx eas-cli build -p android --profile preview`.

**Locally** (needs JDK 17 and the Android SDK/NDK):
`npx expo prebuild --platform android`, then `cd android && ./gradlew assembleRelease`.

The release APK is signed with the debug keystore, so it is fine for sideloading but not for
the Play Store. Use `--profile production` with EAS for a store build.

## Using Book Me

1. Create an account and sign in.
2. **Journal → Record entry**: talk about your day, stop, then **Save & transcribe**.
3. **Books → Create a book**: enter a title, pick a style, select entries (chapters follow the order the
   entries were recorded), then **Write my book**. Each entry becomes one chapter.
4. Read it in the app, **Export PDF** / **Export EPUB** to share or save, or **Rewrite all chapters** to try again.

## Local development with the Supabase CLI (optional)

```bash
npx supabase start                       # local Postgres/Auth/Storage (needs Docker)
npx supabase functions serve --env-file supabase/functions/.env
```

Point `EXPO_PUBLIC_SUPABASE_URL` at your machine's LAN IP (for example `http://192.168.1.10:54321`) so a
phone can reach it, and use the local anon key printed by `supabase start`.

## Scripts

| Command | What it does |
| --- | --- |
| `npm start` | Start the Expo dev server |
| `npm run typecheck` | TypeScript check of the app |
| `npm run lint` | ESLint (Expo config) |
| `npx deno check supabase/functions/*/index.ts` | Type-check the Edge Functions |

## Data & privacy

- Each user's rows (`entries`, `books`, `book_entries`, `chapters`) are protected by RLS: `user_id = auth.uid()`.
- Audio is stored in the private `audio` bucket under `<user_id>/…`; storage policies restrict each folder to its owner.
- Edge Functions forward the caller's JWT, so they also run under RLS.
- Audio is sent to the configured AI provider (Groq by default) for transcription, and transcripts are sent
  for chapter writing.

## Limits (MVP)

- Groq free tier: audio files up to 25 MB per request (roughly 25+ minutes with the default recording preset)
  and rate limits per minute/day.
- Chapters are written one entry at a time to stay within Edge Function time limits.
- Free for everyone, with no payments.
