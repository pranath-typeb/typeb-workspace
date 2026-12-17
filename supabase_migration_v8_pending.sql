-- v8: per-type letter request details (destination country, visa type, appointment date, pay-slip period).
alter table letter_requests add column if not exists details jsonb;

-- Leave requests: when the request was submitted (shown in Leave > Approvals).
alter table leave_requests add column if not exists submitted_at timestamptz;
