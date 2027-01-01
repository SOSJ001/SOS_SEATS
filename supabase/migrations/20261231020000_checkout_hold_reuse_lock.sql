-- Serialize hold creation per buyer and event so a second quote reuses the
-- pending hold instead of inserting a duplicate reservation.

CREATE OR REPLACE FUNCTION public.create_checkout_hold(
  p_event_id uuid,
  p_buyer_id uuid,
  p_selected_tickets jsonb,
  p_amount numeric,
  p_payment_method text
)
RETURNS TABLE(
  success boolean,
  hold_id uuid,
  replaced_payment_code_ids text[],
  error_code text,
  error_message text
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
    v_request RECORD;
    v_type RECORD;
    v_held INTEGER;
    v_hold_id UUID;
    v_replaced TEXT[];
    v_existing public.checkout_holds%ROWTYPE;
BEGIN
    PERFORM pg_advisory_xact_lock(hashtext(p_event_id::text), hashtext(p_buyer_id::text));

    SELECT *
    INTO v_existing
    FROM checkout_holds
    WHERE event_id = p_event_id
      AND buyer_id = p_buyer_id
      AND status = 'pending'
      AND paid = FALSE
      AND expires_at > now()
    ORDER BY created_at DESC
    LIMIT 1
    FOR UPDATE;

    IF FOUND THEN
        RETURN QUERY SELECT TRUE, v_existing.id, ARRAY[]::TEXT[], NULL::TEXT, NULL::TEXT;
        RETURN;
    END IF;

    IF NOT public.event_can_buy(p_event_id) THEN
        RETURN QUERY SELECT FALSE, NULL::UUID, NULL::TEXT[], 'unavailable'::TEXT,
            'Tickets for this event are not on sale.'::TEXT;
        RETURN;
    END IF;

    IF p_selected_tickets IS NULL
       OR jsonb_typeof(p_selected_tickets) <> 'object'
       OR p_selected_tickets = '{}'::jsonb THEN
        RETURN QUERY SELECT FALSE, NULL::UUID, NULL::TEXT[], 'invalid_selection'::TEXT,
            'This ticket selection is no longer valid. Please choose your ticket again.'::TEXT;
        RETURN;
    END IF;

    FOR v_request IN
        SELECT key::UUID AS id, (value #>> '{}')::INTEGER AS qty
        FROM jsonb_each(p_selected_tickets)
        ORDER BY 1
    LOOP
        IF v_request.qty IS NULL OR v_request.qty < 1 THEN
            RETURN QUERY SELECT FALSE, NULL::UUID, NULL::TEXT[], 'invalid_selection'::TEXT,
                'This ticket selection is no longer valid. Please choose your ticket again.'::TEXT;
            RETURN;
        END IF;

        SELECT quantity, COALESCE(sold_quantity, 0) AS sold, is_active, price
        INTO v_type
        FROM ticket_types
        WHERE id = v_request.id AND event_id = p_event_id
        FOR UPDATE;

        IF NOT FOUND OR v_type.price IS NULL OR v_type.price <= 0 THEN
            RETURN QUERY SELECT FALSE, NULL::UUID, NULL::TEXT[], 'invalid_selection'::TEXT,
                'This ticket selection is no longer valid. Please choose your ticket again.'::TEXT;
            RETURN;
        END IF;

        IF v_type.is_active = FALSE THEN
            RETURN QUERY SELECT FALSE, NULL::UUID, NULL::TEXT[], 'unavailable'::TEXT,
                'Sorry, this ticket is no longer available.'::TEXT;
            RETURN;
        END IF;

        SELECT COALESCE(SUM((h.selected_tickets ->> v_request.id::TEXT)::INTEGER), 0)
        INTO v_held
        FROM checkout_holds h
        WHERE h.event_id = p_event_id
          AND h.status = 'pending'
          AND h.expires_at > now()
          AND h.buyer_id <> p_buyer_id
          AND h.selected_tickets ? v_request.id::TEXT;

        IF v_type.quantity - v_type.sold - v_held < v_request.qty THEN
            RETURN QUERY SELECT FALSE, NULL::UUID, NULL::TEXT[], 'unavailable'::TEXT,
                'Sorry, this ticket is no longer available.'::TEXT;
            RETURN;
        END IF;
    END LOOP;

    UPDATE checkout_holds
    SET status = 'expired'
    WHERE event_id = p_event_id
      AND status = 'pending'
      AND paid = FALSE
      AND expires_at <= now();

    INSERT INTO checkout_holds (
        event_id, buyer_id, selected_tickets, amount, payment_method, expires_at
    ) VALUES (
        p_event_id, p_buyer_id, p_selected_tickets, p_amount, p_payment_method,
        now() + interval '35 minutes'
    ) RETURNING id INTO v_hold_id;

    RETURN QUERY SELECT TRUE, v_hold_id, COALESCE(v_replaced, ARRAY[]::TEXT[]), NULL::TEXT, NULL::TEXT;
END;
$function$;
