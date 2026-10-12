-- v9: HR settings that used to live only in one browser — holiday "counted" switches, form folders,
-- compensation change history and custom letter types. Each record is jsonb (src/data/jsonStore.ts).
create table if not exists holiday_settings (id text primary key, data jsonb not null);
create table if not exists form_folders (id text primary key, data jsonb not null);
create table if not exists form_folder_items (id text primary key, data jsonb not null);
create table if not exists compensation_changes (id text primary key, data jsonb not null);
create table if not exists letter_types (id text primary key, data jsonb not null);

alter table holiday_settings enable row level security;
alter table form_folders enable row level security;
alter table form_folder_items enable row level security;
alter table compensation_changes enable row level security;
alter table letter_types enable row level security;

drop policy if exists "allow all" on holiday_settings;
drop policy if exists "allow all" on form_folders;
drop policy if exists "allow all" on form_folder_items;
drop policy if exists "allow all" on compensation_changes;
drop policy if exists "allow all" on letter_types;
create policy "allow all" on holiday_settings for all using (true) with check (true);
create policy "allow all" on form_folders for all using (true) with check (true);
create policy "allow all" on form_folder_items for all using (true) with check (true);
create policy "allow all" on compensation_changes for all using (true) with check (true);
create policy "allow all" on letter_types for all using (true) with check (true);
