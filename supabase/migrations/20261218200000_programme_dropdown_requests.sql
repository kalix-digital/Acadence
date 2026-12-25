-- Student sign-up now picks a programme from a dropdown (or "Other"). Store the
-- chosen programme id on the request. A student created from an "Other" claim
-- may have no programme yet, so students.programme_id becomes nullable.
-- Students who pick "Other" can later request a new programme from their
-- profile page; admins review those requests and, on approval, add the
-- programme to the institution's list.

alter table public.signup_requests
  add column if not exists programme_id uuid references public.programmes (id);

alter table public.students
  alter column programme_id drop not null;

create table if not exists public.programme_requests (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references public.institutions (id) on delete cascade,
  student_id uuid references public.students (id) on delete set null,
  user_id uuid references auth.users (id) on delete set null,
  title text not null check (char_length(btrim(title)) between 2 and 120),
  status text not null default 'pending'
    check (status in ('pending', 'approved', 'rejected')),
  created_programme_id uuid references public.programmes (id),
  review_note text,
  reviewed_by uuid references auth.users (id),
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists programme_requests_institution_status_idx
  on public.programme_requests (institution_id, status);

alter table public.programme_requests enable row level security;

drop policy if exists programme_requests_select on public.programme_requests;
create policy programme_requests_select
  on public.programme_requests
  for select
  using (
    public.is_platform_actor()
    or public.auth_role(institution_id) in (
      'institution_admin', 'faculty_admin', 'department_admin'
    )
    or user_id = auth.uid()
  );

drop policy if exists programme_requests_insert on public.programme_requests;
create policy programme_requests_insert
  on public.programme_requests
  for insert
  with check (user_id = auth.uid());

drop policy if exists programme_requests_update on public.programme_requests;
create policy programme_requests_update
  on public.programme_requests
  for update
  using (
    public.is_platform_actor()
    or public.auth_role(institution_id) = 'institution_admin'
  );

-- Keep handle_new_user in sync with the new metadata key.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_meta jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  v_kind text := nullif(v_meta ->> 'acadence_signup_kind', '');
  v_institution text := nullif(v_meta ->> 'acadence_institution_id', '');
  v_programme_id text := nullif(v_meta ->> 'acadence_programme_id', '');
begin
  insert into public.profiles (id, full_name, email)
  values (
    new.id,
    coalesce(
      nullif(new.raw_user_meta_data ->> 'full_name', ''),
      nullif(split_part(coalesce(new.email, ''), '@', 1), '')
    ),
    nullif(lower(new.email), '')
  )
  on conflict (id) do nothing;

  if v_kind is null or v_kind not in ('institution', 'lecturer', 'student') then
    return new;
  end if;

  begin
    insert into public.signup_requests (
      user_id, email, kind, institution_id, identifier, alternate_identifier,
      full_name, first_name, last_name, phone, institution_name, institution_slug,
      institution_type, level, programme, programme_code, programme_id
    )
    values (
      new.id,
      lower(coalesce(new.email, '')),
      v_kind::public.signup_kind,
      case
        when v_institution ~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$'
          then v_institution::uuid
        else null
      end,
      nullif(btrim(v_meta ->> 'acadence_identifier'), ''),
      nullif(btrim(v_meta ->> 'acadence_alternate_identifier'), ''),
      nullif(btrim(v_meta ->> 'acadence_full_name'), ''),
      nullif(btrim(v_meta ->> 'acadence_first_name'), ''),
      nullif(btrim(v_meta ->> 'acadence_last_name'), ''),
      nullif(btrim(v_meta ->> 'acadence_phone'), ''),
      nullif(btrim(v_meta ->> 'acadence_institution_name'), ''),
      lower(nullif(btrim(v_meta ->> 'acadence_institution_slug'), '')),
      nullif(btrim(v_meta ->> 'acadence_institution_type'), ''),
      case
        when (v_meta ->> 'acadence_level') ~ '^[0-9]+$'
          then (v_meta ->> 'acadence_level')::integer
        else null
      end,
      nullif(btrim(v_meta ->> 'acadence_programme'), ''),
      nullif(btrim(v_meta ->> 'acadence_programme_code'), ''),
      case
        when v_programme_id ~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$'
          then v_programme_id::uuid
        else null
      end
    );
  exception
    when unique_violation or check_violation then
      null;
  end;

  return new;
end;
$$;

-- Update approve_signup_request: prefer programme_id, fall back to name/code,
-- and allow a student with no programme yet.
create or replace function public.approve_signup_request(
  p_request uuid,
  p_note text default null
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_request public.signup_requests;
  v_institution uuid;
  v_role public.membership_role;
  v_roster uuid;
  v_membership uuid;
  v_actor uuid := (select auth.uid());
  v_programme uuid;
  v_programme_name text;
  v_first text;
  v_last text;
  v_matric text;
  v_email text;
begin
  if v_actor is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;

  select * into v_request
    from public.signup_requests
   where id = p_request
   for update;

  if v_request.id is null then
    raise exception 'That sign-up request does not exist.' using errcode = 'P0002';
  end if;
  if v_request.status <> 'pending' then
    raise exception 'That request was already %.' , v_request.status
      using errcode = '23505';
  end if;

  if v_request.kind = 'institution' then
    if not public.is_platform_super_admin() then
      raise exception 'Only a platform super admin can approve an institution.'
        using errcode = '42501';
    end if;

    insert into public.institutions (name, slug, type, status)
    values (
      v_request.institution_name,
      coalesce(v_request.institution_slug,
        regexp_replace(lower(v_request.institution_name), '[^a-z0-9]+', '-', 'g')),
      coalesce(v_request.institution_type, 'university'),
      'active'
    )
    returning id into v_institution;

    insert into public.institution_memberships (
      institution_id, user_id, role, status, invited_email, accepted_at
    )
    values (
      v_institution, v_request.user_id, 'institution_admin', 'active',
      v_request.email, now()
    )
    on conflict (institution_id, user_id) do update
      set role = 'institution_admin', status = 'active',
          accepted_at = coalesce(public.institution_memberships.accepted_at, now())
    returning id into v_membership;
  else
    v_institution := v_request.institution_id;

    if not coalesce(
      public.is_platform_actor()
      or public.auth_role(v_institution) = 'institution_admin',
      false
    ) then
      raise exception 'Your role cannot approve this claim.' using errcode = '42501';
    end if;

    if v_request.kind = 'lecturer' then
      v_role := 'lecturer';
      select id into v_roster
        from public.lecturers
       where institution_id = v_institution
         and upper(staff_number) = upper(coalesce(v_request.identifier, ''))
       limit 1;

      if v_roster is null then
        raise exception 'No lecturer with staff number % is on the roster. Import the roster first.',
          coalesce(v_request.identifier, '(missing)')
          using errcode = 'P0002';
      end if;

      if exists (
        select 1 from public.lecturers
        where id = v_roster and user_id is not null and user_id <> v_request.user_id
      ) then
        raise exception 'That staff number is already linked to another account.'
          using errcode = '23505';
      end if;

      update public.lecturers
         set user_id = v_request.user_id
       where id = v_roster;
    else
      v_role := 'student';

      -- Try to link an existing roster record (by matric or JAMB).
      select id into v_roster
        from public.students
       where institution_id = v_institution
         and (
           upper(matric_number) = upper(coalesce(v_request.identifier, ''))
           or (
             v_request.alternate_identifier is not null
             and upper(jamb_registration_number) = upper(v_request.alternate_identifier)
           )
         )
       limit 1;

      if v_roster is not null then
        if exists (
          select 1 from public.students
          where id = v_roster and user_id is not null and user_id <> v_request.user_id
        ) then
          raise exception 'That student record is already linked to another account.'
            using errcode = '23505';
        end if;

        update public.students
           set user_id = v_request.user_id
         where id = v_roster;
      else
        -- No roster match: create a student record from the sign-up data.
        v_matric := coalesce(v_request.identifier, v_request.alternate_identifier);
        if v_matric is null then
          raise exception 'The claim has no matriculation or JAMB number to create a student record.'
            using errcode = 'P0002';
        end if;

        -- If a student with this matric already exists, link it instead.
        select id into v_roster
          from public.students
         where institution_id = v_institution
           and upper(matric_number) = upper(v_matric)
         limit 1;

        if v_roster is not null then
          if exists (
            select 1 from public.students
            where id = v_roster and user_id is not null and user_id <> v_request.user_id
          ) then
            raise exception 'That student record is already linked to another account.'
              using errcode = '23505';
          end if;

          update public.students
             set user_id = v_request.user_id
           where id = v_roster;
        else
          v_first := coalesce(nullif(btrim(v_request.first_name), ''),
                              nullif(split_part(coalesce(v_request.full_name, ''), ' ', 1), ''));
          v_last := coalesce(nullif(btrim(v_request.last_name), ''),
                             nullif(btrim(substring(coalesce(v_request.full_name, '') from position(' ' in coalesce(v_request.full_name, '')) + 1)), ''),
                             v_first);

          if v_first is null then v_first := v_matric; end if;
          if v_last is null then v_last := v_first; end if;

          -- Prefer the programme chosen from the dropdown.
          if v_request.programme_id is not null then
            v_programme := v_request.programme_id;
          else
            -- Fall back to resolving by name (exact, then a contains match).
            v_programme_name := coalesce(nullif(btrim(v_request.programme), ''),
                                        nullif(btrim(v_request.programme_code), ''));
            if v_programme_name is not null then
              select id into v_programme
                from public.programmes
               where institution_id = v_institution
                 and lower(name) like '%' || lower(v_programme_name) || '%'
               order by char_length(name)
               limit 1;
            end if;
          end if;

          -- Avoid a duplicate email on the students table.
          v_email := v_request.email;
          if v_email is not null and exists (
            select 1 from public.students
            where institution_id = v_institution
              and lower(email) = lower(v_email)
          ) then
            v_email := null;
          end if;

          begin
            insert into public.students (
              institution_id, user_id, matric_number, jamb_registration_number,
              first_name, last_name, email, programme_id, level, status
            )
            values (
              v_institution, v_request.user_id, v_matric, v_request.alternate_identifier,
              v_first, v_last, v_email, v_programme,
              coalesce(v_request.level, 100), 'active'
            )
            returning id into v_roster;
          exception
            when unique_violation then
              select id into v_roster
                from public.students
               where institution_id = v_institution
                 and upper(matric_number) = upper(v_matric)
               limit 1;

              if v_roster is null then
                raise;
              end if;

              if exists (
                select 1 from public.students
                where id = v_roster and user_id is not null and user_id <> v_request.user_id
              ) then
                raise exception 'That student record is already linked to another account.'
                  using errcode = '23505';
              end if;

              update public.students
                 set user_id = v_request.user_id
               where id = v_roster;
          end;
        end if;
      end if;
    end if;

    insert into public.institution_memberships (
      institution_id, user_id, role, status, invited_email, accepted_at
    )
    values (v_institution, v_request.user_id, v_role, 'active', v_request.email, now())
    on conflict (institution_id, user_id) do update
      set role = excluded.role,
          status = 'active',
          accepted_at = coalesce(public.institution_memberships.accepted_at, now())
    returning id into v_membership;
  end if;

  -- Record the derived programme id/code on the request for reference.
  if v_programme is not null then
    update public.signup_requests
       set programme_id = coalesce(programme_id, v_programme),
           programme_code = coalesce(programme_code, (select code from public.programmes where id = v_programme))
     where id = v_request.id
       and programme_id is null;
  end if;

  update public.signup_requests
     set status = 'approved',
         institution_id = coalesce(v_institution, institution_id),
         reviewed_by = v_actor,
         reviewed_at = now(),
         review_note = nullif(btrim(coalesce(p_note, '')), '')
   where id = v_request.id;

  return coalesce(v_institution, v_membership);
end;
$$;

revoke all on function public.approve_signup_request(uuid, text) from public, anon;
grant execute on function public.approve_signup_request(uuid, text)
  to authenticated, service_role;
