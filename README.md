# ONE47 Client Portal

There are two versions here. **The simple version in `docs/` runs on GitHub alone.** Clients open a direct link, with no login.

## Simple version (GitHub only)

**Turn it on, once:** Settings > Pages > Source: Deploy from a branch > Branch `main`, folder `/docs` > Save. Wait two minutes.

- Admin page: https://roshannarendra.github.io/Clients-ONE47/admin.html
- Client link: `https://roshannarendra.github.io/Clients-ONE47/#username.key`

The admin page asks for a GitHub token the first time. Create a fine-grained token for this repository only, with Contents: Read and write. Then save the admin link it shows you.

**How it stays private**
- Each client's data is encrypted (AES-GCM) before it is saved here. The key is only in that client's link, so this repository can be public.
- Anyone who has a client's link can open that client's page. To cut off access, use Access > Replace link or Pause portal. Older copies stay in the Git history and still open with the old key.
- Client usernames and the times of changes are visible in the repository. Use a code name if a client must stay secret.
- Shared files are links, so set their sharing in Drive, Dropbox or Figma.
- Keep the admin link and the token to yourself. Nobody can recover the admin link.

**What it does not do:** clients cannot save anything on the page. Approve, Request revision and questions open a ready-written WhatsApp or email message, and you update the status yourself. There are no logins, uploads or automatic notifications.

---

# Full version (logins, uploads, saved approvals)

Needs Supabase and a host such as Vercel. The rest of this guide is about this version.


Agency dashboard at `/admin`, private client dashboards at `/portal/client-name`.
Next.js 16, Tailwind CSS, Supabase (database, sign-in, file storage), Recharts.

## Put it online (about 20 minutes)

1. **Create a Supabase project** at supabase.com. Save the database password.
2. **Add the tables, from GitHub.** In the repository, open Settings > Secrets and variables > Actions and add three secrets:
   - `SUPABASE_PROJECT_REF`: the 20 letters in your Supabase project address
   - `SUPABASE_DB_PASSWORD`: the database password from step 1
   - `SUPABASE_ACCESS_TOKEN`: create one at supabase.com/dashboard/account/tokens

   Then open Actions > Set up database > Run workflow. Wait for the green tick.

   Or from a terminal: `npm install`, `npx supabase login`, `npx supabase link --project-ref YOUR-PROJECT-REF`, `npx supabase db push --remote`.
3. **Turn off public sign-ups.** Supabase > Authentication > Sign In / Providers: switch off "Allow new users to sign up". Leave Email on. People join only through your invite links.
4. **Set the reset link address.** Supabase > Authentication > URL Configuration: set Site URL to your portal address, and add `https://YOUR-DOMAIN/auth/callback` to Redirect URLs.
5. **Deploy.** Import this GitHub repository in Vercel. Every change on `main` goes live by itself after that. Add the values listed in `.env.example`. Use a subdomain such as `portal.one47.online`, and set `NEXT_PUBLIC_SITE_URL` to it.
6. **Open the site.** The setup page appears once. Enter your `SETUP_CODE` and create the owner account.

Any Node.js 20+ host also works: `npm run build`, then `npm start`.

## Email (optional)

Notifications always work inside the portal. Add the `SMTP_` values to also email invites, updates and approval requests.
Supabase sends password reset emails itself. Its built-in sender is limited, so add the same SMTP details under Supabase > Authentication > Emails before going live.

## Run it on your computer

Needs Docker Desktop.
```
npm install
npx supabase start            # prints the API URL and keys
cp .env.example .env.local    # paste them in, choose a SETUP_CODE
npm run dev                   # http://localhost:3000
npm test                      # client isolation checks, local database only
```

## How client data stays private

- Every table has row-level security. The database itself refuses other clients' rows, even if the website had a bug.
- The portal address is not a password. It opens only for a signed-in person linked to that client.
- Invite links use 256-bit random tokens, work once and expire in 14 days. Only a fingerprint is stored.
- Files are in private storage. Each open is checked, then a link that lasts 60 seconds is made.
- Internal notes live in a separate table that client logins cannot read.
- Pausing a portal or revoking a login takes effect on the next click.

Keep `SUPABASE_SECRET_KEY` and `SETUP_CODE` private. Never put them in GitHub.

## Roles

| | Owner | Team member | Client |
|---|---|---|---|
| Projects, tasks, files, updates, calendar | Manage | Manage | View own |
| Approve, request revision, comment | Reply | Reply | Yes, if allowed |
| Internal notes | Yes | Yes | Never |
| Clients, logins, permissions, team, settings | Yes | No | No |

## Good to know

- Uploads are limited to 50 MB each (Supabase's free plan limit). Share bigger files as links.
- Progress is completed tasks divided by all tasks. Overdue follows the time zone in Settings.
- Deadline reminders go out daily at 9:00 am India time, two days before the due date.
- Supabase's free plan pauses a project after a week without use, so use a paid plan for real clients.

## Where things are

`supabase/migrations` tables and security rules. `src/actions` everything that saves data. `src/views` screens shared by both dashboards. `src/app` pages. `src/app/globals.css` colours and fonts.
