-- Optional gate label, and staff phones for Sierra Leone, Nigeria, Ghana, and the UK.
-- The old check only allowed +232 and 8 digits. It has to be replaced, not added beside.

ALTER TABLE public.door_staff
  ADD COLUMN IF NOT EXISTS label text;

ALTER TABLE public.door_staff
  DROP CONSTRAINT IF EXISTS door_staff_label_length;

ALTER TABLE public.door_staff
  ADD CONSTRAINT door_staff_label_length CHECK (label IS NULL OR char_length(label) <= 80);

ALTER TABLE public.door_staff
  DROP CONSTRAINT IF EXISTS door_staff_contact_matches_type;

ALTER TABLE public.door_staff
  ADD CONSTRAINT door_staff_contact_matches_type CHECK (
    (login_type = 'email' AND login_email IS NOT NULL AND login_phone IS NULL AND login_email = lower(login_email))
    OR (
      login_type = 'phone'
      AND login_phone IS NOT NULL
      AND login_email IS NULL
      AND login_phone ~ '^(\+232[0-9]{8}|\+234[0-9]{10}|\+233[0-9]{9}|\+44[0-9]{10})$'
    )
  );
