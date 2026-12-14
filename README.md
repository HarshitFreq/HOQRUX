# limon — Film, Series & Anime Tracker

A minimal, low-glare dark-mode app for tracking movies, TV series, and anime, plus discovering what to watch next.

Built to stay calm and clutter-free—no social feeds, no ads, no noise. Log episodes, manage watchlists, follow upcoming episode air dates for the shows you're watching, and keep private notes for yourself.

Works on iOS, Android, and the web (as an installable PWA).

---

## What it does

- **Now**: Your personal home feed with **Release Radar** for tracked shows, your **Queue**, **Top 10 Charts** (Global, Regional, and streaming platforms), **Today's Pick**, and **More like...** recommendations.
- **Explore**: Search films, series, and anime, or browse with the **Filters** sheet (Category, Genre, Sort, Streaming service, Decade, Runtime, and Minimum rating).
- **Title Details**: View overview, cast, franchise timelines, streaming availability, personal ratings, private notes, and episode-by-episode progress tracking.
- **Watchlists**: Organize titles into Watching, Want to Watch, Completed, or custom lists.
- **Profile & Settings**: View your **Diary**, **Stats** (watch time, favorites, top genres), switch custom **App Icons** (`Obsidian`, `Alabaster`, `Chrome`, `Limon`), and toggle Spoiler-Free mode or Release Radar alerts.
- **Local-first with optional sync**: Everything saves locally on your device right away, and syncs to Supabase in the background if you sign in.

---

## Stack

- **App**: React Native 0.88 + Expo SDK 58 + Expo Router
- **Language**: TypeScript
- **Local storage**: AsyncStorage
- **Cloud sync & auth**: Supabase (Postgres + RLS)
- **Movie, TV & anime data**: TMDB API + AniList

---

## Folder layout

```text
src/
├── app/                 # Screens and tabs (Now, Explore, Watchlists, Profile, Radar, List, Title)
│   ├── (tabs)/          # Main bottom/floating tab screens
│   └── title/[id].tsx   # Title details, episode tracker, ratings & notes
├── components/          # Shared UI components & modals
├── context/             # Auth, tracking, quick actions & alerts state
├── services/            # TMDB/AniList clients, Release Radar, local storage, Supabase sync & schema.sql
└── theme/               # Colors and typography (Plus Jakarta Sans, Grand Hotel, Asimovian)
```

---

## Running it locally

You'll need Node.js 18+ and a free TMDB API key. Supabase is optional (only needed if you want cloud sync across devices).

1. Clone the repo and install packages:
   ```bash
   git clone https://github.com/HarshitFreq/HOQRUX.git
   cd HOQRUX
   npm install
   ```

2. Set up your `.env` file:
   ```bash
   cp .env.example .env
   ```
   Add your keys:
   ```env
   EXPO_PUBLIC_TMDB_API_KEY=your_tmdb_api_key
   EXPO_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
   EXPO_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key
   ```

3. *(Optional)* If you're using Supabase for sync, run `src/services/db/schema.sql` in the Supabase SQL Editor to set up the `profiles`, `user_tracking`, `user_watchlists`, and `user_history` tables.

4. Start Expo:
   ```bash
   npx expo start
   ```
   From there you can open it on Android, iOS, or press `w` for web.

---

## Useful commands

```bash
npx tsc --noEmit          # Typecheck
npx expo lint             # Lint
npx expo start --web      # Run web / PWA locally
```

---

## License

MIT
