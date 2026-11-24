import { useState } from "react";
import { format } from "date-fns";
import { fr } from "date-fns/locale";
import { ArrowRight, Loader2, MessageCircle, Phone } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { formatCDF } from "@/lib/format";
import { ORDER_STATUS, orderStatus, type OrderStatus } from "@/lib/premium";
import { cn } from "@/lib/utils";

export const dateTime = (d: string | null) =>
  d ? format(new Date(d), "d MMM yyyy 'à' HH:mm", { locale: fr }) : "";

export type ContactRow = {
  id: string;
  product_name: string;
  client_id: string | null;
  client_name: string | null;
  created_at: string;
  storeName?: string | null;
};

export type OrderRow = {
  id: string;
  product_name: string;
  quantity: number;
  unit_price: number;
  total: number;
  client_name: string | null;
  client_phone: string;
  status: string;
  created_at: string;
  storeName?: string | null;
};

function who(c: { client_id: string | null; client_name: string | null }) {
  if (c.client_name) return c.client_name;
  return c.client_id ? "Client sans nom" : "Visiteur non connecté";
}

function EmptyList({ text }: { text: string }) {
  return (
    <p className="rounded-xl border border-dashed bg-card p-6 text-center text-sm text-muted-foreground">
      {text}
    </p>
  );
}

export function ContactsList({ contacts }: { contacts: ContactRow[] }) {
  if (contacts.length === 0) return <EmptyList text="Aucun contact pour l'instant." />;
  return (
    <ul className="space-y-2">
      {contacts.map((c) => (
        <li key={c.id} className="flex items-start gap-3 rounded-xl border bg-card p-3 shadow-sm">
          <span className="grid size-9 shrink-0 place-items-center rounded-full bg-whatsapp/15 text-whatsapp">
            <MessageCircle className="size-4" aria-hidden="true" />
          </span>
          <div className="min-w-0 flex-1 text-sm">
            <p>
              <strong>{who(c)}</strong>
              {c.storeName ? (
                <>
                  {" "}
                  a contacté <strong>{c.storeName}</strong>
                </>
              ) : (
                " vous a contacté"
              )}
            </p>
            <p className="truncate text-muted-foreground">Produit : {c.product_name}</p>
            <p className="text-xs text-muted-foreground">{dateTime(c.created_at)}</p>
          </div>
        </li>
      ))}
    </ul>
  );
}

const statusStyle: Record<OrderStatus, string> = {
  en_attente: "bg-warning/20 text-warning-foreground",
  confirmee: "bg-primary/15 text-primary",
  livree: "bg-success/15 text-success",
};

export function OrderStatusBadge({ status }: { status: string }) {
  const s = orderStatus(status);
  return (
    <span className={cn("shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold", statusStyle[s])}>
      {ORDER_STATUS[s].label}
    </span>
  );
}

export function OrdersList({
  orders,
  canAdvance,
  onChanged,
}: {
  orders: OrderRow[];
  canAdvance: boolean;
  onChanged?: () => Promise<void> | void;
}) {
  if (orders.length === 0) return <EmptyList text="Aucune commande pour l'instant." />;
  return (
    <ul className="space-y-2">
      {orders.map((o) => (
        <OrderItem key={o.id} order={o} canAdvance={canAdvance} onChanged={onChanged} />
      ))}
    </ul>
  );
}

function OrderItem({
  order,
  canAdvance,
  onChanged,
}: {
  order: OrderRow;
  canAdvance: boolean;
  onChanged?: (() => Promise<void> | void) | undefined;
}) {
  const [busy, setBusy] = useState(false);
  const step = ORDER_STATUS[orderStatus(order.status)];

  async function advance() {
    setBusy(true);
    const { error } = await supabase.rpc("advance_order_status", { _order_id: order.id });
    setBusy(false);
    if (error) return void toast.error(error.message || "Modification impossible.");
    toast.success(
      step.next
        ? `Commande ${ORDER_STATUS[step.next].label.toLowerCase()}`
        : "Commande mise à jour",
    );
    await onChanged?.();
  }

  return (
    <li className="rounded-xl border bg-card p-3 shadow-sm">
      <div className="flex items-start justify-between gap-2">
        <p className="line-clamp-2 font-medium leading-snug">
          {order.quantity} × {order.product_name}
        </p>
        <OrderStatusBadge status={order.status} />
      </div>
      <p className="font-display font-bold text-primary">{formatCDF(Number(order.total))}</p>
      <div className="mt-1 space-y-0.5 text-sm text-muted-foreground">
        {order.storeName && <p>Boutique : {order.storeName}</p>}
        <p className="flex flex-wrap items-center gap-x-2">
          Client : {order.client_name ?? "Client sans nom"}
          <a
            href={`tel:${order.client_phone}`}
            className="inline-flex items-center gap-1 font-medium text-primary"
          >
            <Phone className="size-3.5" aria-hidden="true" /> {order.client_phone}
          </a>
        </p>
        <p className="text-xs">{dateTime(order.created_at)}</p>
      </div>
      {canAdvance && step.action && (
        <Button size="sm" className="mt-2" onClick={() => void advance()} disabled={busy}>
          {busy ? <Loader2 className="animate-spin" /> : <ArrowRight />} {step.action}
        </Button>
      )}
    </li>
  );
}
