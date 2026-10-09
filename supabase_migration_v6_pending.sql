-- v6: letter signatures, header/footer blocks, template content, co-signing requests.
-- Each stores the record as jsonb (see src/data/letterAssets.ts).
create table if not exists letter_signatures (id text primary key, data jsonb not null);
create table if not exists letter_blocks (id text primary key, data jsonb not null);
create table if not exists letter_template_content (id text primary key, data jsonb not null);
create table if not exists signature_requests (id text primary key, data jsonb not null);

alter table letter_signatures enable row level security;
alter table letter_blocks enable row level security;
alter table letter_template_content enable row level security;
alter table signature_requests enable row level security;

drop policy if exists "allow all" on letter_signatures;
drop policy if exists "allow all" on letter_blocks;
drop policy if exists "allow all" on letter_template_content;
drop policy if exists "allow all" on signature_requests;
create policy "allow all" on letter_signatures for all using (true) with check (true);
create policy "allow all" on letter_blocks for all using (true) with check (true);
create policy "allow all" on letter_template_content for all using (true) with check (true);
create policy "allow all" on signature_requests for all using (true) with check (true);
