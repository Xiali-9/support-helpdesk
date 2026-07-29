# Inspiration Technologies — Support Portal

A standalone ticketing system for technical support across all Inspiration Technologies client deployments (SCDM, and future clients). Clients submit tickets without needing any login or admin access to their own portal; your team manages everything in one place.

## What's included

- **Public ticket form** (`/`) — anyone can submit a ticket: name, email, company, affected portal URL, category, priority, description, attachments
- **Ticket status lookup** (`/ticket/REFERENCE`) — clients check progress and see replies without logging in
- **Admin workspace** (`/admin`) — your team's login-protected dashboard: filter by status/priority, reply to clients, add internal notes, change status, realtime updates
- **Email notifications** — client gets a confirmation + reference number on submit; your team gets notified of new tickets; client gets notified of replies

## 1. Supabase setup

1. Create a **new** Supabase project (separate from any client's portal project) — e.g. `inspiration-support`
2. Go to **SQL Editor** and run `schema.sql` — creates all tables, the storage bucket, and RLS policies
3. Go to **Authentication → Users → Invite User** and create accounts for your support team members
4. Go to **Project Settings → API** and copy the **Project URL** and **anon/publishable key**

## 2. Deploy Edge Functions

```bash
supabase login
supabase link --project-ref YOUR-SUPPORT-PROJECT-ID

# Copy the two function folders into supabase/functions/ then:
supabase functions deploy submit-ticket
supabase functions deploy send-ticket-reply
```

Set the required secrets:
```bash
supabase secrets set RESEND_API_KEY=your-resend-api-key
supabase secrets set SUPPORT_FROM_EMAIL=support@inspirationplatforms.com
supabase secrets set SUPPORT_TEAM_EMAIL=melvyn@inspirationtechnologies.in
```

## 3. Deploy to Vercel

1. Push this folder to a new GitHub repo (e.g. `inspiration-support-portal`)
2. Import into Vercel as a new project
3. Add environment variables:
   - `VITE_SUPABASE_URL` — your support project's URL
   - `VITE_SUPABASE_ANON_KEY` — your support project's anon key
4. Deploy
5. Add a custom domain: `support.inspirationplatforms.com` (Vercel → Settings → Domains)

## 4. Connect Resend

This is a **separate** Resend setup from any client portal — using your own `inspirationplatforms.com` domain (already verified). No new domain verification needed if reusing the same Resend account, just generate or reuse an API key.

## Routes

| Route | Purpose | Auth required |
|---|---|---|
| `/` | Submit a ticket | No |
| `/ticket/IT-2026-0001` | Check ticket status | No |
| `/admin` | Manage all tickets | Yes |

## Customising categories

Categories are stored in the `support_categories` table and seeded with sensible defaults (Bug, Performance, Integration, Access, Data, General). Add/edit/remove rows directly in Supabase Table Editor, or build a small admin UI for it later if needed.

## Ticket reference format

Auto-generated as `IT-YYYY-NNNN` (e.g. `IT-2026-0001`), incrementing per year. Handled by a Postgres trigger — no application code needed.
