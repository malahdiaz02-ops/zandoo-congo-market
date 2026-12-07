import { useState, type FormEvent, type ReactNode } from "react";
import { queryOptions, useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, useRouter } from "@tanstack/react-router";
import { Eye, EyeOff, ImagePlus, Loader2, PackagePlus, Store, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { z } from "zod";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { SellerActivity } from "@/components/zandoo/seller-activity";
import { PremiumPanel } from "@/components/zandoo/premium-panel";
import { StatusCard } from "@/components/zandoo/status-card";
import { BoutiqueForm } from "@/components/zandoo/boutique-form";
import { supabase } from "@/integrations/supabase/client";
import { CATEGORIES, categoryLabel } from "@/lib/categories";
import { COMMUNES } from "@/lib/communes";
import { formatCDF } from "@/lib/format";

const overviewQuery = (userId: string) =>
  queryOptions({
    queryKey: ["seller-overview", userId],
    queryFn: async () => {
      const [apps, store, profile] = await Promise.all([
        supabase
          .from("seller_applications")
          .select("id, status, store_name, phone, store_description, created_at")
          .eq("user_id", userId)
          .order("created_at", { ascending: false })
          .limit(1),
        supabase
          .from("stores")
          .select("id, name, description, whatsapp, is_active, trial_ends_at, premium_until, commune, cover_image_url, seller_type, physical_address, show_address")
          .eq("owner_id", userId)
          .order("created_at")
          .limit(1)
          .maybeSingle(),
        supabase.from("profiles").select("full_name, phone").eq("id", userId).maybeSingle(),
      ]);
      if (apps.error) throw apps.error;
      if (store.error) throw store.error;
      return {
        application: apps.data[0] ?? null,
        store: store.data,
        profile: profile.data ?? null,
      };
    },
  });

export const Route = createFileRoute("/_authenticated/vendeur")({
  loader: ({ context }) => context.queryClient.ensureQueryData(overviewQuery(context.user.id)),
  head: () => ({
    meta: [
      { title: "Espace vendeur — Zandoo" },
      {
        name: "description",
        content: "Ouvrez votre boutique Zandoo, suivez votre demande et publiez vos produits.",
      },
      { property: "og:title", content: "Espace vendeur — Zandoo" },
      { property: "og:description", content: "Vendez vos produits partout en RDC avec Zandoo." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: SellerPage,
  errorComponent: SellerError,
  notFoundComponent: () => <p className="p-8 text-center">Espace vendeur introuvable.</p>,
});

function SellerError() {
  const router = useRouter();
  return (
    <div className="mx-auto max-w-md p-8 text-center">
      <p className="mb-4">Impossible de charger votre espace vendeur.</p>
      <Button onClick={() => void router.invalidate()}>Réessayer</Button>
    </div>
  );
}

function SellerPage() {
  const { user } = Route.useRouteContext();
  const { data } = useSuspenseQuery(overviewQuery(user.id));
  const [showForm, setShowForm] = useState(false);
  const { application, store } = data;

  let content;
  if (!application || (application.status === "rejected" && showForm)) {
    content =
      application?.status === "rejected" || showForm ? (
        <ApplicationForm
          userId={user.id}
          profile={data.profile}
          onDone={() => setShowForm(false)}
        />
      ) : (
        <BecomeSeller onStart={() => setShowForm(true)} />
      );
  } else if (application.status === "pending") {
    content = (
      <StatusCard status="pending" title="Demande en cours d'examen">
        Votre demande pour la boutique{" "}
        <strong className="text-foreground">{application.store_name}</strong> a bien été envoyée. Un
        administrateur Zandoo va la vérifier. Vous pourrez publier vos produits dès qu'elle sera
        approuvée.
      </StatusCard>
    );
  } else if (application.status === "rejected") {
    content = (
      <div className="space-y-4">
        <StatusCard status="rejected" title="Demande refusée">
          Votre demande pour <strong className="text-foreground">{application.store_name}</strong>{" "}
          n'a pas été acceptée. Vérifiez vos informations et envoyez une nouvelle demande.
        </StatusCard>
        <Button onClick={() => setShowForm(true)}>Refaire une demande</Button>
      </div>
    );
  } else if (!store || !store.is_active) {
    content = (
      <StatusCard status="rejected" title="Boutique suspendue">
        Votre boutique est momentanément suspendue par l'administration Zandoo. Vos produits ne sont
        plus visibles. Contactez-nous pour la réactiver.
      </StatusCard>
    );
  } else {
    content = (
      <div className="space-y-6">
        <StatusCard status="approved" title={store.name}>
          Votre boutique est active. Les clients vous contactent au{" "}
          {store.whatsapp ?? "numéro de votre demande"} sur WhatsApp.
        </StatusCard>
        <CommunePicker storeId={store.id} userId={user.id} value={store.commune} />
        <BoutiqueForm key={store.id} store={store} userId={user.id} />
        <PremiumPanel store={store} />
        <SellerActivity userId={user.id} />
        <ProductForm userId={user.id} storeId={store.id} />
        <ProductList storeId={store.id} />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-6">
      <h1 className="mb-4 text-2xl font-extrabold sm:text-3xl">Espace vendeur</h1>
      {content}
    </div>
  );
}

function BecomeSeller({ onStart }: { onStart: () => void }) {
  return (
    <div className="overflow-hidden rounded-2xl border bg-card shadow-sm">
      <div className="bg-brand-deep p-6 text-brand-deep-foreground">
        <Store className="mb-3 size-10 text-accent" aria-hidden="true" />
        <h2 className="text-2xl font-extrabold">Vendez sur Zandoo</h2>
        <p className="mt-1 text-brand-deep-foreground/80">
          Présentez vos produits à des milliers de clients en RDC. Ils vous contactent directement
          sur WhatsApp.
        </p>
      </div>
      <div className="space-y-4 p-6">
        <ol className="space-y-2 text-sm">
          <li>
            <strong>1.</strong> Remplissez votre demande (2 minutes).
          </li>
          <li>
            <strong>2.</strong> L'équipe Zandoo vérifie et approuve votre boutique.
          </li>
          <li>
            <strong>3.</strong> Publiez vos produits avec photo, prix et stock.
          </li>
        </ol>
        <Button size="lg" className="w-full sm:w-auto" onClick={onStart}>
          Devenir Vendeur
        </Button>
      </div>
    </div>
  );
}

const applicationSchema = z.object({
  identity_name: z.string().trim().min(2, "Entrez votre nom complet").max(100),
  store_name: z.string().trim().min(2, "Entrez le nom de votre boutique").max(80),
  phone: z
    .string()
    .trim()
    .regex(/^[+0-9 ]{9,20}$/, "Numéro WhatsApp invalide (ex : 0812345678)"),
  store_description: z.string().trim().max(1000, "1000 caractères maximum"),
});

function ApplicationForm({
  userId,
  profile,
  onDone,
}: {
  userId: string;
  profile: { full_name: string | null; phone: string | null } | null;
  onDone: () => void;
}) {
  const queryClient = useQueryClient();
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const parsed = applicationSchema.safeParse({
      identity_name: f.get("identity_name"),
      store_name: f.get("store_name"),
      phone: f.get("phone"),
      store_description: f.get("store_description") ?? "",
    });
    if (!parsed.success)
      return void toast.error(parsed.error.issues[0]?.message ?? "Formulaire invalide");
    setLoading(true);
    const { error } = await supabase.from("seller_applications").insert({
      user_id: userId,
      identity_name: parsed.data.identity_name,
      store_name: parsed.data.store_name,
      phone: parsed.data.phone,
      store_description: parsed.data.store_description || null,
    });
    setLoading(false);
    if (error) {
      console.error(error);
      return void toast.error(
        error.code === "23505"
          ? "Vous avez déjà une demande en cours."
          : "Envoi impossible. Réessayez.",
      );
    }
    toast.success("Demande envoyée ! Nous vous répondons rapidement.");
    onDone();
    await queryClient.invalidateQueries({ queryKey: ["seller-overview", userId] });
  }

  return (
    <form
      onSubmit={onSubmit}
      className="space-y-4 rounded-2xl border bg-card p-5 shadow-sm"
      noValidate
    >
      <div>
        <h2 className="text-xl font-bold">Demande pour devenir vendeur</h2>
        <p className="text-sm text-muted-foreground">
          Ces informations seront vérifiées par l'équipe Zandoo.
        </p>
      </div>
      <FormField label="Nom de la boutique" htmlFor="store_name">
        <Input
          id="store_name"
          name="store_name"
          maxLength={80}
          placeholder="Ex : Mama Pagnes Kinshasa"
          className="h-11"
        />
      </FormField>
      <FormField
        label="Téléphone WhatsApp"
        htmlFor="phone"
        hint="Les clients vous contacteront sur ce numéro."
      >
        <Input
          id="phone"
          name="phone"
          type="tel"
          maxLength={20}
          defaultValue={profile?.phone ?? ""}
          placeholder="0812345678"
          className="h-11"
        />
      </FormField>
      <FormField label="Description de la boutique" htmlFor="store_description">
        <Textarea
          id="store_description"
          name="store_description"
          maxLength={1000}
          rows={3}
          placeholder="Ce que vous vendez, votre ville, la livraison…"
        />
      </FormField>
      <FormField label="Votre nom complet" htmlFor="identity_name">
        <Input
          id="identity_name"
          name="identity_name"
          maxLength={100}
          defaultValue={profile?.full_name ?? ""}
          className="h-11"
        />
      </FormField>
      <Button type="submit" size="lg" className="w-full" disabled={loading}>
        {loading && <Loader2 className="animate-spin" />} Envoyer ma demande
      </Button>
    </form>
  );
}

function FormField({
  label,
  htmlFor,
  hint,
  children,
}: {
  label: string;
  htmlFor: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={htmlFor}>{label}</Label>
      {children}
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

const productSchema = z.object({
  name: z.string().trim().min(2, "Entrez le nom du produit").max(120),
  price: z.coerce
    .number({ invalid_type_error: "Prix invalide" })
    .positive("Le prix doit être supérieur à 0")
    .max(1_000_000_000),
  stock: z.coerce.number().int("Stock invalide").min(0, "Stock invalide").max(1_000_000),
  category: z
    .string()
    .refine((v) => CATEGORIES.some((c) => c.slug === v), "Choisissez une catégorie"),
  description: z.string().trim().max(2000),
});

const IMAGE_TYPES: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

function ProductForm({ userId, storeId }: { userId: string; storeId: string }) {
  const queryClient = useQueryClient();
  const [category, setCategory] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  function onFile(next: File | null) {
    if (preview) URL.revokeObjectURL(preview);
    if (next && !IMAGE_TYPES[next.type]) {
      toast.error("Photo au format JPG, PNG ou WEBP uniquement.");
      return;
    }
    if (next && next.size > 5 * 1024 * 1024) {
      toast.error("La photo doit faire moins de 5 Mo.");
      return;
    }
    setFile(next);
    setPreview(next ? URL.createObjectURL(next) : null);
  }

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formEl = e.currentTarget;
    const f = new FormData(formEl);
    const parsed = productSchema.safeParse({
      name: f.get("name"),
      price: f.get("price"),
      stock: f.get("stock"),
      category,
      description: f.get("description") ?? "",
    });
    if (!parsed.success)
      return void toast.error(parsed.error.issues[0]?.message ?? "Formulaire invalide");
    if (!file) return void toast.error("Ajoutez une photo du produit.");

    setLoading(true);
    const path = `${userId}/${crypto.randomUUID()}.${IMAGE_TYPES[file.type]}`;
    const upload = await supabase.storage
      .from("product-images")
      .upload(path, file, { contentType: file.type });
    if (upload.error) {
      setLoading(false);
      console.error(upload.error);
      return void toast.error("Envoi de la photo impossible. Réessayez.");
    }
    const { error } = await supabase.from("products").insert({
      store_id: storeId,
      name: parsed.data.name,
      price: parsed.data.price,
      stock: parsed.data.stock,
      category: parsed.data.category,
      description: parsed.data.description || null,
      image_url: path,
      is_active: true,
    });
    setLoading(false);
    if (error) {
      console.error(error);
      await supabase.storage.from("product-images").remove([path]);
      return void toast.error("Publication impossible. Votre boutique est-elle bien approuvée ?");
    }
    toast.success("Produit publié !");
    formEl.reset();
    setCategory("");
    onFile(null);
    await queryClient.invalidateQueries({ queryKey: ["seller-products", storeId] });
    await queryClient.invalidateQueries({ queryKey: ["published-products"] });
  }

  return (
    <form
      onSubmit={onSubmit}
      className="space-y-4 rounded-2xl border bg-card p-5 shadow-sm"
      noValidate
    >
      <div className="flex items-center gap-2">
        <PackagePlus className="size-5 text-primary" aria-hidden="true" />
        <h2 className="text-xl font-bold">Ajouter un produit</h2>
      </div>

      <label
        htmlFor="photo"
        className="flex aspect-[4/3] cursor-pointer flex-col items-center justify-center gap-2 overflow-hidden rounded-xl border-2 border-dashed bg-muted text-sm text-muted-foreground transition-colors hover:border-primary sm:aspect-[16/7]"
      >
        {preview ? (
          <img src={preview} alt="Aperçu du produit" className="size-full object-cover" />
        ) : (
          <>
            <ImagePlus className="size-8" aria-hidden="true" />
            <span className="font-medium">Ajouter une photo</span>
            <span className="text-xs">Photo JPG, PNG, WEBP - 5 Mo max</span>
          </>
        )}
      </label>
      <input
        id="photo"
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="sr-only"
        onChange={(e) => onFile(e.target.files?.[0] ?? null)}
      />
      {preview && <p className="text-xs text-muted-foreground">Photo JPG, PNG, WEBP - 5 Mo max</p>}

      <FormField label="Nom du produit" htmlFor="p-name">
        <Input
          id="p-name"
          name="name"
          maxLength={120}
          placeholder="Ex : Samsung Galaxy A15"
          className="h-11"
        />
      </FormField>
      <div className="grid grid-cols-2 gap-3">
        <FormField label="Prix (CDF)" htmlFor="p-price">
          <Input
            id="p-price"
            name="price"
            type="number"
            inputMode="numeric"
            min={1}
            step={1}
            placeholder="150000"
            className="h-11"
          />
        </FormField>
        <FormField label="Stock" htmlFor="p-stock">
          <Input
            id="p-stock"
            name="stock"
            type="number"
            inputMode="numeric"
            min={0}
            step={1}
            defaultValue={1}
            className="h-11"
          />
        </FormField>
      </div>
      <FormField label="Catégorie" htmlFor="p-category">
        <Select value={category} onValueChange={setCategory}>
          <SelectTrigger id="p-category" className="h-11">
            <SelectValue placeholder="Choisir une catégorie" />
          </SelectTrigger>
          <SelectContent>
            {CATEGORIES.map((c) => (
              <SelectItem key={c.slug} value={c.slug}>
                {c.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </FormField>
      <FormField label="Description (facultatif)" htmlFor="p-desc">
        <Textarea
          id="p-desc"
          name="description"
          maxLength={2000}
          rows={3}
          placeholder="État, taille, couleur, livraison…"
        />
      </FormField>
      <Button type="submit" size="lg" className="w-full" disabled={loading}>
        {loading && <Loader2 className="animate-spin" />} Publier le produit
      </Button>
    </form>
  );
}

function ProductList({ storeId }: { storeId: string }) {
  const queryClient = useQueryClient();
  const { data: products = [], isPending } = useQuery({
    queryKey: ["seller-products", storeId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("products")
        .select("id, name, price, stock, category, is_active, image_url")
        .eq("store_id", storeId)
        .order("created_at", { ascending: false });
      if (error) throw error;
      const paths = data.map((p) => p.image_url).filter((p): p is string => !!p);
      const signed = new Map<string, string>();
      if (paths.length) {
        const { data: urls } = await supabase.storage
          .from("product-images")
          .createSignedUrls(paths, 3600);
        for (const u of urls ?? []) if (u.path && u.signedUrl) signed.set(u.path, u.signedUrl);
      }
      return data.map((p) => ({
        ...p,
        preview: p.image_url ? (signed.get(p.image_url) ?? null) : null,
      }));
    },
  });

  async function refresh() {
    await queryClient.invalidateQueries({ queryKey: ["seller-products", storeId] });
    await queryClient.invalidateQueries({ queryKey: ["published-products"] });
  }

  async function toggle(id: string, next: boolean) {
    const { error } = await supabase.from("products").update({ is_active: next }).eq("id", id);
    if (error) return void toast.error("Modification impossible.");
    toast.success(next ? "Produit visible" : "Produit masqué");
    await refresh();
  }

  async function updateStock(id: string, value: string, current: number) {
    const stock = Number(value);
    if (!Number.isInteger(stock) || stock < 0 || stock === current) return;
    const { error } = await supabase.from("products").update({ stock }).eq("id", id);
    if (error) return void toast.error("Stock non enregistré.");
    toast.success("Stock mis à jour");
    await refresh();
  }

  async function remove(id: string, imagePath: string | null) {
    const { error } = await supabase.from("products").delete().eq("id", id);
    if (error) return void toast.error("Suppression impossible.");
    if (imagePath) await supabase.storage.from("product-images").remove([imagePath]);
    toast.success("Produit supprimé");
    await refresh();
  }

  return (
    <section className="space-y-3">
      <h2 className="text-xl font-bold">Mes produits ({products.length})</h2>
      {isPending ? (
        <p className="text-sm text-muted-foreground">Chargement…</p>
      ) : products.length === 0 ? (
        <p className="rounded-xl border border-dashed bg-card p-6 text-center text-sm text-muted-foreground">
          Aucun produit pour l'instant. Ajoutez votre premier produit ci-dessus.
        </p>
      ) : (
        <ul className="space-y-2">
          {products.map((p) => (
            <li key={p.id} className="flex gap-3 rounded-xl border bg-card p-3 shadow-sm">
              <div className="size-20 shrink-0 overflow-hidden rounded-lg bg-muted">
                {p.preview && (
                  <img src={p.preview} alt={p.name} className="size-full object-cover" />
                )}
              </div>
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex items-start justify-between gap-2">
                  <p className="line-clamp-2 font-medium leading-snug">{p.name}</p>
                  <span
                    className={
                      p.is_active
                        ? "shrink-0 rounded-full bg-success/15 px-2 py-0.5 text-xs font-semibold text-success"
                        : "shrink-0 rounded-full bg-muted px-2 py-0.5 text-xs font-semibold text-muted-foreground"
                    }
                  >
                    {p.is_active ? "Publié" : "Masqué"}
                  </span>
                </div>
                <p className="font-display font-bold text-primary">{formatCDF(Number(p.price))}</p>
                <p className="text-xs text-muted-foreground">
                  {categoryLabel(p.category) ?? "Sans catégorie"}
                </p>
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <label className="flex items-center gap-1.5 text-xs">
                    Stock
                    <Input
                      type="number"
                      min={0}
                      defaultValue={p.stock}
                      aria-label={`Stock de ${p.name}`}
                      onBlur={(e) => void updateStock(p.id, e.target.value, p.stock)}
                      className="h-8 w-20"
                    />
                  </label>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => void toggle(p.id, !p.is_active)}
                  >
                    {p.is_active ? <EyeOff /> : <Eye />} {p.is_active ? "Masquer" : "Publier"}
                  </Button>
                  <AlertDialog>
                    <AlertDialogTrigger asChild>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="text-destructive"
                        aria-label={`Supprimer ${p.name}`}
                      >
                        <Trash2 />
                      </Button>
                    </AlertDialogTrigger>
                    <AlertDialogContent>
                      <AlertDialogHeader>
                        <AlertDialogTitle>Supprimer ce produit ?</AlertDialogTitle>
                        <AlertDialogDescription>
                          « {p.name} » sera retiré définitivement de votre boutique.
                        </AlertDialogDescription>
                      </AlertDialogHeader>
                      <AlertDialogFooter>
                        <AlertDialogCancel>Annuler</AlertDialogCancel>
                        <AlertDialogAction onClick={() => void remove(p.id, p.image_url)}>
                          Supprimer
                        </AlertDialogAction>
                      </AlertDialogFooter>
                    </AlertDialogContent>
                  </AlertDialog>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function CommunePicker({ storeId, userId, value }: { storeId: string; userId: string; value: string | null }) {
  const qc = useQueryClient();
  const [saving, setSaving] = useState(false);

  async function save(next: string) {
    setSaving(true);
    const { error } = await supabase.from("stores").update({ commune: next }).eq("id", storeId);
    setSaving(false);
    if (error) {
      toast.error("Impossible d'enregistrer la commune.");
      return;
    }
    toast.success(`Commune enregistrée : ${next}`);
    await qc.invalidateQueries({ queryKey: ["seller-overview", userId] });
  }

  return (
    <div className="flex flex-col gap-2 rounded-xl border bg-card p-4 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <p className="font-semibold">Commune de la boutique</p>
        <p className="text-sm text-muted-foreground">
          {value ? "Les clients vous trouvent avec le filtre Commune." : "Choisissez-la pour apparaître dans le filtre Commune."}
        </p>
      </div>
      <Select value={value ?? ""} onValueChange={(v) => void save(v)} disabled={saving}>
        <SelectTrigger className="w-full sm:w-52" aria-label="Commune de la boutique">
          <SelectValue placeholder="Choisir la commune" />
        </SelectTrigger>
        <SelectContent>
          {COMMUNES.map((c) => (
            <SelectItem key={c} value={c}>
              {c}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
