-- Store the applicant's first and last name separately so a student record can
-- be created accurately when a claim has no matching roster entry.

alter table public.signup_requests
  add column if not exists first_name text check (first_name is null or char_length(btrim(first_name)) between 1 and 80),
  add column if not exists last_name text check (last_name is null or char_length(btrim(last_name)) between 1 and 80);

-- Keep handle_new_user in sync with the new metadata keys.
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
      full_name, first_name, last_name, phone, institution_name, institution_slug,
      institution_type, level, programme_code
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
      nullif(btrim(v_meta ->> 'acadence_programme_code'), '')
    );
  exception
    when unique_violation or check_violation then
      null;
  end;

  return new;
end;
$$;
