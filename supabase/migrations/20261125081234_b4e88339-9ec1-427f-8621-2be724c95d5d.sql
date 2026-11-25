ALTER TABLE public.stores
  ADD COLUMN IF NOT EXISTS commune text
  CHECK (commune IS NULL OR char_length(commune) BETWEEN 2 AND 60);

CREATE INDEX IF NOT EXISTS stores_commune_idx ON public.stores (commune);