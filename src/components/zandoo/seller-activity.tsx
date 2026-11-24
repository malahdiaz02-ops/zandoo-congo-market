import { useQuery, useQueryClient } from "@tanstack/react-query";

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ContactsList, OrdersList } from "@/components/zandoo/activity";
import { supabase } from "@/integrations/supabase/client";

export function SellerActivity({ userId }: { userId: string }) {
  const queryClient = useQueryClient();
  const orders = useQuery({
    queryKey: ["seller-orders", userId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("orders")
        .select(
          "id, product_name, quantity, unit_price, total, client_name, client_phone, status, created_at",
        )
        .eq("seller_id", userId)
        .order("created_at", { ascending: false })
        .limit(100);
      if (error) throw error;
      return data;
    },
  });
  const contacts = useQuery({
    queryKey: ["seller-contacts", userId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("contacts")
        .select("id, product_name, client_id, client_name, created_at")
        .eq("seller_id", userId)
        .order("created_at", { ascending: false })
        .limit(100);
      if (error) throw error;
      return data;
    },
  });

  const pendingCount = (orders.data ?? []).filter((o) => o.status === "en_attente").length;

  return (
    <section className="space-y-3">
      <h2 className="text-xl font-bold">Mes commandes et contacts</h2>
      <Tabs defaultValue="orders">
        <TabsList className="mb-3 grid w-full grid-cols-2">
          <TabsTrigger value="orders">
            Commandes ({orders.data?.length ?? 0})
            {pendingCount > 0 && (
              <span className="ml-1.5 rounded-full bg-accent px-1.5 text-xs font-bold text-accent-foreground">
                {pendingCount}
              </span>
            )}
          </TabsTrigger>
          <TabsTrigger value="contacts">Contacts ({contacts.data?.length ?? 0})</TabsTrigger>
        </TabsList>
        <TabsContent value="orders">
          {orders.isPending ? (
            <p className="text-sm text-muted-foreground">Chargement…</p>
          ) : orders.isError ? (
            <p className="text-sm text-destructive">Impossible de charger vos commandes.</p>
          ) : (
            <OrdersList
              orders={orders.data}
              canAdvance
              onChanged={() =>
                queryClient.invalidateQueries({ queryKey: ["seller-orders", userId] })
              }
            />
          )}
        </TabsContent>
        <TabsContent value="contacts">
          {contacts.isPending ? (
            <p className="text-sm text-muted-foreground">Chargement…</p>
          ) : contacts.isError ? (
            <p className="text-sm text-destructive">Impossible de charger vos contacts.</p>
          ) : (
            <ContactsList contacts={contacts.data} />
          )}
        </TabsContent>
      </Tabs>
    </section>
  );
}
