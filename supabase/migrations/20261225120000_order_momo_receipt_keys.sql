-- Guest retrieval keys from Monime payment_code.processed.
-- channel_reference stores the Monime order number for Orange Money and AfriMoney.
-- payer_msisdn is the wallet that paid.

ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS channel_reference text,
  ADD COLUMN IF NOT EXISTS payer_msisdn text;

CREATE UNIQUE INDEX IF NOT EXISTS orders_channel_reference_key
  ON public.orders (channel_reference)
  WHERE channel_reference IS NOT NULL AND channel_reference <> '';

CREATE INDEX IF NOT EXISTS orders_payer_msisdn_channel_reference_idx
  ON public.orders (payer_msisdn, channel_reference);
