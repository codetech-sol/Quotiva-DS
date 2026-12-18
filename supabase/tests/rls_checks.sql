-- Manual RLS checks. Run these in the Supabase SQL editor AFTER you have created
-- one admin user and one staff user. Replace the UUIDs below with auth.users.id.
-- Each block is wrapped in a transaction that rolls back, so it does not keep test rows
-- unless a statement itself commits (these do not).

-- 1. Staff cannot read another person's documents.
--    Expect zero rows, or only rows this staff user created today.
begin;
select set_config(
  'request.jwt.claims',
  '{"sub":"STAFF_USER_UUID","role":"authenticated","app_metadata":{"role":"staff"}}',
  true
);
set local role authenticated;
select id, document_number, created_by from public.documents;
rollback;

-- 2. A logged-out role cannot read documents.
--    Expect: permission denied.
begin;
set local role anon;
select id from public.documents;
rollback;

-- 3. Staff cannot update or delete a document.
--    Expect: permission denied (no UPDATE/DELETE grant).
begin;
select set_config(
  'request.jwt.claims',
  '{"sub":"STAFF_USER_UUID","role":"authenticated","app_metadata":{"role":"staff"}}',
  true
);
set local role authenticated;
update public.documents set total = 0;
rollback;

-- 4. Staff cannot void.
--    Expect: not allowed.
begin;
select set_config(
  'request.jwt.claims',
  '{"sub":"STAFF_USER_UUID","role":"authenticated","app_metadata":{"role":"staff"}}',
  true
);
set local role authenticated;
select public.void_document('00000000-0000-4000-8000-000000000000', 'test void reason');
rollback;

-- 5. Nobody can call the counter directly.
--    Expect: permission denied for function next_doc_number.
begin;
set local role authenticated;
select public.next_doc_number('invoice');
rollback;

-- 6. Admin can read the archive.
--    Expect: the documents you have saved.
begin;
select set_config(
  'request.jwt.claims',
  '{"sub":"ADMIN_USER_UUID","role":"authenticated","app_metadata":{"role":"admin"}}',
  true
);
set local role authenticated;
select count(*) from public.documents;
select count(*) from public.audit_log;
rollback;

-- 7. Confirm RLS is on and the counter table has no policies.
select c.relname, c.relrowsecurity
  from pg_class c
  join pg_namespace n on n.oid = c.relnamespace
 where n.nspname = 'public'
   and c.relname in ('documents', 'audit_log', 'counters')
 order by c.relname;

select tablename, policyname, cmd
  from pg_policies
 where schemaname in ('public', 'storage')
 order by schemaname, tablename, policyname;
