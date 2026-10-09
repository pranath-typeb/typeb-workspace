-- Run this whole file once in the Supabase SQL Editor (Database → SQL Editor → New query).
-- Adds the dual-track approval columns to leave_requests (Line Manager + HR/Admin reviewed
-- separately, instead of one flat status), plus unit (Full Day / Half Day) and description —
-- matching the live reference app's My Leave / Leave Approvals pages. All additive — existing
-- rows just get nulls, which the app already treats as "fall back to the overall status".
--
-- Safe to re-run: ADD COLUMN IF NOT EXISTS throughout.

alter table leave_requests add column if not exists unit text;
alter table leave_requests add column if not exists description text;
alter table leave_requests add column if not exists line_manager_status text;
alter table leave_requests add column if not exists line_manager_name text;
alter table leave_requests add column if not exists hr_status text;
alter table leave_requests add column if not exists hr_name text;

update leave_requests set unit = 'Full Day', line_manager_status = 'N/A', hr_status = status, hr_name = 'Fatima Al-Sayed'
  where id in ('l15', 'l16');
