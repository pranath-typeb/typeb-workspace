-- Run this whole file once in the Supabase SQL Editor (Database → SQL Editor → New query).
-- Creates 4 more tables for data that was still local-only (browser localStorage, lost between
-- devices/sessions): client status overrides, custom time-entry tags, HR letter requests, and
-- payroll review extras (notes/documents/edit history). Same "allow all" RLS pattern as the
-- tables in supabase_migration_pending.sql, and seeded with the same demo data the app currently
-- keeps locally, so the switch to Supabase doesn't start everyone back at zero.
--
-- Safe to re-run: CREATE TABLE IF NOT EXISTS + ON CONFLICT DO NOTHING throughout.

-- ============================================================================
-- client_statuses  (src/data/clients.ts → ClientRecord, keyed by client name)
-- ============================================================================
create table if not exists client_statuses (
  name text primary key,
  status text not null
);

alter table client_statuses enable row level security;

drop policy if exists "allow all" on client_statuses;
create policy "allow all" on client_statuses for all using (true) with check (true);

-- ============================================================================
-- custom_tags  (src/data/tags.ts → CustomTag — only user-created tags; the 7
-- built-in ones stay hardcoded in code and are never stored here)
-- ============================================================================
create table if not exists custom_tags (
  name text primary key,
  icon text not null,
  color text not null
);

alter table custom_tags enable row level security;

drop policy if exists "allow all" on custom_tags;
create policy "allow all" on custom_tags for all using (true) with check (true);

-- ============================================================================
-- letter_requests  (src/data/letters.ts → LetterRequest)
-- ============================================================================
create table if not exists letter_requests (
  id text primary key,
  type text not null,
  requested_by text not null,
  requested_at date not null,
  addressed_to text,
  purpose text
);

alter table letter_requests enable row level security;

drop policy if exists "allow all" on letter_requests;
create policy "allow all" on letter_requests for all using (true) with check (true);

insert into letter_requests (id, type, requested_by, requested_at, addressed_to, purpose) values
  ('lr1', 'Service Letter', 'pranath-b', '2026-08-14', null, 'Bank loan application'),
  ('lr2', 'Visa Officer Letter', 'hashan-wijesinghe', '2026-08-20', 'Consulate General of Japan', 'Travel visa application'),
  ('lr3', 'Salary Confirmation Letter', 'ajith-pathmanathan', '2026-09-02', null, 'Apartment lease application'),
  ('lr4', 'Pay-slip Letter', 'batool-abdullah', '2026-09-10', null, null),
  ('lr5', 'Service Letter', 'devon-marsh', '2026-09-18', null, 'Mortgage refinancing'),
  ('lr6', 'Salary Confirmation Letter', 'yuki-tanaka', '2026-09-22', null, 'Car loan application'),
  ('lr7', 'Visa Officer Letter', 'kwame-mensah', '2026-09-25', 'Embassy of Germany', 'Conference travel visa'),
  ('lr8', 'Service Letter', 'isabela-costa', '2026-09-29', null, 'Visa sponsorship for spouse'),
  ('lr9', 'Pay-slip Letter', 'nadia-rahman', '2026-10-01', null, null),
  ('lr10', 'Salary Confirmation Letter', 'felix-huber', '2026-10-03', null, 'Apartment lease application')
on conflict (id) do nothing;

-- ============================================================================
-- payroll_extras  (src/data/payrollExtras.ts → PayrollExtras, keyed by payroll_periods.id)
-- ============================================================================
create table if not exists payroll_extras (
  period_id text primary key,
  evidence text,
  review_notes text,
  documents jsonb,
  edits jsonb
);

alter table payroll_extras enable row level security;

drop policy if exists "allow all" on payroll_extras;
create policy "allow all" on payroll_extras for all using (true) with check (true);

-- ============================================================================
-- staffing_assignments — 19 people had no staffing record at all, which silently
-- fell back to the flat 40h/wk cap in Reporting/Timesheets instead of their own
-- allocation. Already inserted live via the app's anon key during this session;
-- included here too so a fresh database ends up with the same data.
-- ============================================================================
insert into staffing_assignments (id, person_id, project_id, hours_per_week, start_date, open_ended, note) values
  ('s23', 'nabeel-syed', 'cobalt-pipeline', 20, '2026-09-01', true, null),
  ('s24', 'batool-abdullah', 'union-hr-portal', 25, '2026-09-01', true, null),
  ('s25', 'chamika-wijeratne', 'pinecrest-crm', 18, '2026-09-01', true, null),
  ('s26', 'conor-burke-gaffney', 'echo-initiative', 22, '2026-09-01', true, null),
  ('s27', 'eduardo-tovar', 'talon-security-audit', 15, '2026-09-01', true, null),
  ('s28', 'marcus-chen', 'quartz-mobile', 30, '2026-09-01', true, null),
  ('s29', 'layla-haddad', 'summit-partnership', 20, '2026-09-01', true, null),
  ('s30', 'tomas-rivera', 'vertex-data-lake', 24, '2026-09-01', true, null),
  ('s31', 'amina-diallo', 'westgate-retainer', 10, '2026-09-01', true, null),
  ('s32', 'oliver-bennett', 'echo-program-keystone', 28, '2026-09-01', true, null),
  ('s33', 'sara-kowalski', 'echo-program-stonebridge', 16, '2026-09-01', true, null),
  ('s34', 'jordan-lee', 'nimbus-onboarding', 20, '2026-09-01', true, null),
  ('s35', 'diego-alvarez', 'beacon-support', 12, '2026-09-01', true, null),
  ('s36', 'henrik-larsen', 'falcon-launch', 25, '2026-09-01', true, null),
  ('s37', 'aaliyah-johnson', 'cobalt-launch', 18, '2026-09-01', true, null),
  ('s38', 'viktor-petrov', 'echo-migration', 20, '2026-09-01', true, null),
  ('s39', 'samuel-osei', 'atlas-launch', 15, '2026-09-01', true, null),
  ('s40', 'lucia-fernandez', 'vantage-crm', 22, '2026-09-01', true, null),
  ('s41', 'ben-okafor', 'orbit-analytics', 20, '2026-09-01', true, null)
on conflict (id) do nothing;

-- ============================================================================
-- calendar_events — more volume: Nov/Dec 2026 + Jan 2027 holidays, plus
-- birthdays/anniversaries for people who previously had none on the calendar.
-- ============================================================================
insert into calendar_events (id, date, title, category, detail) values
  ('ce15', '2026-11-11', 'Veterans Day', 'Public Holiday', '🇺🇸 USA'),
  ('ce16', '2026-11-26', 'Thanksgiving', 'Public Holiday', '🇺🇸 USA'),
  ('ce17', '2026-12-25', 'Christmas Day', 'Public Holiday', '🌍 Global'),
  ('ce18', '2026-12-31', 'Year-End All-Hands', 'Main Event', 'Wrap-up · 3:00 PM'),
  ('ce19', '2027-01-01', 'New Year''s Day', 'Public Holiday', '🌍 Global'),
  ('ce20', '2027-01-26', 'Republic Day', 'Public Holiday', '🇮🇳 India'),
  ('ce21', '2026-10-21', 'Nadia Rahman''s birthday', 'Birthday', null),
  ('ce22', '2026-10-29', 'Kwame Mensah''s birthday', 'Birthday', null),
  ('ce23', '2026-11-05', 'Marcus Chen''s birthday', 'Birthday', null),
  ('ce24', '2026-11-18', 'Yuki Tanaka''s work anniversary', 'Main Event', '3 years at Type B'),
  ('ce25', '2026-12-02', 'Grace Kim''s birthday', 'Birthday', null),
  ('ce26', '2026-12-14', 'Felix Huber''s work anniversary', 'Main Event', '2 years at Type B')
on conflict (id) do nothing;
