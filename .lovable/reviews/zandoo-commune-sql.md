# Ajout de la Commune des boutiques

Pour le filtre **Commune** (Gombe, Kintambo, Matonge, Bandal…) et la recherche par commune, la base doit savoir où se trouve chaque boutique. Aujourd'hui, cette information n'existe pas.

## Ce qui change
- Une nouvelle case **commune** sur chaque boutique (vide au départ).
- Le vendeur choisit sa commune dans son Espace Vendeur ; l'Admin peut aussi la modifier.
- Rien n'est supprimé ni modifié dans les données existantes. Les règles de sécurité actuelles (activation, Premium, essai) restent les mêmes.

## SQL exact

```sql
ALTER TABLE public.stores
  ADD COLUMN IF NOT EXISTS commune text
  CHECK (commune IS NULL OR char_length(commune) BETWEEN 2 AND 60);

CREATE INDEX IF NOT EXISTS stores_commune_idx ON public.stores (commune);
```
