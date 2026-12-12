# Penny, the iPhone app (Expo SDK 58)

- Expo changes fast: read the docs for the installed SDK (https://docs.expo.dev/versions/v58.0.0/) before using an API.
- Shares one live Supabase database with the web app one folder up. There is no staging copy; migrations live in `../supabase/migrations`.
- Colors and fonts come from `src/lib/theme.ts`, which mirrors `../src/app/globals.css`.
