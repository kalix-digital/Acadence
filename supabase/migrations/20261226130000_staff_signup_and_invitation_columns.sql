-- Staff sign-up and the invite accept/reject flow.
-- Part 1: add the new enum values and columns. A separate migration uses the
-- new enum values, because PostgreSQL does not allow a value added with
-- ALTER TYPE ... ADD VALUE to be used in the same transaction.

-- A non-teaching staff member has a membership but no teaching role.
alter type public.membership_role add value if not exists 'staff';

-- Sign-up kind for staff. The old 'lecturer' kind stays for older requests.
alter type public.signup_kind add value if not exists 'staff';

-- Teaching or non-teaching staff, chosen during staff sign-up.
alter table public.signup_requests
  add column if not exists staff_type text;

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'signup_requests_staff_type_check'
  ) then
    alter table public.signup_requests
      add constraint signup_requests_staff_type_check
      check (staff_type is null or staff_type in ('teaching', 'non_teaching'));
  end if;
end
$$;

-- An invited person can accept before they have an account (claimed_at) or
-- reject the invitation (declined_at).
alter table public.institution_invitations
  add column if not exists claimed_at timestamptz,
  add column if not exists declined_at timestamptz;

-- A declined invitation no longer blocks a new invitation to the same address.
drop index if exists invitations_pending_email;
create unique index if not exists invitations_pending_email
  on public.institution_invitations (institution_id, lower(email))
  where accepted_at is null and revoked_at is null and declined_at is null;
