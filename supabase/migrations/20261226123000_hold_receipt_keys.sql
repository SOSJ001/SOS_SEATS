-- Keep the SMS receipt keys from payment_code.processed until the order exists.
-- receipt_channel_reference stores the Monime order number for both providers.
-- Completed payment-code reads no longer include processedPaymentData.

ALTER TABLE public.checkout_holds
  ADD COLUMN IF NOT EXISTS receipt_channel_reference text,
  ADD COLUMN IF NOT EXISTS receipt_payer_msisdn text;

REVOKE ALL ON public.checkout_holds FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.checkout_holds TO service_role;
