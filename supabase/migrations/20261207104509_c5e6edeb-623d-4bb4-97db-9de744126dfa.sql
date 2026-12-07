BEGIN;
ALTER TABLE public.stores
  ADD COLUMN cover_image_url text,
  ADD COLUMN seller_type text,
  ADD COLUMN physical_address text,
  ADD COLUMN show_address boolean;
COMMENT ON COLUMN public.stores.cover_image_url IS 'Couverture facultative de la boutique.';
COMMENT ON COLUMN public.stores.seller_type IS 'Type facultatif : physical ou online. NULL signifie non renseigné.';
COMMENT ON COLUMN public.stores.physical_address IS 'Adresse facultative, enregistrée uniquement si le vendeur accepte sa publication.';
COMMENT ON COLUMN public.stores.show_address IS 'Publication de l’adresse : uniquement lorsque la valeur est true.';
COMMIT;