-- Quotiva DS: document numbers, immutable archive, audit log, and private storage.
-- Run this entire script in the Supabase SQL editor as a project owner.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- Roles (read from the signed JWT, never from user_metadata)
-- ---------------------------------------------------------------------------

create or replace function public.app_role()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(auth.jwt() -> 'app_metadata' ->> 'role', '');
$$;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.app_role() = 'admin';
$$;

create or replace function public.is_staff_or_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.app_role() in ('admin', 'staff');
$$;

-- ---------------------------------------------------------------------------
-- Counters. Clients have no privileges and no policies on this table.
-- ---------------------------------------------------------------------------

create table public.counters (
  doc_type text primary key check (doc_type in ('invoice', 'quotation', 'receipt')),
  last_value bigint not null default 0 check (last_value >= 0)
);

insert into public.counters (doc_type, last_value) values
  ('invoice', 0),
  ('quotation', 0),
  ('receipt', 0);

alter table public.counters enable row level security;
revoke all on public.counters from public, anon, authenticated;

create or replace function public.next_doc_number(p_doc_type text)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  assigned bigint;
  prefix text;
begin
  if p_doc_type not in ('invoice', 'quotation', 'receipt') then
    raise exception 'invalid document type';
  end if;

  update public.counters
     set last_value = last_value + 1
   where doc_type = p_doc_type
  returning last_value into assigned;

  if assigned is null then
    raise exception 'missing counter for %', p_doc_type;
  end if;

  prefix := case p_doc_type
    when 'invoice' then 'INV'
    when 'quotation' then 'QUO'
    else 'REC'
  end;

  return prefix || '-' || lpad(assigned::text, 6, '0');
end;
$$;

-- Not granted to clients. Only seal_document (table owner) may call it.
revoke all on function public.next_doc_number(text) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Totals are recomputed here so a modified browser cannot set the money columns.
-- ---------------------------------------------------------------------------

create or replace function public.compute_document(payload jsonb)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  item jsonb;
  payment jsonb;
  items jsonb;
  gross numeric;
  line_discount numeric;
  line_amount numeric;
  subtotal numeric := 0;
  doc_discount numeric;
  taxable numeric;
  vat numeric;
  total numeric;
  paid numeric := 0;
  mode text;
  discount_value numeric;
  vat_rate numeric;
  description text;
begin
  if payload is null or jsonb_typeof(payload) <> 'object' then
    raise exception 'invalid payload';
  end if;
  if octet_length(payload::text) > 200000 then
    raise exception 'payload is too large';
  end if;

  items := payload -> 'items';
  if items is null or jsonb_typeof(items) <> 'array' or jsonb_array_length(items) < 1 or jsonb_array_length(items) > 40 then
    raise exception 'add between 1 and 40 line items';
  end if;

  for item in select value from jsonb_array_elements(items)
  loop
    if jsonb_typeof(item) <> 'object' then
      raise exception 'invalid line item';
    end if;
    description := trim(coalesce(item ->> 'description', ''));
    if char_length(description) < 1 or char_length(description) > 240 then
      raise exception 'each item needs a description of 1 to 240 characters';
    end if;
    if coalesce(item ->> 'unit', '') = '' or char_length(item ->> 'unit') > 20 then
      raise exception 'each item needs a unit';
    end if;
    if (item ->> 'qty')::numeric <= 0 or (item ->> 'qty')::numeric > 1000000 then
      raise exception 'quantity must be greater than zero';
    end if;
    if (item ->> 'unitPrice')::numeric < 0 or (item ->> 'unitPrice')::numeric > 100000000 then
      raise exception 'price is out of range';
    end if;
    if coalesce((item ->> 'discount')::numeric, 0) < 0 then
      raise exception 'discount cannot be negative';
    end if;

    gross := round(greatest((item ->> 'qty')::numeric, 0) * greatest((item ->> 'unitPrice')::numeric, 0), 2);
    line_discount := round(least(greatest(coalesce((item ->> 'discount')::numeric, 0), 0), gross), 2);
    if coalesce((item ->> 'discount')::numeric, 0) - gross > 0.001 then
      raise exception 'line discount cannot exceed the line amount';
    end if;
    line_amount := round(gross - line_discount, 2);
    subtotal := subtotal + line_amount;
  end loop;

  subtotal := round(subtotal, 2);
  mode := payload ->> 'discountMode';
  if mode not in ('percent', 'amount') then
    raise exception 'invalid discount mode';
  end if;
  discount_value := coalesce((payload ->> 'discountValue')::numeric, 0);
  if discount_value < 0 then
    raise exception 'discount cannot be negative';
  end if;
  if mode = 'percent' then
    if discount_value > 100 then
      raise exception 'percent discount cannot exceed 100';
    end if;
    doc_discount := round(subtotal * discount_value / 100, 2);
  else
    if discount_value - subtotal > 0.001 then
      raise exception 'discount cannot exceed the subtotal';
    end if;
    doc_discount := round(least(discount_value, subtotal), 2);
  end if;

  taxable := round(subtotal - doc_discount, 2);
  vat_rate := coalesce((payload ->> 'vatRate')::numeric, 0);
  if vat_rate < 0 or vat_rate > 100 then
    raise exception 'vat rate must be from 0 to 100';
  end if;
  if coalesce((payload ->> 'vatEnabled')::boolean, false) is not true then
    vat_rate := 0;
  end if;
  vat := round(taxable * vat_rate / 100, 2);
  total := round(taxable + vat, 2);

  if payload -> 'payments' is not null then
    if jsonb_typeof(payload -> 'payments') <> 'array' or jsonb_array_length(payload -> 'payments') > 20 then
      raise exception 'invalid payments';
    end if;
    for payment in select value from jsonb_array_elements(payload -> 'payments')
    loop
      if coalesce((payment ->> 'amount')::numeric, 0) < 0 then
        raise exception 'payment cannot be negative';
      end if;
      if coalesce(payment ->> 'method', '') not in ('cash', 'bank', 'card') then
        raise exception 'invalid payment method';
      end if;
      paid := paid + round(greatest(coalesce((payment ->> 'amount')::numeric, 0), 0), 2);
    end loop;
  end if;
  paid := round(paid, 2);
  if paid > total + 0.001 then
    raise exception 'amount paid cannot exceed the total';
  end if;

  return jsonb_build_object(
    'subtotal', subtotal,
    'discount', doc_discount,
    'vat', vat,
    'total', total,
    'amount_paid', paid,
    'balance', round(greatest(total - paid, 0), 2)
  );
end;
$$;

revoke all on function public.compute_document(jsonb) from public, anon, authenticated;

create or replace function public.request_user_agent()
returns text
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  headers text;
begin
  headers := current_setting('request.headers', true);
  if headers is null or headers = '' then
    return '';
  end if;
  return left(coalesce(headers::json ->> 'user-agent', ''), 400);
exception
  when others then
    return '';
end;
$$;

revoke all on function public.request_user_agent() from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Documents. Financial columns are overwritten by the insert trigger.
-- ---------------------------------------------------------------------------

create table public.documents (
  id uuid primary key default gen_random_uuid(),
  doc_type text not null check (doc_type in ('invoice', 'quotation', 'receipt')),
  document_number text not null unique,
  customer_name text not null check (char_length(customer_name) between 1 and 120),
  customer_contact text not null default '' check (char_length(customer_contact) <= 300),
  issue_date date not null,
  due_date date,
  currency text not null default 'ZMW' check (currency = 'ZMW'),
  subtotal numeric(14, 2) not null check (subtotal >= 0),
  discount numeric(14, 2) not null check (discount >= 0),
  vat numeric(14, 2) not null check (vat >= 0),
  total numeric(14, 2) not null check (total >= 0),
  amount_paid numeric(14, 2) not null check (amount_paid >= 0),
  balance numeric(14, 2) not null check (balance >= 0),
  status text not null check (status in ('paid', 'partial', 'unpaid', 'overdue', 'accepted', 'expired')),
  payload jsonb not null,
  parent_document_id uuid references public.documents (id),
  created_by uuid not null default auth.uid() references auth.users (id),
  created_at timestamptz not null default now(),
  voided_at timestamptz,
  void_reason text,
  constraint documents_paid_within_total check (amount_paid <= total + 0.001),
  constraint documents_balance_matches check (balance = greatest(total - amount_paid, 0)),
  constraint documents_due_after_issue check (due_date is null or due_date >= issue_date),
  constraint documents_number_matches_type check (
    (doc_type = 'invoice' and document_number ~ '^INV-[0-9]{6}$')
    or (doc_type = 'quotation' and document_number ~ '^QUO-[0-9]{6}$')
    or (doc_type = 'receipt' and document_number ~ '^REC-[0-9]{6}$')
  ),
  constraint documents_void_pair check (
    (voided_at is null and void_reason is null)
    or (voided_at is not null and void_reason is not null and char_length(trim(void_reason)) >= 3)
  )
);

create index documents_created_by_created_at_idx on public.documents (created_by, created_at desc);
create index documents_issue_date_idx on public.documents (issue_date desc);
create index documents_customer_name_idx on public.documents (customer_name);
create index documents_type_status_idx on public.documents (doc_type, status);

create or replace function public.seal_document()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  totals jsonb;
  parent_type text;
  parent_owner uuid;
  customer_name text;
  phone text;
  email text;
  contact text;
begin
  if auth.uid() is null or not public.is_staff_or_admin() then
    raise exception 'not allowed';
  end if;
  if new.doc_type not in ('invoice', 'quotation', 'receipt') then
    raise exception 'invalid document type';
  end if;

  customer_name := trim(coalesce(new.payload -> 'customer' ->> 'name', ''));
  phone := trim(coalesce(new.payload -> 'customer' ->> 'phone', ''));
  email := trim(coalesce(new.payload -> 'customer' ->> 'email', ''));
  if char_length(customer_name) < 1 or char_length(customer_name) > 120 then
    raise exception 'enter the customer name';
  end if;
  if char_length(phone) > 40 or char_length(email) > 120 then
    raise exception 'contact details are too long';
  end if;
  if email <> '' and email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' then
    raise exception 'enter a valid email or leave it blank';
  end if;
  if char_length(coalesce(new.payload -> 'customer' ->> 'address', '')) > 300
     or char_length(coalesce(new.payload -> 'customer' ->> 'tpin', '')) > 40
     or char_length(coalesce(new.payload ->> 'notes', '')) > 4000
     or char_length(coalesce(new.payload ->> 'terms', '')) > 4000
     or char_length(coalesce(new.payload ->> 'paymentDetails', '')) > 4000
     or char_length(coalesce(new.payload ->> 'paymentReference', '')) > 80 then
    raise exception 'a text field is too long';
  end if;
  if new.doc_type = 'quotation' then
    if coalesce((new.payload ->> 'validityDays')::int, 0) < 1
       or coalesce((new.payload ->> 'validityDays')::int, 0) > 3650 then
      raise exception 'enter a validity of at least 1 day';
    end if;
  end if;

  totals := public.compute_document(new.payload);

  if new.parent_document_id is not null then
    select doc_type, created_by into parent_type, parent_owner
      from public.documents
     where id = new.parent_document_id;
    if parent_type is null or (not public.is_admin() and parent_owner is distinct from auth.uid()) then
      raise exception 'parent document not found';
    end if;
    if new.doc_type = 'quotation' then
      raise exception 'a quotation cannot have a parent document';
    elsif new.doc_type = 'invoice' and parent_type <> 'quotation' then
      raise exception 'an invoice can only be converted from a quotation';
    elsif new.doc_type = 'receipt' and parent_type <> 'invoice' then
      raise exception 'a receipt can only be converted from an invoice';
    end if;
  end if;

  contact := trim(both ' ·' from concat_ws(' · ', nullif(phone, ''), nullif(email, '')));

  new.id := gen_random_uuid();
  new.document_number := public.next_doc_number(new.doc_type);
  new.customer_name := customer_name;
  new.customer_contact := left(contact, 300);
  new.currency := 'ZMW';
  new.subtotal := (totals ->> 'subtotal')::numeric;
  new.discount := (totals ->> 'discount')::numeric;
  new.vat := (totals ->> 'vat')::numeric;
  new.total := (totals ->> 'total')::numeric;
  new.amount_paid := (totals ->> 'amount_paid')::numeric;
  new.balance := (totals ->> 'balance')::numeric;
  new.created_by := auth.uid();
  new.created_at := now();
  new.voided_at := null;
  new.void_reason := null;

  if new.doc_type = 'invoice' then
    if new.due_date is null or new.due_date < new.issue_date then
      raise exception 'choose a due date on or after the issue date';
    end if;
  else
    new.due_date := null;
  end if;

  if new.doc_type = 'receipt' then
    new.status := 'paid';
  elsif new.doc_type = 'quotation' then
    if coalesce((new.payload ->> 'accepted')::boolean, false) then
      new.status := 'accepted';
    elsif new.total > 0 and new.amount_paid >= new.total - 0.001 then
      new.status := 'paid';
    elsif new.issue_date + (new.payload ->> 'validityDays')::int < current_date then
      new.status := 'expired';
    elsif new.amount_paid > 0 then
      new.status := 'partial';
    else
      new.status := 'unpaid';
    end if;
  else
    if new.total > 0 and new.amount_paid >= new.total - 0.001 then
      new.status := 'paid';
    elsif new.due_date is not null and current_date > new.due_date and new.amount_paid < new.total then
      new.status := 'overdue';
    elsif new.amount_paid > 0 then
      new.status := 'partial';
    else
      new.status := 'unpaid';
    end if;
  end if;

  return new;
end;
$$;

create trigger documents_seal
  before insert on public.documents
  for each row
  execute function public.seal_document();

create or replace function public.block_document_update()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if current_setting('quotiva.voiding', true) is distinct from 'on' then
    raise exception 'documents are immutable';
  end if;
  if new.id is distinct from old.id
     or new.doc_type is distinct from old.doc_type
     or new.document_number is distinct from old.document_number
     or new.customer_name is distinct from old.customer_name
     or new.customer_contact is distinct from old.customer_contact
     or new.issue_date is distinct from old.issue_date
     or new.due_date is distinct from old.due_date
     or new.currency is distinct from old.currency
     or new.subtotal is distinct from old.subtotal
     or new.discount is distinct from old.discount
     or new.vat is distinct from old.vat
     or new.total is distinct from old.total
     or new.amount_paid is distinct from old.amount_paid
     or new.balance is distinct from old.balance
     or new.status is distinct from old.status
     or new.payload is distinct from old.payload
     or new.parent_document_id is distinct from old.parent_document_id
     or new.created_by is distinct from old.created_by
     or new.created_at is distinct from old.created_at
     or old.voided_at is not null
     or new.voided_at is null
     or new.void_reason is null
     or char_length(trim(new.void_reason)) < 3 then
    raise exception 'only a void can be recorded, and financial fields cannot change';
  end if;
  return new;
end;
$$;

create trigger documents_immutable
  before update on public.documents
  for each row
  execute function public.block_document_update();

create or replace function public.block_document_delete()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  raise exception 'documents cannot be deleted';
end;
$$;

create trigger documents_no_delete
  before delete on public.documents
  for each row
  execute function public.block_document_delete();

-- ---------------------------------------------------------------------------
-- Audit log. Clients cannot insert; functions and triggers write the rows.
-- ---------------------------------------------------------------------------

create table public.audit_log (
  id uuid primary key default gen_random_uuid(),
  actor uuid,
  action text not null check (action in ('create', 'view', 'download', 'void', 'login')),
  document_id uuid,
  user_agent text not null default '',
  created_at timestamptz not null default now()
);

create index audit_log_created_at_idx on public.audit_log (created_at desc);
create index audit_log_document_idx on public.audit_log (document_id);

create or replace function public.write_audit(p_action text, p_document_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.audit_log (actor, action, document_id, user_agent)
  values (auth.uid(), p_action, p_document_id, public.request_user_agent());
end;
$$;

revoke all on function public.write_audit(text, uuid) from public, anon, authenticated;

create or replace function public.audit_document_create()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  perform public.write_audit('create', new.id);
  return new;
end;
$$;

create trigger documents_audit_create
  after insert on public.documents
  for each row
  execute function public.audit_document_create();

create or replace function public.log_audit(p_action text, p_document_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'not allowed';
  end if;
  if p_action = 'login' then
    if p_document_id is not null then
      raise exception 'not allowed';
    end if;
    perform public.write_audit('login', null);
    return;
  end if;
  if p_action not in ('view', 'download') or not public.is_admin() then
    raise exception 'not allowed';
  end if;
  if not exists (select 1 from public.documents where id = p_document_id) then
    raise exception 'document not found';
  end if;
  perform public.write_audit(p_action, p_document_id);
end;
$$;

create or replace function public.void_document(p_id uuid, p_reason text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  reason text := trim(coalesce(p_reason, ''));
  updated_count int;
begin
  if not public.is_admin() then
    raise exception 'not allowed';
  end if;
  if char_length(reason) < 3 or char_length(reason) > 500 then
    raise exception 'enter a void reason of 3 to 500 characters';
  end if;

  perform set_config('quotiva.voiding', 'on', true);
  update public.documents
     set voided_at = now(),
         void_reason = reason
   where id = p_id
     and voided_at is null;
  get diagnostics updated_count = row_count;
  perform set_config('quotiva.voiding', 'off', true);

  if updated_count <> 1 then
    raise exception 'document not found or already void';
  end if;
  perform public.write_audit('void', p_id);
end;
$$;

-- Creator (including a staff member on a later day) may upload the PDF for their own row.
create or replace function public.can_store_pdf(object_name text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
      from public.documents as document
     where document.created_by = auth.uid()
       and document.doc_type = split_part(object_name, '/', 1)
       and split_part(object_name, '/', 2) = to_char(document.issue_date, 'YYYY')
       and document.document_number = regexp_replace(split_part(object_name, '/', 3), '\.pdf$', '')
       and object_name ~ '^(invoice|quotation|receipt)/[0-9]{4}/(INV|QUO|REC)-[0-9]{6}\.pdf$'
  );
$$;

-- ---------------------------------------------------------------------------
-- Privileges and row level security
-- ---------------------------------------------------------------------------

alter table public.documents enable row level security;
alter table public.audit_log enable row level security;

revoke all on public.documents from public, anon, authenticated;
revoke all on public.audit_log from public, anon, authenticated;
grant select, insert on public.documents to authenticated;
grant select on public.audit_log to authenticated;

create policy documents_insert on public.documents
  for insert to authenticated
  with check (
    public.is_staff_or_admin()
    and created_by = auth.uid()
  );

create policy documents_select on public.documents
  for select to authenticated
  using (
    public.is_admin()
    or (
      created_by = auth.uid()
      and created_at >= date_trunc('day', now() at time zone 'Africa/Lusaka') at time zone 'Africa/Lusaka'
      and created_at < date_trunc('day', now() at time zone 'Africa/Lusaka') at time zone 'Africa/Lusaka' + interval '1 day'
    )
  );

-- No UPDATE or DELETE policies. The void function runs as the table owner.

create policy audit_log_select on public.audit_log
  for select to authenticated
  using (public.is_admin());

revoke all on function public.app_role() from public, anon;
revoke all on function public.is_admin() from public, anon;
revoke all on function public.is_staff_or_admin() from public, anon;
revoke all on function public.log_audit(text, uuid) from public, anon;
revoke all on function public.void_document(uuid, text) from public, anon;
revoke all on function public.can_store_pdf(text) from public, anon;
revoke all on function public.seal_document() from public, anon;
revoke all on function public.block_document_update() from public, anon;
revoke all on function public.block_document_delete() from public, anon;
revoke all on function public.audit_document_create() from public, anon;

grant execute on function public.app_role() to authenticated;
grant execute on function public.is_admin() to authenticated;
grant execute on function public.is_staff_or_admin() to authenticated;
grant execute on function public.log_audit(text, uuid) to authenticated;
grant execute on function public.void_document(uuid, text) to authenticated;
grant execute on function public.can_store_pdf(text) to authenticated;
grant execute on function public.seal_document() to authenticated;
grant execute on function public.block_document_update() to authenticated;
grant execute on function public.block_document_delete() to authenticated;
grant execute on function public.audit_document_create() to authenticated;

-- ---------------------------------------------------------------------------
-- Private Storage bucket. PDFs are never public.
-- ---------------------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('documents', 'documents', false, 10485760, array['application/pdf'])
on conflict (id) do update
  set public = false,
      file_size_limit = 10485760,
      allowed_mime_types = array['application/pdf'];

create policy documents_storage_insert on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'documents'
    and public.can_store_pdf(name)
  );

create policy documents_storage_select on storage.objects
  for select to authenticated
  using (
    bucket_id = 'documents'
    and public.is_admin()
  );
