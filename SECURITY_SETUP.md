# Quotiva security setup

This guide connects Quotiva to Supabase so document numbers, saved documents, and PDFs live in your project instead of only in the browser. Do the steps in order. Do not skip the checks in section 7.

You will need:

- a Supabase account
- the Quotiva code, including `supabase/migrations/001_init.sql`
- a password manager

Never put the **service_role** key in the frontend, in Git, or in a `VITE_` variable. The app is written to refuse to start if that key is used as `VITE_SUPABASE_ANON_KEY`.

## 1. Create the Supabase project

1. Open [https://supabase.com/dashboard](https://supabase.com/dashboard) and sign in.
2. Click **New project**.
3. Choose the organization that should own Quotiva.
4. Set the project name to `Quotiva`.
5. Generate a database password with your password manager (long, random). Paste it into **Database password**, then save the same value in the password manager. You cannot view it again later.
6. Choose the region closest to Lusaka. If that region is not listed, choose the nearest African or European region and write the choice down.
7. Click **Create new project** and wait until the status is healthy.

## 2. Run the database migration

1. In the project sidebar, open **SQL Editor**.
2. Click **New query**.
3. Open `supabase/migrations/001_init.sql` from this repository, select the entire file, and paste it into the query.
4. Click **Run**.
5. You should see **Success** with no error. If a storage policy says it already exists, stop and do not run the file a second time. Ask for help rather than deleting policies by hand.

The script creates:

- `counters`, which issues `INV-000001`, `QUO-000001`, and `REC-000001` inside a transaction
- `documents`, which stores each document and refuses later edits to money fields
- `audit_log`, which records create, view, download, void, and login
- a private Storage bucket named `documents`

Numbers are not reused. Voiding a document does not return its number to the counter.

## 3. Confirm the private bucket

1. Open **Storage** in the sidebar.
2. Open the `documents` bucket.
3. Confirm **Public bucket** is off.
4. Open **Policies** on that bucket. You should see:
   - `documents_storage_insert` for INSERT, limited to the person who created that document
   - `documents_storage_select` for SELECT, admins only
5. There must be no policy for UPDATE, DELETE, or public read.

The app uploads PDFs to `{doc_type}/{year}/{document_number}.pdf`, for example `invoice/2026/INV-000001.pdf`.

## 4. Authentication settings

Open **Authentication** → **Sign In / Providers** (or **Providers**, depending on the dashboard version).

1. Leave **Email** enabled.
2. Turn **Allow new users to sign up** off. Quotiva has no registration screen. If this switch is named **Disable sign ups**, turn that on.
3. Open **Authentication** → **Providers** → **Email** and turn **Confirm email** on.
4. Open **Authentication** → **Policies** (or **Password security**):
   - Minimum password length: **12**
   - Turn on leaked-password protection if the plan shows it
5. Open **Authentication** → **Sessions** (or **Auth settings**):
   - Set the access token lifetime to **1 hour** or less
   - Leave refresh-token rotation on
6. Open **Authentication** → **Bot and Abuse Protection** and turn on CAPTCHA if you have a site key. The current app does not send a CAPTCHA token yet, so leave CAPTCHA off until that is added, and rely on the disabled sign-up plus the on-screen lockout after 5 failed passwords.
7. Open **Authentication** → **URL configuration**:
   - Site URL: your Vercel URL, for example `https://quotiva.vercel.app`
   - Add these redirect URLs:
     - `http://localhost:5173/**`
     - `https://YOUR-VERCEL-DOMAIN/**`

## 5. Create the admin and staff users

### First admin

1. Open **Authentication** → **Users** → **Add user** → **Create new user**.
2. Enter the admin email and a password from your password manager.
3. Turn **Auto Confirm User** on, because you are creating the account yourself.
4. Click **Create user**.
5. Copy the user’s UUID.
6. Open **SQL Editor** and run this, replacing both placeholders:

```sql
update auth.users
   set raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb) || '{"role":"admin"}'::jsonb
 where id = 'PASTE_ADMIN_UUID';
```

Use `app_metadata`, which is `raw_app_meta_data` in the database. Do not put the role in `user_metadata`. Users can edit user metadata; they cannot edit app metadata.

7. Sign in to Quotiva with that account. The app will ask you to enroll an authenticator app (TOTP). Scan the QR code or type the secret, then enter the 6-digit code. Admin accounts cannot continue without this.
8. Confirm **Authentication** → **Users** shows a verified factor for that user.

### Staff

1. Create each staff user the same way (**Add user**, auto-confirm).
2. Set the role with:

```sql
update auth.users
   set raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb) || '{"role":"staff"}'::jsonb
 where id = 'PASTE_STAFF_UUID';
```

Staff can create documents and see only the ones from the current browser session. They do not see Storage. They do not need an authenticator unless you decide to require it later.

### Lost authenticator or lost admin password

- Lost password: **Authentication** → **Users** → open the user → **Send password recovery**, or set a new password there. The user still needs their authenticator.
- Lost authenticator: **Authentication** → **Users** → open the user → remove the MFA factor, then sign in and enroll again. Do this only after you have confirmed the request through a channel you trust.
- Suspected leak: reset the database password, rotate the anon key (**Project Settings** → **API** → **Roll key**), sign every user out (**Authentication** → **Users** → or revoke sessions), set new passwords, and redeploy Vercel with the new anon key.

## 6. Environment variables and Vercel

1. Open **Project Settings** → **API**.
2. Copy the **Project URL**.
3. Copy the **anon public** key. Do not copy the service_role key.
4. On your computer, copy `.env.example` to `.env.local` and paste those two values:

```
VITE_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
VITE_SUPABASE_ANON_KEY=the_anon_key
```

5. Restart `npm run dev`.
6. In the Vercel project, open **Settings** → **Environment Variables** and add the same two names for Production and Preview. Do not add a service role variable.
7. Redeploy.
8. After you know the exact project host, edit `vercel.json` and replace `https://*.supabase.co` and `wss://*.supabase.co` in `connect-src` with `https://YOUR_PROJECT_REF.supabase.co` and `wss://YOUR_PROJECT_REF.supabase.co`. Redeploy again.

`.env.local` is gitignored. Do not commit it.

## 7. Verify that the rules hold

Use a private window so sessions do not mix.

1. While signed out, open the app. You should see only the sign-in screen. There is no sign-up link.
2. Sign in as staff. Create a short invoice and save it. The number should look like `INV-000001` and the field must not be editable before or after save.
3. Confirm History shows that invoice. Refresh the page. History should be empty again. The row is still in the database.
4. As staff, open `/storage`. The app should return you to Create, and the browser console should not print the document.
5. In **SQL Editor**, run `supabase/tests/rls_checks.sql` after replacing `STAFF_USER_UUID` and `ADMIN_USER_UUID`. Run one block at a time.
   - Staff select returns only that staff user’s documents from today in Africa/Lusaka, or no rows if they were created on a previous day.
   - The anon select fails with permission denied.
   - The staff update fails with permission denied.
   - `void_document` as staff fails with “not allowed”.
   - `next_doc_number` fails with permission denied.
   - The admin count succeeds.
6. Sign in as admin, complete the authenticator prompt, and open **Storage**. The invoice from step 2 is listed. **Open PDF** should download or display it. The link expires after 60 seconds; click the button again if it does.
7. Void that test document with a reason. Confirm it shows **Void** and that the next invoice is `INV-000002`, not `INV-000001`.
8. Leave the admin session idle for 15 minutes. It should sign you out.
9. Enter a wrong password five times. The next attempt should still say **Invalid email or password** and should not tell you whether the email exists.
10. Open **Project Settings** → **Advisors** (Security and Performance). Fix every warning. In particular, confirm RLS is enabled. You can also run:

```sql
select c.relname, c.relrowsecurity
  from pg_class c
  join pg_namespace n on n.oid = c.relnamespace
 where n.nspname = 'public'
   and c.relname in ('documents', 'audit_log', 'counters');
```

`relrowsecurity` must be `true` for all three tables.

11. In Storage, try to open a PDF link without being signed in (paste the signed URL after it has expired, or request the object path directly). Direct public URLs such as `/storage/v1/object/public/documents/...` must fail.

## 8. Backups, rotation, and a leak

1. Open **Database** → **Backups**. On the paid plans, enable daily backups and point-in-time recovery. The free plan has limited backups; while you are on it, take a monthly export as well.
2. Monthly export: sign in as admin, open Storage, set the date range, and click **Export CSV**. Store that file in the password manager’s file vault or another encrypted store, not in the Git repository.
3. Rotate the anon key once a year, or immediately after a leak. Update `.env.local` and the Vercel variables, then redeploy.
4. Rotate the database password on the same schedule (**Project Settings** → **Database**).
5. If you suspect a leak, follow the “Suspected leak” steps in section 5, review `audit_log` for unexpected `login`, `view`, and `download` rows, and void any document you did not issue.

## 9. Checklist

- [ ] Supabase project created and the database password is in a password manager
- [ ] `001_init.sql` ran once without errors
- [ ] `documents` bucket is private and has only the insert and admin-select policies
- [ ] Public sign-ups are off
- [ ] Email confirmation and a 12-character minimum password are on
- [ ] Redirect URLs list localhost and the Vercel domain only
- [ ] First admin has `app_metadata.role = admin` and a verified authenticator
- [ ] Staff users have `app_metadata.role = staff`
- [ ] Vercel has only `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`
- [ ] The service_role key is not in Git, Vercel, or `.env.local`
- [ ] Staff cannot open Storage or read another person’s documents
- [ ] A signed-out visitor cannot read documents or PDFs
- [ ] Void keeps the number reserved
- [ ] Security and Performance Advisors show no remaining warnings
- [ ] RLS is enabled on `documents`, `audit_log`, and `counters`
- [ ] Backups or a monthly CSV export are scheduled
- [ ] You know how to reset an admin password and an authenticator

## What the app enforces in the browser

The database is the real boundary. The screen also:

- hides the document number field and shows **Assigned on save** until the server returns a number
- blocks Storage unless the signed-in role is admin
- signs admins out after 15 minutes without a key press or tap
- shows only **Invalid email or password** after a failed sign-in, and pauses after 5 failures
- requires TOTP for admin accounts
- retries a failed PDF upload without creating a second document
- keeps the service worker from caching `/storage`, JSON, or PDFs
