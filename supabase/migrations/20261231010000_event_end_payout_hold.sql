-- Event end time, sales state, and payout snapshot.
-- Live create_event_with_details omits end_time and sales_state, so both
-- columns stay insert-safe: end_time is nullable and filled by a BEFORE INSERT
-- trigger, sales_state uses DEFAULT 'open'.

ALTER TABLE public.events
  ADD COLUMN IF NOT EXISTS end_time time without time zone,
  ADD COLUMN IF NOT EXISTS sales_state text DEFAULT 'open',
  ADD COLUMN IF NOT EXISTS payout_end_at timestamptz;

COMMENT ON COLUMN public.events.end_time IS 'When the event actually ends. Overnight when earlier than start time.';
COMMENT ON COLUMN public.events.sales_state IS 'Marketplace sales: open, paused, or closed.';
COMMENT ON COLUMN public.events.payout_end_at IS 'Frozen event end used for the payout hold once tickets have sold.';

UPDATE public.events
SET end_time = (time + interval '6 hours')::time
WHERE end_time IS NULL;

UPDATE public.events
SET sales_state = 'open'
WHERE sales_state IS NULL
   OR sales_state NOT IN ('open', 'paused', 'closed');

ALTER TABLE public.events
  ALTER COLUMN sales_state SET DEFAULT 'open',
  ALTER COLUMN sales_state SET NOT NULL;

ALTER TABLE public.events
  DROP CONSTRAINT IF EXISTS events_sales_state_check;
ALTER TABLE public.events
  ADD CONSTRAINT events_sales_state_check
  CHECK (sales_state IN ('open', 'paused', 'closed'));

CREATE OR REPLACE FUNCTION public.event_end_at(
  p_date date,
  p_time time,
  p_end_time time
)
RETURNS timestamptz
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT (
    (
      CASE
        WHEN p_end_time IS NOT NULL
         AND p_time IS NOT NULL
         AND p_end_time < p_time
          THEN p_date + 1
        ELSE p_date
      END
    ) + COALESCE(p_end_time, p_time, '00:00'::time)
  ) AT TIME ZONE 'Africa/Freetown';
$$;

CREATE OR REPLACE FUNCTION public.event_can_buy(p_event_id uuid)
RETURNS boolean
LANGUAGE plpgsql
STABLE
SET search_path TO 'public'
AS $$
DECLARE
  v_event public.events%ROWTYPE;
BEGIN
  SELECT * INTO v_event FROM public.events WHERE id = p_event_id;
  IF NOT FOUND THEN
    RETURN FALSE;
  END IF;
  RETURN lower(coalesce(v_event.status, '')) = 'published'
    AND lower(coalesce(v_event.sales_state, 'open')) = 'open'
    AND lower(coalesce(v_event.event_visibility, 'public')) = 'public'
    AND public.event_end_at(v_event.date, v_event.time, v_event.end_time) > now();
END;
$$;

CREATE OR REPLACE FUNCTION public.events_fill_end_time()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'public'
AS $$
BEGIN
  IF NEW.end_time IS NULL AND NEW.time IS NOT NULL THEN
    NEW.end_time := (NEW.time + interval '6 hours')::time;
  END IF;
  IF NEW.sales_state IS NULL THEN
    NEW.sales_state := 'open';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS events_fill_end_time ON public.events;
CREATE TRIGGER events_fill_end_time
  BEFORE INSERT ON public.events
  FOR EACH ROW
  EXECUTE FUNCTION public.events_fill_end_time();

CREATE OR REPLACE FUNCTION public.snapshot_event_payout_end()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'public'
AS $$
DECLARE
  v_event public.events%ROWTYPE;
BEGIN
  IF TG_TABLE_NAME = 'ticket_types' THEN
    IF lower(coalesce(NEW.name, '')) = 'private invite' THEN
      RETURN NEW;
    END IF;
    IF COALESCE(NEW.sold_quantity, 0) <= 0 THEN
      RETURN NEW;
    END IF;
    IF TG_OP = 'UPDATE' AND COALESCE(OLD.sold_quantity, 0) > 0 THEN
      RETURN NEW;
    END IF;
    SELECT * INTO v_event FROM public.events WHERE id = NEW.event_id;
  ELSE
    RETURN NEW;
  END IF;

  IF v_event.id IS NULL OR v_event.payout_end_at IS NOT NULL THEN
    RETURN NEW;
  END IF;

  UPDATE public.events
  SET payout_end_at = public.event_end_at(v_event.date, v_event.time, v_event.end_time)
  WHERE id = v_event.id
    AND payout_end_at IS NULL;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS ticket_types_snapshot_payout_end ON public.ticket_types;
CREATE TRIGGER ticket_types_snapshot_payout_end
  AFTER INSERT OR UPDATE OF sold_quantity ON public.ticket_types
  FOR EACH ROW
  EXECUTE FUNCTION public.snapshot_event_payout_end();

UPDATE public.events e
SET payout_end_at = public.event_end_at(e.date, e.time, e.end_time)
WHERE e.payout_end_at IS NULL
  AND EXISTS (
    SELECT 1
    FROM public.ticket_types t
    WHERE t.event_id = e.id
      AND lower(coalesce(t.name, '')) <> 'private invite'
      AND COALESCE(t.sold_quantity, 0) > 0
  );

DROP FUNCTION IF EXISTS public.create_event_with_details(
  uuid, text, text, date, time without time zone, text, text, text, text[], text, text, text, jsonb, uuid, boolean, text, integer, text, text, text, jsonb, jsonb, jsonb, jsonb
);

CREATE OR REPLACE FUNCTION public.create_event_with_details(
  p_user_id uuid,
  p_name text,
  p_description text,
  p_date date,
  p_time time without time zone,
  p_location text,
  p_venue_address text DEFAULT NULL,
  p_category text DEFAULT NULL,
  p_tags text[] DEFAULT NULL,
  p_organizer text DEFAULT NULL,
  p_contact_email text DEFAULT NULL,
  p_website text DEFAULT NULL,
  p_social_media jsonb DEFAULT '{}'::jsonb,
  p_image_id uuid DEFAULT NULL,
  p_is_free_event boolean DEFAULT false,
  p_seating_type text DEFAULT 'general',
  p_total_capacity integer DEFAULT NULL,
  p_audience_type text DEFAULT 'all-ages',
  p_event_visibility text DEFAULT 'public',
  p_status text DEFAULT 'draft',
  p_ticket_design_config jsonb DEFAULT NULL,
  p_ticket_types jsonb DEFAULT '[]'::jsonb,
  p_venue_sections jsonb DEFAULT '[]'::jsonb,
  p_seating_options jsonb DEFAULT '{}'::jsonb,
  p_end_time time without time zone DEFAULT NULL
)
RETURNS TABLE(success boolean, event_id uuid, message text)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
    v_event_id UUID;
    v_ticket_type JSONB;
    v_venue_section JSONB;
BEGIN
    INSERT INTO events (
        user_id, name, description, date, time, end_time, location, venue_address,
        category, tags, organizer, contact_email, website, social_media,
        image_id, is_free_event, seating_type, total_capacity,
        audience_type, event_visibility, status, published_at, ticket_design_config
    ) VALUES (
        p_user_id, p_name, p_description, p_date, p_time, p_end_time, p_location, p_venue_address,
        p_category, p_tags, p_organizer, p_contact_email, p_website, p_social_media,
        p_image_id, p_is_free_event, p_seating_type, p_total_capacity,
        p_audience_type, p_event_visibility, p_status,
        CASE WHEN p_status = 'published' THEN NOW() ELSE NULL END,
        p_ticket_design_config
    ) RETURNING id INTO v_event_id;

    FOR v_ticket_type IN SELECT * FROM jsonb_array_elements(p_ticket_types)
    LOOP
        INSERT INTO ticket_types (
            event_id, name, description, price, quantity, benefits
        ) VALUES (
            v_event_id,
            v_ticket_type->>'name',
            v_ticket_type->>'description',
            (v_ticket_type->>'price')::DECIMAL,
            (v_ticket_type->>'quantity')::INTEGER,
            ARRAY(SELECT jsonb_array_elements_text(v_ticket_type->'benefits'))
        );
    END LOOP;

    FOR v_venue_section IN SELECT * FROM jsonb_array_elements(p_venue_sections)
    LOOP
        INSERT INTO venue_sections (
            event_id, name, description, capacity, price, seating_chart_data
        ) VALUES (
            v_event_id,
            v_venue_section->>'name',
            v_venue_section->>'description',
            (v_venue_section->>'capacity')::INTEGER,
            (v_venue_section->>'price')::DECIMAL,
            v_venue_section->'seating_chart_data'
        );
    END LOOP;

    INSERT INTO seating_options (
        event_id, allow_seat_selection, max_seats_per_order, reserved_seating, has_seating_chart
    ) VALUES (
        v_event_id,
        COALESCE((p_seating_options->>'allow_seat_selection')::BOOLEAN, FALSE),
        COALESCE((p_seating_options->>'max_seats_per_order')::INTEGER, 4),
        COALESCE((p_seating_options->>'reserved_seating')::BOOLEAN, FALSE),
        COALESCE((p_seating_options->>'has_seating_chart')::BOOLEAN, FALSE)
    );

    RETURN QUERY SELECT TRUE, v_event_id, 'Event created successfully'::TEXT;
END;
$$;

REVOKE ALL ON FUNCTION public.create_event_with_details(
  uuid, text, text, date, time without time zone, text, text, text, text[], text, text, text, jsonb, uuid, boolean, text, integer, text, text, text, jsonb, jsonb, jsonb, jsonb, time without time zone
) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.create_event_with_details(
  uuid, text, text, date, time without time zone, text, text, text, text[], text, text, text, jsonb, uuid, boolean, text, integer, text, text, text, jsonb, jsonb, jsonb, jsonb, time without time zone
) TO postgres, service_role;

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

CREATE OR REPLACE FUNCTION public.create_free_ticket_order_with_items(
  p_event_id uuid,
  p_buyer_wallet_address text,
  p_buyer_name text,
  p_order_number text,
  p_ticket_details jsonb
)
RETURNS TABLE(success boolean, order_id uuid, tickets_claimed integer, error_message text)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
    v_order_id UUID;
    v_ticket_claimed_count INTEGER := 0;
    v_ticket_detail JSONB;
    v_ticket_type_id UUID;
    v_quantity INTEGER;
    v_price DECIMAL(10,2);
    v_available_quantity INTEGER;
    v_order_item_id UUID;
    v_guest_id UUID;
    v_ticket_number TEXT;
    v_guest_name TEXT;
    v_first_name TEXT;
    v_last_name TEXT;
    v_request RECORD;
BEGIN
    BEGIN
        IF NOT public.event_can_buy(p_event_id) THEN
            RETURN QUERY SELECT FALSE, NULL::UUID, 0, 'Tickets for this event are not on sale.'::TEXT;
            RETURN;
        END IF;

        FOR v_request IN
            SELECT (d->>'id')::UUID AS id, SUM((d->>'quantity')::INTEGER) AS qty
            FROM jsonb_array_elements(p_ticket_details) d
            GROUP BY 1
            ORDER BY 1
        LOOP
            SELECT quantity - sold_quantity INTO v_available_quantity
            FROM ticket_types
            WHERE id = v_request.id AND event_id = p_event_id
            FOR UPDATE;

            IF v_available_quantity IS NULL OR v_available_quantity < v_request.qty THEN
                RETURN QUERY SELECT FALSE, NULL::UUID, 0, 'Not enough tickets available for ticket type'::TEXT;
                RETURN;
            END IF;
        END LOOP;

        INSERT INTO orders (
            event_id,
            buyer_wallet_address,
            buyer_name,
            order_number,
            total_amount,
            currency,
            payment_method,
            payment_status,
            order_status
        ) VALUES (
            p_event_id,
            p_buyer_wallet_address,
            p_buyer_name,
            p_order_number,
            0.00,
            'USD',
            'free',
            'completed',
            'confirmed'
        ) RETURNING id INTO v_order_id;

        FOR v_ticket_detail IN SELECT * FROM jsonb_array_elements(p_ticket_details)
        LOOP
            v_ticket_type_id := (v_ticket_detail->>'id')::UUID;
            v_quantity := (v_ticket_detail->>'quantity')::INTEGER;
            v_price := (v_ticket_detail->>'price')::DECIMAL(10,2);

            FOR i IN 1..v_quantity LOOP
                INSERT INTO order_items (
                    order_id,
                    ticket_type_id,
                    quantity,
                    unit_price,
                    total_price,
                    current_owner
                ) VALUES (
                    v_order_id,
                    v_ticket_type_id,
                    1,
                    v_price,
                    v_price,
                    p_buyer_wallet_address
                ) RETURNING id INTO v_order_item_id;

                v_ticket_number := 'TIX-' || v_order_item_id::text;

                v_guest_name := COALESCE(p_buyer_name, 'Free Ticket User');
                v_first_name := split_part(v_guest_name, ' ', 1);
                v_last_name := CASE
                    WHEN position(' ' in v_guest_name) > 0 THEN
                        substring(v_guest_name from position(' ' in v_guest_name) + 1)
                    ELSE 'Guest'
                END;

                INSERT INTO guests (
                    event_id,
                    ticket_type_id,
                    first_name,
                    last_name,
                    wallet_address,
                    ticket_number,
                    status
                ) VALUES (
                    p_event_id,
                    v_ticket_type_id,
                    v_first_name,
                    v_last_name,
                    p_buyer_wallet_address,
                    v_ticket_number,
                    'confirmed'
                ) RETURNING id INTO v_guest_id;

                UPDATE order_items
                SET guest_id = v_guest_id
                WHERE id = v_order_item_id;
            END LOOP;

            v_ticket_claimed_count := v_ticket_claimed_count + v_quantity;
        END LOOP;

        RETURN QUERY SELECT TRUE, v_order_id, v_ticket_claimed_count, NULL::TEXT;

    EXCEPTION WHEN OTHERS THEN
        RETURN QUERY SELECT FALSE, NULL::UUID, 0, SQLERRM::TEXT;
    END;
END;
$function$;

CREATE OR REPLACE FUNCTION public.transfer_order_item(
  p_order_item_id uuid,
  p_from_user_id uuid,
  p_to_username text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_item record;
  v_guest record;
  v_event record;
  v_to record;
  v_username text := lower(regexp_replace(trim(coalesce(p_to_username, '')), '^@', ''));
  v_pay_status text;
  v_is_free boolean;
  v_transfer_id uuid;
  v_reference text;
BEGIN
  IF p_order_item_id IS NULL OR p_from_user_id IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'error_code', 'not_owner');
  END IF;

  SELECT oi.id, oi.owner_user_id, oi.quantity, oi.check_in_time, oi.guest_id,
         o.event_id, o.payment_status, o.payment_method, o.total_amount
    INTO v_item
    FROM order_items oi
    JOIN orders o ON o.id = oi.order_id
   WHERE oi.id = p_order_item_id
   FOR UPDATE OF oi;

  IF NOT FOUND OR v_item.owner_user_id IS DISTINCT FROM p_from_user_id THEN
    RETURN jsonb_build_object('ok', false, 'error_code', 'not_owner');
  END IF;

  v_pay_status := lower(coalesce(v_item.payment_status, ''));
  v_is_free := lower(coalesce(v_item.payment_method, '')) = 'free'
    OR coalesce(v_item.total_amount, 0) = 0;
  IF NOT (
    v_pay_status IN ('completed', 'paid', 'confirmed')
    OR (v_is_free AND v_pay_status = '')
  ) THEN
    RETURN jsonb_build_object('ok', false, 'error_code', 'order_not_fulfilled');
  END IF;

  IF v_item.quantity IS DISTINCT FROM 1 THEN
    RETURN jsonb_build_object('ok', false, 'error_code', 'not_single');
  END IF;

  IF v_item.guest_id IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'error_code', 'no_guest');
  END IF;

  SELECT g.id, g.status, g.check_in_time
    INTO v_guest
    FROM guests g
   WHERE g.id = v_item.guest_id
   FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'error_code', 'no_guest');
  END IF;

  IF v_item.check_in_time IS NOT NULL
     OR v_guest.check_in_time IS NOT NULL
     OR lower(coalesce(v_guest.status, '')) IN ('checked-in', 'checked_in') THEN
    RETURN jsonb_build_object('ok', false, 'error_code', 'checked_in');
  END IF;

  SELECT e.date, e.time, e.end_time INTO v_event FROM events e WHERE e.id = v_item.event_id;
  IF NOT FOUND
     OR v_event.date IS NULL
     OR public.event_end_at(v_event.date, v_event.time, v_event.end_time) <= now() THEN
    RETURN jsonb_build_object('ok', false, 'error_code', 'event_ended');
  END IF;

  SELECT w.id, w.username, w.is_active, w.linked_auth_user_id
    INTO v_to
    FROM web3_users w
   WHERE w.username = v_username;

  IF v_username = '' OR NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'error_code', 'recipient_not_found');
  END IF;
  IF v_to.is_active IS FALSE THEN
    RETURN jsonb_build_object('ok', false, 'error_code', 'recipient_inactive');
  END IF;
  IF v_to.linked_auth_user_id IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'error_code', 'recipient_unlinked');
  END IF;
  IF v_to.linked_auth_user_id = p_from_user_id THEN
    RETURN jsonb_build_object('ok', false, 'error_code', 'self_transfer');
  END IF;

  UPDATE order_items
     SET owner_user_id = v_to.linked_auth_user_id
   WHERE id = v_item.id;

  UPDATE guests
     SET qr_token = replace(gen_random_uuid()::text, '-', ''),
         first_name = v_to.username,
         last_name = 'Guest',
         email = NULL,
         phone = NULL,
         updated_at = now()
   WHERE id = v_guest.id;

  FOR attempt IN 1..3 LOOP
    BEGIN
      INSERT INTO ticket_transfers (order_item_id, event_id, from_user_id, to_user_id, to_username)
      VALUES (v_item.id, v_item.event_id, p_from_user_id, v_to.linked_auth_user_id, v_to.username)
      RETURNING id, reference INTO v_transfer_id, v_reference;
      EXIT;
    EXCEPTION WHEN unique_violation THEN
      IF attempt = 3 THEN
        RAISE;
      END IF;
    END;
  END LOOP;

  RETURN jsonb_build_object(
    'ok', true,
    'transfer_id', v_transfer_id,
    'reference', v_reference,
    'to_username', v_to.username
  );
END;
$function$;
