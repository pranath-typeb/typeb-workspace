-- v10: benefit/expense claims and the review cycle ("My Milestones"), previously browser-only.
-- Each record is jsonb (src/data/jsonStore.ts).
create table if not exists hr_claims (id text primary key, data jsonb not null);
create table if not exists review_journeys (id text primary key, data jsonb not null);
alter table hr_claims enable row level security;
alter table review_journeys enable row level security;
drop policy if exists "allow all" on hr_claims;
drop policy if exists "allow all" on review_journeys;
create policy "allow all" on hr_claims for all using (true) with check (true);
create policy "allow all" on review_journeys for all using (true) with check (true);
