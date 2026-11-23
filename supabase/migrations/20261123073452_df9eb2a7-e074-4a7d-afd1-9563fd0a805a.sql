-- 1. PREMIUM / ESSAI GRATUIT (colonnes ajoutées, rien supprimé)
ALTER TABLE public.stores
  ADD COLUMN IF NOT EXISTS trial_ends_at timestamptz,
  ADD COLUMN IF NOT EXISTS premium_until timestamptz;
UPDATE public.stores
  SET trial_ends_at = COALESCE(created_at, now()) + interval '30 days'
  WHERE trial_ends_at IS NULL;
CREATE INDEX IF NOT EXISTS stores_premium_until_idx ON public.stores (premium_until);

CREATE OR REPLACE FUNCTION public.guard_store_activation()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF current_user IN ('anon', 'authenticated') AND NOT public.is_admin() THEN
    IF TG_OP = 'INSERT' THEN
      NEW.is_active := false;
      NEW.trial_ends_at := NULL;
      NEW.premium_until := NULL;
    ELSE
      IF NEW.is_active IS DISTINCT FROM OLD.is_active THEN
        RAISE EXCEPTION 'Seul un admin peut approuver ou suspendre une boutique' USING ERRCODE = '42501';
      END IF;
      IF NEW.owner_id IS DISTINCT FROM OLD.owner_id THEN
        RAISE EXCEPTION 'Le propriétaire d''une boutique ne peut pas être changé' USING ERRCODE = '42501';
      END IF;
      IF NEW.trial_ends_at IS DISTINCT FROM OLD.trial_ends_at
         OR NEW.premium_until IS DISTINCT FROM OLD.premium_until THEN
        RAISE EXCEPTION 'Seul un admin peut modifier l''offre Premium' USING ERRCODE = '42501';
      END IF;
    END IF;
  END IF;
  RETURN NEW;
END $$;

CREATE OR REPLACE FUNCTION public.approve_seller_application(_application_id uuid)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  app public.seller_applications;
  sid uuid;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Seul un admin peut approuver un vendeur' USING ERRCODE = '42501';
  END IF;
  SELECT * INTO app FROM public.seller_applications WHERE id = _application_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Demande introuvable'; END IF;
  IF app.status <> 'pending' THEN RAISE EXCEPTION 'Cette demande a déjà été traitée'; END IF;

  UPDATE public.seller_applications SET status = 'approved' WHERE id = app.id;

  SELECT id INTO sid FROM public.stores WHERE owner_id = app.user_id ORDER BY created_at LIMIT 1;
  IF sid IS NULL THEN
    INSERT INTO public.stores (owner_id, name, description, whatsapp, is_active, trial_ends_at)
    VALUES (app.user_id, app.store_name, app.store_description, app.phone, true, now() + interval '30 days')
    RETURNING id INTO sid;
  ELSE
    UPDATE public.stores
      SET is_active = true,
          name = app.store_name,
          description = COALESCE(app.store_description, description),
          whatsapp = app.phone,
          trial_ends_at = COALESCE(trial_ends_at, now() + interval '30 days')
      WHERE id = sid;
  END IF;

  INSERT INTO public.user_roles (user_id, role) VALUES (app.user_id, 'vendeur')
  ON CONFLICT DO NOTHING;
  RETURN sid;
END $$;
REVOKE EXECUTE ON FUNCTION public.approve_seller_application(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.approve_seller_application(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.activate_premium(_store_id uuid)
RETURNS timestamptz LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  until_at timestamptz;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Seul un admin peut activer Premium' USING ERRCODE = '42501';
  END IF;
  UPDATE public.stores
    SET premium_until = GREATEST(COALESCE(premium_until, now()), now()) + interval '30 days'
    WHERE id = _store_id
    RETURNING premium_until INTO until_at;
  IF until_at IS NULL THEN RAISE EXCEPTION 'Boutique introuvable'; END IF;
  RETURN until_at;
END $$;
REVOKE EXECUTE ON FUNCTION public.activate_premium(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.activate_premium(uuid) TO authenticated;

-- 2. SUIVI DES CONTACTS
CREATE TABLE public.contacts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid REFERENCES public.products(id) ON DELETE SET NULL,
  product_name text NOT NULL,
  store_id uuid NOT NULL REFERENCES public.stores(id),
  seller_id uuid NOT NULL,
  client_id uuid,
  client_name text,
  channel text NOT NULL DEFAULT 'whatsapp',
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.contacts TO authenticated;
GRANT ALL ON public.contacts TO service_role;
ALTER TABLE public.contacts ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Sellers see own contacts, admin sees all" ON public.contacts
  FOR SELECT TO authenticated USING (seller_id = auth.uid() OR public.is_admin());
CREATE INDEX contacts_seller_created_idx ON public.contacts (seller_id, created_at DESC);
CREATE INDEX contacts_created_idx ON public.contacts (created_at DESC);
CREATE INDEX contacts_product_idx ON public.contacts (product_id);

CREATE OR REPLACE FUNCTION public.log_contact(_product_id uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  p record;
  uid uuid := auth.uid();
BEGIN
  SELECT pr.id, pr.name, s.id AS store_id, s.owner_id
    INTO p
    FROM public.products pr JOIN public.stores s ON s.id = pr.store_id
    WHERE pr.id = _product_id AND pr.is_active = true AND s.is_active = true;
  IF NOT FOUND THEN RETURN; END IF;
  -- Évite les doublons quand un même client clique plusieurs fois de suite
  IF uid IS NOT NULL AND EXISTS (
    SELECT 1 FROM public.contacts c
    WHERE c.client_id = uid AND c.product_id = p.id AND c.created_at > now() - interval '2 minutes'
  ) THEN RETURN; END IF;
  INSERT INTO public.contacts (product_id, product_name, store_id, seller_id, client_id, client_name)
  VALUES (p.id, p.name, p.store_id, p.owner_id, uid,
          (SELECT full_name FROM public.profiles WHERE id = uid));
END $$;
REVOKE EXECUTE ON FUNCTION public.log_contact(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.log_contact(uuid) TO anon, authenticated;

-- 3. COMMANDES
CREATE TABLE public.orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid REFERENCES public.products(id) ON DELETE SET NULL,
  product_name text NOT NULL,
  unit_price numeric NOT NULL,
  quantity integer NOT NULL DEFAULT 1 CHECK (quantity BETWEEN 1 AND 1000),
  total numeric NOT NULL,
  store_id uuid NOT NULL REFERENCES public.stores(id),
  seller_id uuid NOT NULL,
  client_id uuid NOT NULL,
  client_name text,
  client_phone text NOT NULL CHECK (char_length(client_phone) BETWEEN 6 AND 20),
  status text NOT NULL DEFAULT 'en_attente' CHECK (status IN ('en_attente', 'confirmee', 'livree')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.orders TO authenticated;
GRANT ALL ON public.orders TO service_role;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Clients, sellers and admin see their orders" ON public.orders
  FOR SELECT TO authenticated
  USING (client_id = auth.uid() OR seller_id = auth.uid() OR public.is_admin());
CREATE INDEX orders_seller_created_idx ON public.orders (seller_id, created_at DESC);
CREATE INDEX orders_client_created_idx ON public.orders (client_id, created_at DESC);
CREATE INDEX orders_created_idx ON public.orders (created_at DESC);
CREATE INDEX orders_product_idx ON public.orders (product_id);

CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END $$;
CREATE TRIGGER orders_set_updated_at BEFORE UPDATE ON public.orders
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE OR REPLACE FUNCTION public.place_order(_product_id uuid, _quantity integer, _phone text)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  p record;
  uid uuid := auth.uid();
  oid uuid;
  phone text := btrim(COALESCE(_phone, ''));
BEGIN
  IF uid IS NULL THEN
    RAISE EXCEPTION 'Connectez-vous pour commander' USING ERRCODE = '42501';
  END IF;
  IF _quantity IS NULL OR _quantity < 1 OR _quantity > 1000 THEN
    RAISE EXCEPTION 'Quantité invalide';
  END IF;
  IF phone !~ '^[+0-9 ]{6,20}$' THEN
    RAISE EXCEPTION 'Numéro de téléphone invalide';
  END IF;
  SELECT pr.id, pr.name, pr.price, pr.stock, s.id AS store_id, s.owner_id
    INTO p
    FROM public.products pr JOIN public.stores s ON s.id = pr.store_id
    WHERE pr.id = _product_id AND pr.is_active = true AND s.is_active = true;
  IF NOT FOUND THEN RAISE EXCEPTION 'Ce produit n''est plus disponible'; END IF;
  IF p.owner_id = uid THEN RAISE EXCEPTION 'Vous ne pouvez pas commander votre propre produit'; END IF;
  IF p.stock < _quantity THEN RAISE EXCEPTION 'Stock insuffisant'; END IF;

  INSERT INTO public.orders (product_id, product_name, unit_price, quantity, total, store_id, seller_id,
                             client_id, client_name, client_phone)
  VALUES (p.id, p.name, p.price, _quantity, p.price * _quantity, p.store_id, p.owner_id,
          uid, (SELECT full_name FROM public.profiles WHERE id = uid), phone)
  RETURNING id INTO oid;
  RETURN oid;
END $$;
REVOKE EXECUTE ON FUNCTION public.place_order(uuid, integer, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.place_order(uuid, integer, text) TO authenticated;

CREATE OR REPLACE FUNCTION public.advance_order_status(_order_id uuid)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  o public.orders;
  next_status text;
BEGIN
  SELECT * INTO o FROM public.orders WHERE id = _order_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Commande introuvable'; END IF;
  IF NOT (o.seller_id = auth.uid() OR public.is_admin()) THEN
    RAISE EXCEPTION 'Seul le vendeur ou l''admin peut modifier cette commande' USING ERRCODE = '42501';
  END IF;
  next_status := CASE o.status WHEN 'en_attente' THEN 'confirmee' WHEN 'confirmee' THEN 'livree' END;
  IF next_status IS NULL THEN RAISE EXCEPTION 'Cette commande est déjà livrée'; END IF;
  UPDATE public.orders SET status = next_status WHERE id = o.id;
  RETURN next_status;
END $$;
REVOKE EXECUTE ON FUNCTION public.advance_order_status(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.advance_order_status(uuid) TO authenticated;