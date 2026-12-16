-- Book Me: initial schema
-- Every row is owned by a user; RLS ensures users can only access their own data.

create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------------------
-- Types
-- ---------------------------------------------------------------------------
create type public.entry_status as enum ('uploaded', 'transcribing', 'transcribed', 'failed');
create type public.book_style as enum ('puranic', 'quranic', 'biblical', 'modern_novel', 'memoir');
create type public.book_status as enum ('draft', 'writing', 'ready', 'failed');

-- ---------------------------------------------------------------------------
-- Journal entries (one per voice recording)
-- ---------------------------------------------------------------------------
create table public.entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title text,
  audio_path text not null,
  duration_ms integer,
  transcript text,
  status public.entry_status not null default 'uploaded',
  error text,
  recorded_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index entries_user_recorded_idx on public.entries (user_id, recorded_at desc);

-- ---------------------------------------------------------------------------
-- Books
-- ---------------------------------------------------------------------------
create table public.books (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title text not null,
  style public.book_style not null,
  status public.book_status not null default 'draft',
  error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index books_user_created_idx on public.books (user_id, created_at desc);

-- Which entries feed a book, and in what order.
create table public.book_entries (
  book_id uuid not null references public.books (id) on delete cascade,
  entry_id uuid not null references public.entries (id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  position integer not null,
  primary key (book_id, entry_id)
);
create index book_entries_entry_idx on public.book_entries (entry_id);

-- AI-written chapters.
create table public.chapters (
  id uuid primary key default gen_random_uuid(),
  book_id uuid not null references public.books (id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  entry_id uuid references public.entries (id) on delete set null,
  position integer not null,
  title text not null,
  content text not null,
  model text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (book_id, position)
);

-- ---------------------------------------------------------------------------
-- updated_at trigger
-- ---------------------------------------------------------------------------
create or replace function public.set_updated_at() returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger entries_updated_at before update on public.entries
  for each row execute function public.set_updated_at();
create trigger books_updated_at before update on public.books
  for each row execute function public.set_updated_at();
create trigger chapters_updated_at before update on public.chapters
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------
alter table public.entries enable row level security;
alter table public.books enable row level security;
alter table public.book_entries enable row level security;
alter table public.chapters enable row level security;

create policy "entries: owner full access" on public.entries
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy "books: owner full access" on public.books
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy "book_entries: owner full access" on public.book_entries
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (
    user_id = (select auth.uid())
    and exists (select 1 from public.books b where b.id = book_id and b.user_id = (select auth.uid()))
    and exists (select 1 from public.entries e where e.id = entry_id and e.user_id = (select auth.uid()))
  );

create policy "chapters: owner full access" on public.chapters
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (
    user_id = (select auth.uid())
    and exists (select 1 from public.books b where b.id = book_id and b.user_id = (select auth.uid()))
  );

-- ---------------------------------------------------------------------------
-- Storage: private bucket for audio recordings.
-- Objects are stored under "<user_id>/<file>" and only the owner may touch them.
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'audio',
  'audio',
  false,
  26214400, -- 25 MB (Groq Whisper free-tier upload limit)
  array['audio/m4a', 'audio/x-m4a', 'audio/mp4', 'audio/aac', 'audio/mpeg', 'audio/wav', 'audio/webm', 'audio/ogg']
)
on conflict (id) do nothing;

create policy "audio: owner read" on storage.objects
  for select to authenticated
  using (bucket_id = 'audio' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "audio: owner insert" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'audio' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "audio: owner update" on storage.objects
  for update to authenticated
  using (bucket_id = 'audio' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "audio: owner delete" on storage.objects
  for delete to authenticated
  using (bucket_id = 'audio' and (storage.foldername(name))[1] = (select auth.uid())::text);
