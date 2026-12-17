-- Run this whole file once in the Supabase SQL Editor (Database → SQL Editor → New query).
-- Wires up every HR "Manage" page built this session that was still local-only mock state:
-- Referrals, Finance Support, Compensation, Forms, Team Milestones, Check-ins, Offboarding,
-- Onboarding, Pre-Onboarding, Templates, Policies — plus a status column on the existing
-- letter_requests table so Letter Desk's review status is real instead of component-local.
-- Same "allow all" RLS pattern as every other table in this app. Seeded with the same demo
-- data the app currently keeps locally, so the switch to Supabase doesn't start at zero.
--
-- Safe to re-run: CREATE TABLE IF NOT EXISTS + ON CONFLICT DO NOTHING + ADD COLUMN IF NOT EXISTS.

-- ============================================================================
-- referrals  (src/pages/HR/Referrals.tsx)
-- ============================================================================
create table if not exists referrals (
  id text primary key,
  candidate_name text not null,
  role text not null,
  department text not null,
  referred_by text not null,
  submitted_date date not null,
  status text not null,
  reward_amount numeric not null,
  reward_paid boolean not null default false
);

alter table referrals enable row level security;
drop policy if exists "allow all" on referrals;
create policy "allow all" on referrals for all using (true) with check (true);

insert into referrals (id, candidate_name, role, department, referred_by, submitted_date, status, reward_amount, reward_paid) values
  ('rf1', 'Owen Whitfield', 'Senior Backend Engineer', 'Technology', 'ashkar-haris', '2026-09-02', 'Interviewing', 500, false),
  ('rf2', 'Priya Chandran', 'Product Designer', 'Growth', 'grace-kim', '2026-09-10', 'Submitted', 500, false),
  ('rf3', 'Marcus Delgado', 'DevOps Engineer', 'Technology', 'kwame-mensah', '2026-08-14', 'Hired', 750, true),
  ('rf4', 'Hana Suzuki', 'People Ops Associate', 'People', 'fatima-al-sayed', '2026-08-28', 'Rejected', 500, false),
  ('rf5', 'Daniel Okoro', 'QA Engineer', 'Technology', 'nadia-rahman', '2026-09-18', 'Submitted', 500, false),
  ('rf6', 'Lena Markovic', 'Account Manager', 'Growth', 'devon-marsh', '2026-07-30', 'Hired', 750, true),
  ('rf7', 'Farouk Idris', 'Frontend Engineer', 'Technology', 'yuki-tanaka', '2026-09-22', 'Interviewing', 500, false),
  ('rf8', 'Carla Jensen', 'Finance Analyst', 'Operations', 'rohan-kapoor', '2026-09-05', 'Rejected', 500, false)
on conflict (id) do nothing;

-- ============================================================================
-- finance_support_requests  (src/pages/HR/FinanceSupport.tsx)
-- ============================================================================
create table if not exists finance_support_requests (
  id text primary key,
  person_id text not null,
  type text not null,
  amount numeric not null,
  reason text not null,
  requested_date date not null,
  status text not null,
  repayment_months numeric
);

alter table finance_support_requests enable row level security;
drop policy if exists "allow all" on finance_support_requests;
create policy "allow all" on finance_support_requests for all using (true) with check (true);

insert into finance_support_requests (id, person_id, type, amount, reason, requested_date, status, repayment_months) values
  ('fs1', 'priya-nair', 'Salary Advance', 800, 'Relocation costs for new apartment', '2026-09-20', 'Pending', 2),
  ('fs2', 'charinda-dissanayake', 'Medical Assistance', 1200, 'Family medical emergency', '2026-09-15', 'Approved', 4),
  ('fs3', 'isabela-costa', 'Education Support', 600, 'Professional certification course', '2026-08-22', 'Disbursed', 3),
  ('fs4', 'felix-huber', 'Emergency Loan', 1500, 'Urgent home repair', '2026-09-28', 'Pending', 6),
  ('fs5', 'nadia-rahman', 'Salary Advance', 500, 'Travel costs for family event', '2026-09-05', 'Rejected', null),
  ('fs6', 'devon-marsh', 'Medical Assistance', 900, 'Dental procedure', '2026-07-30', 'Disbursed', 3)
on conflict (id) do nothing;

-- ============================================================================
-- compensation_records  (src/pages/HR/Compensation.tsx)
-- ============================================================================
create table if not exists compensation_records (
  person_id text primary key,
  monthly_salary numeric not null,
  band text not null,
  last_review date not null,
  next_review date not null,
  status text not null,
  proposed_salary numeric,
  proposed_effective date
);

alter table compensation_records enable row level security;
drop policy if exists "allow all" on compensation_records;
create policy "allow all" on compensation_records for all using (true) with check (true);

insert into compensation_records (person_id, monthly_salary, band, last_review, next_review, status, proposed_salary, proposed_effective) values
  ('hashan-wijesinghe', 2200, 'L4', '2026-01-15', '2027-01-15', 'On Track', null, null),
  ('ajith-pathmanathan', 1450, 'L2', '2025-10-01', '2026-10-01', 'Review Due', null, null),
  ('ashkar-haris', 1600, 'L2', '2026-02-01', '2027-02-01', 'On Track', null, null),
  ('devon-marsh', 5200, 'L5', '2025-09-15', '2026-09-15', 'Increase Pending', 5600, '2026-11-01'),
  ('isabela-costa', 3100, 'L3', '2026-03-01', '2027-03-01', 'On Track', null, null),
  ('kwame-mensah', 2900, 'L3', '2025-08-01', '2026-08-01', 'Review Due', null, null),
  ('nadia-rahman', 2600, 'L3', '2026-04-10', '2027-04-10', 'On Track', null, null),
  ('felix-huber', 3400, 'L4', '2025-11-01', '2026-11-01', 'Review Due', null, null),
  ('yuki-tanaka', 3000, 'L3', '2026-01-20', '2027-01-20', 'On Track', null, null)
on conflict (person_id) do nothing;

-- ============================================================================
-- hr_forms  (src/pages/HR/Forms.tsx)
-- ============================================================================
create table if not exists hr_forms (
  id text primary key,
  name text not null,
  category text not null,
  status text not null,
  responses numeric not null default 0,
  last_updated date not null,
  owner_id text not null,
  description text
);

alter table hr_forms enable row level security;
drop policy if exists "allow all" on hr_forms;
create policy "allow all" on hr_forms for all using (true) with check (true);

insert into hr_forms (id, name, category, status, responses, last_updated, owner_id, description) values
  ('fm1', 'New Hire Welcome Survey', 'Onboarding', 'Active', 24, '2026-09-10', 'fatima-al-sayed', 'Collects feedback on the first-week onboarding experience.'),
  ('fm2', 'Exit Interview', 'Offboarding', 'Active', 6, '2026-08-22', 'fatima-al-sayed', 'Standard exit interview questionnaire for departing employees.'),
  ('fm3', 'Leave Extension Request', 'Leave', 'Active', 3, '2026-09-18', 'amina-diallo', 'For employees requesting to extend an already-approved leave.'),
  ('fm4', 'Quarterly Self-Review', 'Performance', 'Draft', 0, '2026-09-25', 'rohan-kapoor', 'Self-assessment form for the Q4 performance review cycle.'),
  ('fm5', 'Equipment Request Form', 'General', 'Active', 41, '2026-07-14', 'fatima-al-sayed', 'Request a new laptop, monitor, or other equipment.'),
  ('fm6', '90-Day Check-in', 'Onboarding', 'Archived', 18, '2026-04-02', 'amina-diallo', 'Retired in favor of the new onboarding check-in flow.')
on conflict (id) do nothing;

-- ============================================================================
-- team_milestones  (src/pages/HR/TeamMilestones.tsx)
-- ============================================================================
create table if not exists team_milestones (
  id text primary key,
  person_id text not null,
  type text not null,
  title text not null,
  date date not null,
  status text not null
);

alter table team_milestones enable row level security;
drop policy if exists "allow all" on team_milestones;
create policy "allow all" on team_milestones for all using (true) with check (true);

insert into team_milestones (id, person_id, type, title, date, status) values
  ('tm1', 'hashan-wijesinghe', 'Work Anniversary', '3 years at Type B', '2026-11-01', 'Upcoming'),
  ('tm2', 'devon-marsh', 'Promotion', 'Promoted to Senior Engineer', '2026-09-15', 'Celebrated'),
  ('tm3', 'yuki-tanaka', 'Certification', 'AWS Solutions Architect', '2026-09-28', 'Celebrated'),
  ('tm4', 'kwame-mensah', 'Work Anniversary', '2 years at Type B', '2026-10-20', 'Upcoming'),
  ('tm5', 'grace-kim', 'Award', 'Q3 Partnership MVP', '2026-10-01', 'Celebrated'),
  ('tm6', 'isabela-costa', 'Work Anniversary', '1 year at Type B', '2026-11-18', 'Upcoming'),
  ('tm7', 'felix-huber', 'Certification', 'Certified Scrum Master', '2026-08-12', 'Celebrated')
on conflict (id) do nothing;

-- ============================================================================
-- check_ins  (src/pages/HR/CheckIns.tsx)
-- ============================================================================
create table if not exists check_ins (
  id text primary key,
  person_id text not null,
  manager_id text not null,
  scheduled_date date not null,
  status text not null,
  notes text
);

alter table check_ins enable row level security;
drop policy if exists "allow all" on check_ins;
create policy "allow all" on check_ins for all using (true) with check (true);

insert into check_ins (id, person_id, manager_id, scheduled_date, status, notes) values
  ('ci1', 'ajith-pathmanathan', 'hashan-wijesinghe', '2026-10-10', 'Scheduled', null),
  ('ci2', 'ashkar-haris', 'hashan-wijesinghe', '2026-09-20', 'Completed', 'On track, discussed Q4 goals.'),
  ('ci3', 'priya-nair', 'hashan-wijesinghe', '2026-09-15', 'Overdue', null),
  ('ci4', 'isabela-costa', 'devon-marsh', '2026-10-05', 'Scheduled', null),
  ('ci5', 'kwame-mensah', 'devon-marsh', '2026-09-10', 'Completed', 'Discussed promotion readiness.'),
  ('ci6', 'nadia-rahman', 'felix-huber', '2026-09-18', 'Overdue', null),
  ('ci7', 'yuki-tanaka', 'felix-huber', '2026-10-12', 'Scheduled', null)
on conflict (id) do nothing;

-- ============================================================================
-- offboarding_cases  (src/pages/HR/Offboarding.tsx)
-- ============================================================================
create table if not exists offboarding_cases (
  id text primary key,
  person_id text not null,
  last_working_day date not null,
  reason text not null,
  stage text not null,
  progress numeric not null default 0
);

alter table offboarding_cases enable row level security;
drop policy if exists "allow all" on offboarding_cases;
create policy "allow all" on offboarding_cases for all using (true) with check (true);

insert into offboarding_cases (id, person_id, last_working_day, reason, stage, progress) values
  ('ob1', 'marcus-chen', '2026-10-31', 'Resignation', 'Notice Period', 20),
  ('ob2', 'layla-haddad', '2026-10-15', 'Resignation', 'Exit Interview', 45),
  ('ob3', 'viktor-petrov', '2026-09-30', 'End of Contract', 'Asset Return', 70),
  ('ob4', 'samuel-osei', '2026-09-20', 'Resignation', 'Final Settlement', 90),
  ('ob5', 'aaliyah-johnson', '2026-08-31', 'Resignation', 'Completed', 100)
on conflict (id) do nothing;

-- ============================================================================
-- onboarding_cases  (src/pages/HR/Onboarding.tsx)
-- ============================================================================
create table if not exists onboarding_cases (
  id text primary key,
  person_id text not null,
  start_date date not null,
  buddy_id text,
  stage text not null,
  progress numeric not null default 0
);

alter table onboarding_cases enable row level security;
drop policy if exists "allow all" on onboarding_cases;
create policy "allow all" on onboarding_cases for all using (true) with check (true);

insert into onboarding_cases (id, person_id, start_date, buddy_id, stage, progress) values
  ('on1', 'priya-nair', '2026-09-10', 'hashan-wijesinghe', '30 Days', 40),
  ('on2', 'nabeel-syed', '2026-09-01', 'ashkar-haris', '60 Days', 65),
  ('on3', 'conor-burke-gaffney', '2026-09-28', 'kwame-mensah', 'Week 1', 15),
  ('on4', 'samuel-osei', '2026-07-15', 'devon-marsh', '90 Days', 90),
  ('on5', 'lucia-fernandez', '2026-06-01', 'yuki-tanaka', 'Completed', 100)
on conflict (id) do nothing;

-- ============================================================================
-- pre_onboarding_candidates  (src/pages/HR/PreOnboarding.tsx)
-- ============================================================================
create table if not exists pre_onboarding_candidates (
  id text primary key,
  candidate_name text not null,
  role text not null,
  department text not null,
  offer_accepted_date date not null,
  start_date date not null,
  documents_status text not null
);

alter table pre_onboarding_candidates enable row level security;
drop policy if exists "allow all" on pre_onboarding_candidates;
create policy "allow all" on pre_onboarding_candidates for all using (true) with check (true);

insert into pre_onboarding_candidates (id, candidate_name, role, department, offer_accepted_date, start_date, documents_status) values
  ('pb1', 'Owen Whitfield', 'Senior Backend Engineer', 'Technology', '2026-09-18', '2026-11-02', 'Submitted'),
  ('pb2', 'Marcus Delgado', 'DevOps Engineer', 'Technology', '2026-09-05', '2026-10-12', 'Verified'),
  ('pb3', 'Lena Markovic', 'Account Manager', 'Growth', '2026-08-20', '2026-10-05', 'Verified'),
  ('pb4', 'Hana Suzuki', 'People Ops Associate', 'People', '2026-09-25', '2026-11-16', 'Pending')
on conflict (id) do nothing;

-- ============================================================================
-- letter_templates  (src/pages/HR/Templates.tsx)
-- ============================================================================
create table if not exists letter_templates (
  id text primary key,
  name text not null,
  letter_type text not null,
  applies_to text not null,
  status text not null,
  usage_count numeric not null default 0,
  last_updated date not null
);

alter table letter_templates enable row level security;
drop policy if exists "allow all" on letter_templates;
create policy "allow all" on letter_templates for all using (true) with check (true);

insert into letter_templates (id, name, letter_type, applies_to, status, usage_count, last_updated) values
  ('tp1', 'Service Letter – Standard', 'Service Letter', 'All Roles', 'Active', 18, '2026-08-10'),
  ('tp2', 'Service Letter – Associate Software Engineer', 'Service Letter', 'Associate Software Engineer', 'Active', 6, '2026-09-02'),
  ('tp3', 'Visa Officer Letter – Standard', 'Visa Officer Letter', 'All Roles', 'Active', 9, '2026-07-22'),
  ('tp4', 'Salary Confirmation – Standard', 'Salary Confirmation Letter', 'All Roles', 'Active', 14, '2026-08-28'),
  ('tp5', 'Pay-slip Letter – Standard', 'Pay-slip Letter', 'All Roles', 'Active', 22, '2026-06-15'),
  ('tp6', 'Visa Officer Letter – Dependent Sponsorship', 'Visa Officer Letter', 'All Roles', 'Draft', 0, '2026-09-20')
on conflict (id) do nothing;

-- ============================================================================
-- policies  (src/data/policies.ts — shared by Policies.tsx and PoliciesAdmin.tsx)
-- ============================================================================
create table if not exists policies (
  id text primary key,
  title text not null,
  category text not null,
  version text not null,
  status text not null,
  last_updated date not null,
  owner_id text not null,
  body text not null,
  acknowledged_by jsonb not null default '[]'
);

alter table policies enable row level security;
drop policy if exists "allow all" on policies;
create policy "allow all" on policies for all using (true) with check (true);

insert into policies (id, title, category, version, status, last_updated, owner_id, body, acknowledged_by) values
  ('pl1', 'Code of Conduct', 'Code of Conduct', 'v3.1', 'Published', '2026-06-01', 'fatima-al-sayed', 'Sets the standard of professional behavior expected of everyone at Type B — respect, honesty, and accountability in every interaction with colleagues, clients, and partners.', '["pranath-b","hashan-wijesinghe","ajith-pathmanathan","ashkar-haris","devon-marsh"]'),
  ('pl2', 'Leave & Time Off Policy', 'Leave', 'v2.0', 'Published', '2026-08-15', 'amina-diallo', 'Covers PTO accrual, carry-over limits, LIEU days, sick leave, and the dual Line Manager + HR/Admin approval process for every request.', '["pranath-b","hashan-wijesinghe"]'),
  ('pl3', 'Acceptable Use & Security Policy', 'IT & Security', 'v1.4', 'Published', '2026-05-20', 'fatima-al-sayed', 'Rules for company devices, password management, data handling, and reporting a suspected security incident.', '[]'),
  ('pl4', 'Health Benefits Guide', 'Benefits', 'v1.0', 'Draft', '2026-09-22', 'rohan-kapoor', 'An overview of the health insurance plan, enrollment windows, and how to file a claim.', '[]'),
  ('pl5', 'Remote Work Policy', 'General', 'v2.2', 'Published', '2026-07-10', 'amina-diallo', 'Expectations for working remotely — core hours, equipment stipends, and security requirements for home setups.', '["hashan-wijesinghe"]'),
  ('pl6', 'Legacy Travel Policy', 'General', 'v1.0', 'Archived', '2025-01-15', 'fatima-al-sayed', 'Superseded — kept for reference only.', '[]')
on conflict (id) do nothing;

-- ============================================================================
-- letter_requests — add a real status column (Letter Desk tracked this locally
-- in component state until now). Existing rows default to 'Pending'.
-- ============================================================================
alter table letter_requests add column if not exists status text not null default 'Pending';
