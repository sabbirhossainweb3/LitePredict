# LitePredict

A free-to-play prediction community for Football, Politics, and Crypto. Predictions use non-redeemable practice points only. No deposits, withdrawals, cash prizes, or real-money wagering.

## Stack
- Next.js App Router + TypeScript
- Supabase Auth + Postgres with Row Level Security
- Vercel deployment

## Environment
Copy `.env.example` to `.env.local` and set the Supabase project URL and publishable key. Never put a Supabase secret/service-role key in a browser environment.

## Development
```bash
npm install
npm run dev
```

The timestamped SQL migrations in `supabase/migrations/` create the profile, market, prediction, points, and admin controls. They have already been applied to the dedicated LitePredict Supabase project.

## Safety
Points are for entertainment only and have no cash value. This application does not support deposits, withdrawals, token swaps, or cash-out.
