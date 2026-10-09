-- v5: richer letter requests + Letter Desk review (NIC/passport, required-by date, salary/contract
-- toggles, notes, reject reason, co-signatories, saved draft template).
alter table letter_requests add column if not exists include_salary boolean;
alter table letter_requests add column if not exists include_contract boolean;
alter table letter_requests add column if not exists notes text;
alter table letter_requests add column if not exists id_number text;
alter table letter_requests add column if not exists required_by date;
alter table letter_requests add column if not exists reject_reason text;
alter table letter_requests add column if not exists extra_signatories text[];
alter table letter_requests add column if not exists draft_template text;
