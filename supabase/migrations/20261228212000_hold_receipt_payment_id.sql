-- processedPaymentData is available only on the payment_code.processed webhook.
-- Save the Monime payment id from that event so a later completed read can
-- GET the payment and recover the order number and operator transaction ID.

ALTER TABLE public.checkout_holds
  ADD COLUMN IF NOT EXISTS receipt_payment_id text;

COMMENT ON COLUMN public.checkout_holds.receipt_payment_id IS
  'Monime payment id captured from payment_code.processed, used to recover receipt keys after the payment code completes.';
