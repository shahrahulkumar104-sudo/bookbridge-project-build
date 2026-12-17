alter table public.profiles
  drop constraint if exists profiles_completed_required_fields;

alter table public.profiles
  add constraint profiles_completed_required_fields check (
    not is_profile_complete or (
      char_length(trim(full_name)) >= 2
      and char_length(mobile_number) between 8 and 16
      and translate(substring(mobile_number from 2), '0123456789', '') = ''
      and char_length(whatsapp_number) between 8 and 16
      and translate(substring(whatsapp_number from 2), '0123456789', '') = ''
      and char_length(country_code) between 2 and 4
      and left(country_code, 1) = '+'
      and translate(substring(country_code from 2), '0123456789', '') = ''
      and char_length(trim(city)) > 0
      and char_length(trim(country)) > 0
      and mobile_number like country_code || '%'
      and whatsapp_number like country_code || '%'
    )
  );
