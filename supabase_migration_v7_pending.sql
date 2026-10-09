-- v7: reason recorded when a leave request is rejected.
alter table leave_requests add column if not exists reject_reason text;
