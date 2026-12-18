-- For now, a student sign-up claim is approved on the reviewer's judgement:
-- no match against the uploaded student roster is required. When a matching
-- roster record exists (by matric or JAMB number) it is still linked to the
-- account, so the rest of the system keeps working; when it does not, approval
-- grants the student membership without blocking. Stricter matching can be
-- re-enabled later to strengthen security.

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
      -- Optional linking: link a roster record only when one matches.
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
