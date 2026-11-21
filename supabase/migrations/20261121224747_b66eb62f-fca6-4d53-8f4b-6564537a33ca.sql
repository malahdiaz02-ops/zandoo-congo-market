-- 1. Nouvelle demande vendeur possible après un refus
ALTER TABLE public.seller_applications DROP CONSTRAINT seller_applications_user_id_key;
CREATE UNIQUE INDEX seller_applications_one_open_per_user
  ON public.seller_applications (user_id) WHERE status IN ('pending', 'approved');
CREATE INDEX IF NOT EXISTS seller_applications_user_id_idx ON public.seller_applications (user_id);

-- 2. Description de la boutique dans la demande
ALTER TABLE public.seller_applications ADD COLUMN store_description text;
ALTER TABLE public.seller_applications
  ADD CONSTRAINT seller_applications_lengths CHECK (
    char_length(identity_name) BETWEEN 2 AND 100
    AND char_length(phone) BETWEEN 6 AND 20
    AND char_length(store_name) BETWEEN 2 AND 80
    AND (store_description IS NULL OR char_length(store_description) <= 1000)
  );
GRANT INSERT (user_id, identity_name, phone, store_name, store_description)
  ON public.seller_applications TO authenticated;

-- 3. Numéro WhatsApp public de la boutique
ALTER TABLE public.stores ADD COLUMN whatsapp text;

-- 4. Stock et catégorie des produits
ALTER TABLE public.products ADD COLUMN stock integer NOT NULL DEFAULT 0;
ALTER TABLE public.products ADD COLUMN category text;
ALTER TABLE public.products
  ADD CONSTRAINT products_stock_check CHECK (stock >= 0),
  ADD CONSTRAINT products_lengths CHECK (
    char_length(name) BETWEEN 2 AND 120
    AND (description IS NULL OR char_length(description) <= 2000)
  );
CREATE INDEX IF NOT EXISTS products_active_created_idx ON public.products (created_at DESC) WHERE is_active = true;

-- 5. L'approbation reprend aussi la description et le téléphone (WhatsApp)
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
    INSERT INTO public.stores (owner_id, name, description, whatsapp, is_active)
    VALUES (app.user_id, app.store_name, app.store_description, app.phone, true)
    RETURNING id INTO sid;
  ELSE
    UPDATE public.stores
      SET is_active = true,
          name = app.store_name,
          description = COALESCE(app.store_description, description),
          whatsapp = app.phone
      WHERE id = sid;
  END IF;

  INSERT INTO public.user_roles (user_id, role) VALUES (app.user_id, 'vendeur')
  ON CONFLICT DO NOTHING;
  RETURN sid;
END $$;
REVOKE EXECUTE ON FUNCTION public.approve_seller_application(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.approve_seller_application(uuid) TO authenticated;

-- 6. Photos des produits : chaque vendeur approuvé ne dépose que dans son propre dossier
CREATE POLICY "Approved sellers upload own product images" ON storage.objects
  FOR INSERT TO authenticated WITH CHECK (
    bucket_id = 'product-images'
    AND (storage.foldername(name))[1] = auth.uid()::text
    AND EXISTS (SELECT 1 FROM public.stores s WHERE s.owner_id = auth.uid() AND s.is_active = true)
  );
CREATE POLICY "Sellers delete own product images" ON storage.objects
  FOR DELETE TO authenticated USING (
    bucket_id = 'product-images'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );