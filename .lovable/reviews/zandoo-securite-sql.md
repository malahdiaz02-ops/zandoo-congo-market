# Zandoo : corrections de sécurité proposées (pas encore appliquées)

**Aucune table et aucune donnée n'est supprimée.** La seule chose retirée est une **règle d'accès** : la règle trop permissive qui laisse un vendeur non approuvé ajouter des produits. La colonne `is_admin` des profils est conservée, mais l'application ne s'en sert plus.

Résumé :
1. Nouvelle table de rôles (client, vendeur, admin) et reprise de votre compte admin actuel.
2. Personne ne peut se donner lui-même le statut admin.
3. Seul un admin peut activer une boutique. L'approbation se fait en un clic : la demande est acceptée, la boutique est activée et la personne devient vendeur.
4. La base refuse les produits d'une boutique non approuvée.
5. Un profil Client est créé automatiquement à chaque inscription.
6. Ouverture contrôlée de l'accès aux tables, et fermeture de deux fonctions internes.

```sql
-- =========================================================
-- 1. RÔLES (table séparée, impossible à modifier soi-même)
-- =========================================================
DO $$ BEGIN
  CREATE TYPE public.app_role AS ENUM ('client', 'vendeur', 'admin');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE public.user_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role public.app_role NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, role)
);
GRANT SELECT ON public.user_roles TO authenticated;
GRANT ALL ON public.user_roles TO service_role;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role public.app_role)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role)
$$;

-- is_admin() lit désormais la table des rôles (plus la colonne du profil)
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT public.has_role(auth.uid(), 'admin')
$$;

CREATE POLICY "Users can view own roles" ON public.user_roles
  FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Admins can view all roles" ON public.user_roles
  FOR SELECT TO authenticated USING (public.is_admin());
-- Aucune règle d'ajout/modification : les rôles changent uniquement via les fonctions admin ci-dessous.

-- Reprise des données existantes (aucune perte)
INSERT INTO public.user_roles (user_id, role)
  SELECT id, 'admin' FROM public.profiles WHERE is_admin = true
  ON CONFLICT DO NOTHING;
INSERT INTO public.user_roles (user_id, role)
  SELECT id, 'client' FROM auth.users
  ON CONFLICT DO NOTHING;

-- =========================================================
-- 2. PROFILS : impossible de modifier is_admin depuis l'appli
-- =========================================================
GRANT SELECT ON public.profiles TO authenticated;
GRANT INSERT (id, full_name, phone) ON public.profiles TO authenticated;
GRANT UPDATE (full_name, phone) ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;

CREATE POLICY "Admins can view all profiles" ON public.profiles
  FOR SELECT TO authenticated USING (public.is_admin());

-- Profil + rôle Client créés automatiquement à l'inscription
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, phone)
  VALUES (NEW.id, NEW.raw_user_meta_data->>'full_name', NEW.raw_user_meta_data->>'phone')
  ON CONFLICT (id) DO NOTHING;
  INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'client')
  ON CONFLICT DO NOTHING;
  RETURN NEW;
END $$;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Profils manquants pour les comptes déjà existants
INSERT INTO public.profiles (id) SELECT id FROM auth.users ON CONFLICT (id) DO NOTHING;

-- =========================================================
-- 3. BOUTIQUES : seul un admin peut les activer
-- =========================================================
GRANT SELECT ON public.stores TO anon, authenticated;
GRANT INSERT, UPDATE ON public.stores TO authenticated;
GRANT ALL ON public.stores TO service_role;

CREATE POLICY "Admins can view all stores" ON public.stores
  FOR SELECT TO authenticated USING (public.is_admin());

CREATE OR REPLACE FUNCTION public.guard_store_activation()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF current_user IN ('anon', 'authenticated') AND NOT public.is_admin() THEN
    IF TG_OP = 'INSERT' THEN
      NEW.is_active := false;  -- une nouvelle boutique est toujours « en attente »
    ELSIF NEW.is_active IS DISTINCT FROM OLD.is_active THEN
      RAISE EXCEPTION 'Seul un admin peut approuver ou suspendre une boutique' USING ERRCODE = '42501';
    END IF;
    IF TG_OP = 'UPDATE' AND NEW.owner_id IS DISTINCT FROM OLD.owner_id THEN
      RAISE EXCEPTION 'Le propriétaire d''une boutique ne peut pas être changé' USING ERRCODE = '42501';
    END IF;
  END IF;
  RETURN NEW;
END $$;

CREATE TRIGGER guard_store_activation
  BEFORE INSERT OR UPDATE ON public.stores
  FOR EACH ROW EXECUTE FUNCTION public.guard_store_activation();

-- =========================================================
-- 4. PRODUITS : bloqués tant que la boutique n'est pas approuvée
-- =========================================================
-- Seule suppression : cette RÈGLE trop permissive (aucune donnée touchée).
-- La règle « Store owners can add products » (boutique active obligatoire) est conservée.
DROP POLICY "Store owners can insert products" ON public.products;

GRANT SELECT ON public.products TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.products TO authenticated;
GRANT ALL ON public.products TO service_role;

CREATE POLICY "Owners and admin can view products" ON public.products
  FOR SELECT TO authenticated USING (
    public.is_admin() OR EXISTS (
      SELECT 1 FROM public.stores s WHERE s.id = products.store_id AND s.owner_id = auth.uid()
    )
  );

CREATE OR REPLACE FUNCTION public.guard_product_publish()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF current_user IN ('anon', 'authenticated') AND NOT public.is_admin()
     AND NEW.is_active = true
     AND NOT EXISTS (SELECT 1 FROM public.stores s WHERE s.id = NEW.store_id AND s.is_active = true) THEN
    RAISE EXCEPTION 'Votre boutique doit être approuvée avant de publier des produits' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END $$;

CREATE TRIGGER guard_product_publish
  BEFORE INSERT OR UPDATE ON public.products
  FOR EACH ROW EXECUTE FUNCTION public.guard_product_publish();

-- =========================================================
-- 5. DEMANDES VENDEUR : statut forcé à « en attente », décision admin uniquement
-- =========================================================
GRANT SELECT ON public.seller_applications TO authenticated;
GRANT INSERT (user_id, identity_name, phone, store_name) ON public.seller_applications TO authenticated;
GRANT ALL ON public.seller_applications TO service_role;
-- Pas de modification directe : l'admin passe par les deux fonctions ci-dessous.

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
    INSERT INTO public.stores (owner_id, name, is_active)
    VALUES (app.user_id, app.store_name, true) RETURNING id INTO sid;
  ELSE
    UPDATE public.stores SET is_active = true WHERE id = sid;
  END IF;

  INSERT INTO public.user_roles (user_id, role) VALUES (app.user_id, 'vendeur')
  ON CONFLICT DO NOTHING;
  RETURN sid;
END $$;

CREATE OR REPLACE FUNCTION public.reject_seller_application(_application_id uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Seul un admin peut refuser un vendeur' USING ERRCODE = '42501';
  END IF;
  UPDATE public.seller_applications SET status = 'rejected'
  WHERE id = _application_id AND status = 'pending';
  IF NOT FOUND THEN RAISE EXCEPTION 'Demande introuvable ou déjà traitée'; END IF;
END $$;

-- =========================================================
-- 6. ACCÈS AUX FONCTIONS + performances
-- =========================================================
REVOKE EXECUTE ON FUNCTION public.rls_auto_enable() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.is_admin() FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.approve_seller_application(uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.reject_seller_application(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_admin() TO authenticated;
GRANT EXECUTE ON FUNCTION public.approve_seller_application(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.reject_seller_application(uuid) TO authenticated;

CREATE INDEX IF NOT EXISTS products_store_id_idx ON public.products (store_id);
CREATE INDEX IF NOT EXISTS stores_owner_id_idx ON public.stores (owner_id);
```

## À savoir
- Votre base n'autorise **qu'une seule demande vendeur par personne**, à vie. Une personne refusée ne peut donc pas refaire de demande. Je n'y touche pas pour l'instant. Dites-moi si vous voulez permettre une nouvelle demande après un refus.
- Les visiteurs non connectés peuvent seulement voir les boutiques approuvées et leurs produits publiés.
