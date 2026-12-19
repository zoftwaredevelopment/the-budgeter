create table if not exists public.transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  transaction_type text not null check (transaction_type in ('income', 'expense')),
  amount_minor bigint not null check (amount_minor > 0),
  currency text not null default 'NGN' check (currency ~ '^[A-Z]{3}$'),
  description text not null check (length(trim(description)) between 1 and 240),
  category text not null default 'Other' check (length(trim(category)) between 1 and 80),
  occurred_on date not null default current_date,
  source text not null default 'manual' check (source in ('manual', 'sms', 'email', 'bank_api')),
  source_reference text,
  dedupe_key text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint transactions_user_dedupe_unique unique (user_id, dedupe_key)
);

create index if not exists transactions_user_occurred_on_idx
  on public.transactions (user_id, occurred_on desc, created_at desc);
create index if not exists transactions_user_category_idx
  on public.transactions (user_id, category);

alter table public.transactions enable row level security;

create policy "Users can read their own transactions"
  on public.transactions for select to authenticated
  using ((select auth.uid()) = user_id);
create policy "Users can create their own transactions"
  on public.transactions for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy "Users can update their own transactions"
  on public.transactions for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
create policy "Users can delete their own transactions"
  on public.transactions for delete to authenticated
  using ((select auth.uid()) = user_id);

grant select, insert, update, delete on public.transactions to authenticated;
