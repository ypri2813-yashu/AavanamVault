-- Aavanam Family Document Vault — Supabase PostgreSQL Schema, RLS Policies & Private Storage
-- Run this script once in the Supabase Dashboard -> SQL Editor.

-- 1. Tables
create table if not exists public.family_accounts (
    uid varchar(128) primary key,
    family_name varchar(80) not null,
    email varchar(160) not null,
    created_at timestamptz not null default now()
);

create table if not exists public.family_members (
    id varchar(128) primary key,
    owner_id varchar(128) not null references public.family_accounts(uid) on delete cascade,
    name varchar(80) not null,
    relation varchar(32) not null,
    date_of_birth varchar(20),
    phone varchar(32),
    avatar_url varchar(256),
    created_at timestamptz not null default now()
);

create index if not exists idx_members_owner on public.family_members (owner_id);

create table if not exists public.vault_documents (
    id varchar(128) primary key,
    owner_id varchar(128) not null references public.family_accounts(uid) on delete cascade,
    member_id varchar(128) not null references public.family_members(id) on delete cascade,
    name varchar(120) not null,
    category varchar(60) not null,
    description varchar(500) not null default '',
    file_name varchar(180) not null,
    file_type varchar(12) not null,
    mime_type varchar(80) not null,
    file_size_bytes bigint not null check (file_size_bytes >= 0 and file_size_bytes <= 15728640),
    document_number varchar(64),
    storage_path varchar(256),
    is_sample boolean not null default false,
    uploaded_at timestamptz not null default now()
);

create index if not exists idx_docs_owner on public.vault_documents (owner_id);
create index if not exists idx_docs_member on public.vault_documents (member_id);

-- 2. Enable Row Level Security (RLS) on all application tables
alter table public.family_accounts enable row level security;
alter table public.family_members enable row level security;
alter table public.vault_documents enable row level security;

-- Drop old policies cleanly if re-running migration
drop policy if exists "family_accounts_select_own" on public.family_accounts;
drop policy if exists "family_accounts_insert_own" on public.family_accounts;
drop policy if exists "family_accounts_update_own" on public.family_accounts;
drop policy if exists "family_accounts_delete_own" on public.family_accounts;

create policy "family_accounts_select_own"
    on public.family_accounts for select
    to authenticated
    using (auth.uid()::text = uid);

create policy "family_accounts_insert_own"
    on public.family_accounts for insert
    to authenticated
    with check (auth.uid()::text = uid);

create policy "family_accounts_update_own"
    on public.family_accounts for update
    to authenticated
    using (auth.uid()::text = uid)
    with check (auth.uid()::text = uid);

create policy "family_accounts_delete_own"
    on public.family_accounts for delete
    to authenticated
    using (auth.uid()::text = uid);

drop policy if exists "family_members_select_own" on public.family_members;
drop policy if exists "family_members_insert_own" on public.family_members;
drop policy if exists "family_members_update_own" on public.family_members;
drop policy if exists "family_members_delete_own" on public.family_members;

create policy "family_members_select_own"
    on public.family_members for select
    to authenticated
    using (auth.uid()::text = owner_id);

create policy "family_members_insert_own"
    on public.family_members for insert
    to authenticated
    with check (auth.uid()::text = owner_id);

create policy "family_members_update_own"
    on public.family_members for update
    to authenticated
    using (auth.uid()::text = owner_id)
    with check (auth.uid()::text = owner_id);

create policy "family_members_delete_own"
    on public.family_members for delete
    to authenticated
    using (auth.uid()::text = owner_id);

drop policy if exists "vault_documents_select_own" on public.vault_documents;
drop policy if exists "vault_documents_insert_own" on public.vault_documents;
drop policy if exists "vault_documents_update_own" on public.vault_documents;
drop policy if exists "vault_documents_delete_own" on public.vault_documents;

create policy "vault_documents_select_own"
    on public.vault_documents for select
    to authenticated
    using (auth.uid()::text = owner_id);

create policy "vault_documents_insert_own"
    on public.vault_documents for insert
    to authenticated
    with check (auth.uid()::text = owner_id);

create policy "vault_documents_update_own"
    on public.vault_documents for update
    to authenticated
    using (auth.uid()::text = owner_id)
    with check (auth.uid()::text = owner_id);

create policy "vault_documents_delete_own"
    on public.vault_documents for delete
    to authenticated
    using (auth.uid()::text = owner_id);

-- 3. Private Storage Bucket & Strict Storage RLS Policies
-- Files are stored strictly under {uid}/{docId}.{ext} in a PRIVATE bucket.
-- Direct public URLs are blocked; downloads happen only via Spring Boot ownership-verified signed URLs.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
    'vault-documents',
    'vault-documents',
    false,
    15728640,
    array['application/pdf', 'image/jpeg', 'image/png']
)
on conflict (id) do update
set public = false,
    file_size_limit = 15728640,
    allowed_mime_types = array['application/pdf', 'image/jpeg', 'image/png'];

drop policy if exists "vault_storage_select_own" on storage.objects;
drop policy if exists "vault_storage_insert_own" on storage.objects;
drop policy if exists "vault_storage_delete_own" on storage.objects;

create policy "vault_storage_select_own"
    on storage.objects for select
    to authenticated
    using (
        bucket_id = 'vault-documents'
        and (storage.foldername(name))[1] = auth.uid()::text
    );

create policy "vault_storage_insert_own"
    on storage.objects for insert
    to authenticated
    with check (
        bucket_id = 'vault-documents'
        and (storage.foldername(name))[1] = auth.uid()::text
    );

create policy "vault_storage_delete_own"
    on storage.objects for delete
    to authenticated
    using (
        bucket_id = 'vault-documents'
        and (storage.foldername(name))[1] = auth.uid()::text
    );
