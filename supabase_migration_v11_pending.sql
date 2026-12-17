-- v11: roles/access overrides, account switches, Hub (documents, knowledge, shared tools, access
-- requests, per-person favourites/progress), dashboard quick links and step-challenge state.
-- Each record is jsonb (src/data/jsonStore.ts).
create table if not exists access_overrides (id text primary key, data jsonb not null);
create table if not exists account_flags (id text primary key, data jsonb not null);
create table if not exists quick_links (id text primary key, data jsonb not null);
create table if not exists challenge_state (id text primary key, data jsonb not null);
create table if not exists hub_docs (id text primary key, data jsonb not null);
create table if not exists hub_items (id text primary key, data jsonb not null);
create table if not exists hub_tools (id text primary key, data jsonb not null);
create table if not exists hub_requests (id text primary key, data jsonb not null);
create table if not exists hub_user_state (id text primary key, data jsonb not null);

alter table access_overrides enable row level security;
alter table account_flags enable row level security;
alter table quick_links enable row level security;
alter table challenge_state enable row level security;
alter table hub_docs enable row level security;
alter table hub_items enable row level security;
alter table hub_tools enable row level security;
alter table hub_requests enable row level security;
alter table hub_user_state enable row level security;

drop policy if exists "allow all" on access_overrides;
drop policy if exists "allow all" on account_flags;
drop policy if exists "allow all" on quick_links;
drop policy if exists "allow all" on challenge_state;
drop policy if exists "allow all" on hub_docs;
drop policy if exists "allow all" on hub_items;
drop policy if exists "allow all" on hub_tools;
drop policy if exists "allow all" on hub_requests;
drop policy if exists "allow all" on hub_user_state;
create policy "allow all" on access_overrides for all using (true) with check (true);
create policy "allow all" on account_flags for all using (true) with check (true);
create policy "allow all" on quick_links for all using (true) with check (true);
create policy "allow all" on challenge_state for all using (true) with check (true);
create policy "allow all" on hub_docs for all using (true) with check (true);
create policy "allow all" on hub_items for all using (true) with check (true);
create policy "allow all" on hub_tools for all using (true) with check (true);
create policy "allow all" on hub_requests for all using (true) with check (true);
create policy "allow all" on hub_user_state for all using (true) with check (true);
