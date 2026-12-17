-- v12: per-person preferences that follow someone across devices — notification settings,
-- focus settings and history, movement-reminder settings and breaks.
-- One jsonb document per person per topic, id = "<personId>:<topic>" (src/data/userPrefs.ts).
create table if not exists user_preferences (id text primary key, data jsonb not null);
alter table user_preferences enable row level security;
drop policy if exists "allow all" on user_preferences;
create policy "allow all" on user_preferences for all using (true) with check (true);
