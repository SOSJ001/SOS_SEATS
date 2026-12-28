-- channel_reference_alt stores the mobile money operator transaction ID:
-- the Orange Money MP-style reference, or the AfriMoney transaction ID.
-- channel_reference stores the Monime order number for both providers.
-- Ticket lookup matches payer phone plus either column.

ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS channel_reference_alt text;

CREATE UNIQUE INDEX IF NOT EXISTS orders_channel_reference_alt_key
  ON public.orders (channel_reference_alt)
  WHERE channel_reference_alt IS NOT NULL AND channel_reference_alt <> '';

CREATE INDEX IF NOT EXISTS orders_payer_msisdn_channel_reference_alt_idx
  ON public.orders (payer_msisdn, channel_reference_alt);
