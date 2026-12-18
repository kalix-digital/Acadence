-- Add programme code to student sign-up claims.
--
-- A student self-sign-up already carries matric/JAMB, names and level. Programme
-- code is added so a claim can later be matched against the roster on more than
-- the identifier alone, which makes it harder to claim someone else's record.
-- For now approval still matches on matric/JAMB only; requiring the extra
-- fields to agree is a later, opt-in strengthening step.

alter table public.signup_requests
  add column if not exists programme_code text
    check (programme_code is null or char_length(btrim(programme_code)) between 2 and 40);

-- Keep the trigger in sync with the new metadata key.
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
      full_name, phone, institution_name, institution_slug, institution_type,
      level, programme_code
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
      nullif(btrim(v_meta ->> 'acadence_phone'), ''),
      nullif(btrim(v_meta ->> 'acadence_institution_name'), ''),
      lower(nullif(btrim(v_meta ->> 'acadence_institution_slug'), '')),
      nullif(btrim(v_meta ->> 'acadence_institution_type'), ''),
      case
        when (v_meta ->> 'acadence_level') ~ '^[0-9]+$'
          then (v_meta ->> 'acadence_level')::integer
        else null
      end,
      nullif(btrim(v_meta ->> 'acadence_programme_code'), '')
    );
  exception
    when unique_violation or check_violation then
      null;
  end;

  return new;
end;
$$;
