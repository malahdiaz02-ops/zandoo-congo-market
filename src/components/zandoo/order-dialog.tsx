import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { Loader2, Minus, Plus } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { formatCDF } from "@/lib/format";
import type { PublicProduct } from "@/lib/products.functions";

export function OrderDialog({
  product,
  children,
}: {
  product: PublicProduct;
  children: ReactNode;
}) {
  const { session } = useAuth();
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [quantity, setQuantity] = useState(1);
  const [phone, setPhone] = useState("");
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);
  const max = Math.max(1, Math.min(product.stock, 1000));
  const userId = session?.user.id;

  useEffect(() => {
    if (!open || !userId || phone) return;
    void supabase
      .from("profiles")
      .select("phone")
      .eq("id", userId)
      .maybeSingle()
      .then(({ data }) => {
        if (data?.phone) setPhone(data.phone);
      });
  }, [open, userId, phone]);

  function onOpenChange(next: boolean) {
    setOpen(next);
    if (!next) {
      setDone(false);
      setQuantity(1);
    }
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!/^[+0-9 ]{9,20}$/.test(phone.trim()))
      return void toast.error("Numéro de téléphone invalide (ex : 0812345678)");
    setLoading(true);
    const { error } = await supabase.rpc("place_order", {
      _product_id: product.id,
      _quantity: quantity,
      _phone: phone.trim(),
    });
    setLoading(false);
    if (error) {
      console.error(error);
      return void toast.error(error.message || "Commande impossible. Réessayez.");
    }
    setDone(true);
    toast.success("Commande envoyée !");
    await queryClient.invalidateQueries({ queryKey: ["my-orders"] });
  }

  const header = (
    <DialogHeader>
      <DialogTitle>{done ? "Commande envoyée" : "Commander"}</DialogTitle>
      <DialogDescription>
        {product.name} · {formatCDF(product.price)} · par {product.storeName}
      </DialogDescription>
    </DialogHeader>
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent viewportAware className="max-w-sm">
        {!session ? (
          <div className="min-h-0 overflow-y-auto space-y-3 text-sm">
            {header}
            <p>Connectez-vous pour passer commande. Le vendeur pourra ensuite vous contacter.</p>
            <Button asChild className="w-full">
              <Link to="/auth" search={{ redirect: "/" }}>
                Se connecter
              </Link>
            </Button>
          </div>
        ) : done ? (
          <div className="min-h-0 overflow-y-auto space-y-3 text-sm">
            {header}
            <p>
              Votre commande est <strong>En attente</strong>. Le vendeur va la confirmer et vous
              appeler au {phone} pour la livraison.
            </p>
            <Button asChild variant="outline" className="w-full">
              <Link to="/commandes" onClick={() => setOpen(false)}>
                Voir mes commandes
              </Link>
            </Button>
          </div>
        ) : (
          <form onSubmit={onSubmit} className="flex min-h-0 flex-col gap-4">
            <div className="min-h-0 overflow-y-auto space-y-4">
            {header}
            <div className="space-y-1.5">
              <Label>Quantité</Label>
              <div className="flex items-center gap-3">
                <Button
                  type="button"
                  size="icon"
                  variant="outline"
                  aria-label="Moins"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                >
                  <Minus />
                </Button>
                <span className="w-8 text-center text-lg font-bold" aria-live="polite">
                  {quantity}
                </span>
                <Button
                  type="button"
                  size="icon"
                  variant="outline"
                  aria-label="Plus"
                  onClick={() => setQuantity((q) => Math.min(max, q + 1))}
                >
                  <Plus />
                </Button>
                <span className="text-xs text-muted-foreground">{product.stock} en stock</span>
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor={`order-phone-${product.id}`}>Votre téléphone</Label>
              <Input
                id={`order-phone-${product.id}`}
                type="tel"
                value={phone}
                maxLength={20}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="0812345678"
                className="h-11"
              />
              <p className="text-xs text-muted-foreground">
                Le vendeur vous appellera sur ce numéro.
              </p>
            </div>
            <div className="flex items-center justify-between rounded-lg bg-muted px-3 py-2">
              <span className="text-sm">Total</span>
              <span className="font-display text-lg font-bold text-primary">
                {formatCDF(product.price * quantity)}
              </span>
            </div>
            </div>
            <DialogFooter className="shrink-0 bg-background">
              <Button type="submit" size="lg" className="w-full" disabled={loading}>
                {loading && <Loader2 className="animate-spin" />} Confirmer la commande
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
