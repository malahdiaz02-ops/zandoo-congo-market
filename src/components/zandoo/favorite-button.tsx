import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { Heart, Loader2 } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/auth";
import { favoritesQuery, setFavorite } from "@/lib/favorites";
import { cn } from "@/lib/utils";

export function FavoriteButton({ productId }: { productId: string }) {
  const { session, ready } = useAuth();
  const userId = session?.user.id ?? null;
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const query = favoritesQuery(userId);
  const { data, isPending, isError } = useQuery(query);
  const saved = data?.some((favorite) => favorite.productId === productId) ?? false;
  const mutation = useMutation({
    mutationFn: () => {
      if (!userId) throw new Error("Connexion nécessaire");
      return setFavorite(userId, productId, !saved);
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: query.queryKey }),
    onError: () => toast.error("Impossible de modifier les favoris. Réessayez."),
  });
  const label = saved ? "Retirer des favoris" : "Ajouter aux favoris";

  return (
    <Button
      type="button"
      variant="secondary"
      size="icon"
      className={cn("absolute bottom-2 right-2 z-10 size-11 bg-card shadow-sm", saved && "text-destructive hover:text-destructive")}
      aria-label={label}
      aria-pressed={saved}
      title={label}
      disabled={!ready || mutation.isPending || (!!userId && isPending)}
      onClick={(event) => {
        event.preventDefault();
        event.stopPropagation();
        if (!userId) {
          void navigate({ to: "/auth", search: { redirect: "/favoris" } });
          return;
        }
        if (isError) {
          toast.error("Impossible de charger les favoris. Réessayez.");
          void queryClient.invalidateQueries({ queryKey: query.queryKey });
          return;
        }
        mutation.mutate();
      }}
    >
      {mutation.isPending ? <Loader2 className="animate-spin" /> : <Heart className={cn("size-5", saved && "fill-current")} />}
    </Button>
  );
}