-- receipt_channel_reference stores the Monime order number for Orange Money and AfriMoney.
-- receipt_channel_reference_alt stores the mobile money operator transaction ID.
-- orders.channel_reference stores the Monime order number for both providers.
-- orders.channel_reference_alt stores the operator transaction ID.

ALTER TABLE public.checkout_holds
  ADD COLUMN IF NOT EXISTS receipt_channel_reference_alt text;

COMMENT ON COLUMN public.orders.channel_reference IS
  'Monime order number for Orange Money and AfriMoney.';
COMMENT ON COLUMN public.orders.channel_reference_alt IS
  'Mobile money operator transaction ID. Orange MP-style reference, or AfriMoney transaction ID.';
COMMENT ON COLUMN public.checkout_holds.receipt_channel_reference IS
  'Monime order number remembered until the order exists.';
COMMENT ON COLUMN public.checkout_holds.receipt_channel_reference_alt IS
  'Mobile money operator transaction ID remembered until the order exists.';

-- Legacy Orange holds stored the MP id in receipt_channel_reference.
UPDATE public.checkout_holds
SET receipt_channel_reference_alt = receipt_channel_reference
WHERE receipt_channel_reference ~ '^MP[A-Z0-9]{6}\.[A-Z0-9]{4}\.[A-Z0-9]{6}$'
  AND (receipt_channel_reference_alt IS NULL OR receipt_channel_reference_alt = '');

-- One-row Orange order backfill.
-- One existing Orange Money order still has its MP id in channel_reference.
-- Copy that MP id into channel_reference_alt first. channel_reference should
-- then be replaced with that order's Monime order number.
-- paymentId is not stored on the order. A completed payment-code read no longer
-- returns processedPaymentData, so the payment id and order number are absent
-- from GET /v1/payment-codes/{id}. GET /v1/payments returned 403 for this key.
-- Until Monime returns the order number, leave the MP id in channel_reference
-- as well as channel_reference_alt so phone plus MP lookup still matches.
-- Replace channel_reference with the Monime order number as soon as that value
-- can be fetched. Do not put live receipt values in this migration.
UPDATE public.orders
SET channel_reference_alt = channel_reference
WHERE payment_method = 'orange_money'
  AND channel_reference ~ '^MP[A-Z0-9]{6}\.[A-Z0-9]{4}\.[A-Z0-9]{6}$'
  AND (channel_reference_alt IS NULL OR channel_reference_alt = '');
