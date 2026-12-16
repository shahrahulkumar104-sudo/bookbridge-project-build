# BookBridge

BookBridge is a community book-lending application built with Next.js App Router, TypeScript, Supabase SSR, and PostgreSQL. Public pages can be explored without an account. Google sign-in, profiles, listings, requests, and lending records are designed to use Supabase Auth and row-level security.

## Current workspace state

This project was intentionally left without a Supabase integration, project credentials, or an applied database migration. The app therefore displays an explicit setup notice instead of presenting sample books, invented statistics, or pretending that authentication and lending are active. The migration in `supabase/migrations/202612160001_bookbridge.sql` has not been run.

## Connect the backend when ready

Add these project environment values from your Supabase project:

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (or legacy `NEXT_PUBLIC_SUPABASE_ANON_KEY`)
- `NEXT_PUBLIC_DEV_SUPABASE_REDIRECT_URL` for the v0 preview auth callback

Configure Google as an OAuth provider in Supabase Auth. The redirect path served by this app is `/auth/callback`. The Google client ID and secret belong in Supabase's provider configuration; they are not needed as application variables. No service-role key is used by the application.

Apply the migration only when you explicitly choose to connect and initialize the database. It creates the profile, book, request, lending, notification, category, review, report, and role tables; RLS policies; storage buckets; and transaction-safe RPC functions. The migration is supplied for review and has not been applied in this workspace.

## Included backend paths

- `/api/profile` validates and updates the signed-in user's profile.
- `/api/books` validates listings and derives ownership and location from the authenticated profile.
- `/api/requests` validates borrower profile, availability, self-borrow prevention, and request details.
- `/api/requests/[id]/approve` calls the transaction-safe database approval RPC.
- `/api/requests/[id]/contact` obtains a WhatsApp destination only through the approved-participant RPC.
- `/auth/callback` exchanges the OAuth code and routes new users to profile completion.

These routes require the matching migration and configured Supabase project before they can perform live operations.
