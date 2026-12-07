import { useState, type FormEvent } from "react";
import { Link } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { ImagePlus, Loader2, Save, ExternalLink } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { supabase } from "@/integrations/supabase/client";
import { boutiqueSchema, boutiqueSlug, boutiqueUpdate } from "@/lib/boutiques";

type EditableStore = { id: string; name: string; description: string | null; whatsapp: string | null; seller_type: string | null; physical_address: string | null; show_address: boolean | null; cover_image_url: string | null };
const imageTypes: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };

export function BoutiqueForm({ store, userId }: { store: EditableStore; userId: string }) {
  const qc = useQueryClient();
  const [type, setType] = useState(store.seller_type ?? "");
  const [publicAddress, setPublicAddress] = useState(store.show_address === true);
  const [file, setFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);
  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (saving) return;
    const form = new FormData(e.currentTarget);
    const parsed = boutiqueSchema.safeParse({ name: form.get("name"), description: form.get("description") ?? "", whatsapp: form.get("whatsapp") ?? "", seller_type: type, show_address: publicAddress, physical_address: form.get("address") ?? "" });
    if (!parsed.success) return void toast.error(parsed.error.issues[0]?.message ?? "Informations invalides.");
    const update = boutiqueUpdate(parsed.data);
    if (store.physical_address && !update.physical_address && !window.confirm("L’adresse précédemment publiée ne sera plus conservée dans les informations de votre boutique. Confirmer ?")) return;
    setSaving(true);
    try {
      let coverPath = store.cover_image_url;
      if (file) {
        const ext = imageTypes[file.type];
        if (!ext || file.size > 5 * 1024 * 1024) throw new Error("Photo JPG, PNG, WEBP - 5 Mo max");
        coverPath = `${userId}/covers/${store.id}/${crypto.randomUUID()}.${ext}`;
        const upload = await supabase.storage.from("product-images").upload(coverPath, file, { contentType: file.type, upsert: false });
        if (upload.error) throw new Error("Envoi de la couverture impossible. Réessayez.");
      }
      const result = await supabase.from("stores").update({ ...update, cover_image_url: coverPath }).eq("id", store.id).eq("owner_id", userId).select("id").maybeSingle();
      if (result.error || !result.data) throw new Error("Enregistrement impossible. Vérifiez les permissions de votre boutique.");
      setFile(null);
      await Promise.all([qc.invalidateQueries({ queryKey: ["seller-overview", userId] }), qc.invalidateQueries({ queryKey: ["public-boutique"] }), qc.invalidateQueries({ queryKey: ["published-products"] })]);
      toast.success("Informations de la boutique enregistrées.");
    } catch (err) { toast.error(err instanceof Error ? err.message : "Enregistrement impossible."); }
    finally { setSaving(false); }
  }
  return <section className="border-t pt-6">
    <div className="mb-4 flex flex-wrap items-center justify-between gap-2"><h2 className="text-xl font-bold">Ma boutique</h2><Button asChild variant="outline" className="min-h-11"><Link to="/boutique/$slug" params={{ slug: boutiqueSlug(store.name, store.id) }}><ExternalLink />Voir ma boutique</Link></Button></div>
    <form onSubmit={save} className="space-y-4" noValidate>
      <div className="space-y-2"><Label htmlFor="shop-name">Nom de la boutique</Label><Input id="shop-name" name="name" defaultValue={store.name} maxLength={80} className="h-11" /></div>
      <div className="space-y-2"><Label htmlFor="shop-description">Description (facultatif)</Label><Textarea id="shop-description" name="description" defaultValue={store.description ?? ""} maxLength={1000} /></div>
      <div className="space-y-2"><Label htmlFor="shop-whatsapp">WhatsApp (facultatif)</Label><Input id="shop-whatsapp" name="whatsapp" type="tel" defaultValue={store.whatsapp ?? ""} maxLength={20} className="h-11" /></div>
      <div className="space-y-2"><Label htmlFor="shop-type">Type de boutique (facultatif)</Label><Select value={type || "unset"} onValueChange={(v) => setType(v === "unset" ? "" : v)}><SelectTrigger id="shop-type" className="h-11 w-full"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="unset">Non renseigné</SelectItem><SelectItem value="physical">Boutique physique</SelectItem><SelectItem value="online">Vente en ligne uniquement</SelectItem></SelectContent></Select></div>
      {type === "physical" && <div className="space-y-3">
        <label className="flex min-h-11 cursor-pointer items-center gap-3"><Checkbox checked={publicAddress} onCheckedChange={(v) => setPublicAddress(v === true)} />Afficher mon adresse publiquement</label>
        {publicAddress && <div className="space-y-2"><Label htmlFor="shop-address">Adresse publique (facultatif)</Label><Textarea id="shop-address" name="address" defaultValue={store.physical_address ?? ""} maxLength={500} /><p className="text-xs text-muted-foreground">Cette adresse sera publique. Ne renseignez pas d’adresse que vous souhaitez garder privée.</p></div>}
      </div>}
      <div className="space-y-2">
        <Label htmlFor="shop-cover">Photo de couverture (facultatif)</Label>
        {store.cover_image_url && <img src={`/api/public/store-cover/${store.id}`} alt="Couverture actuelle de la boutique" className="aspect-[3/1] w-full rounded-lg object-cover" />}
        <div className="flex items-center gap-2"><ImagePlus className="size-5 shrink-0 text-primary" /><Input id="shop-cover" type="file" accept="image/jpeg,image/png,image/webp" className="h-11 min-w-0" onChange={(e) => {
          const next = e.target.files?.[0] ?? null;
          if (next && (!imageTypes[next.type] || next.size > 5 * 1024 * 1024)) { toast.error("Photo JPG, PNG, WEBP - 5 Mo max"); e.target.value = ""; setFile(null); return; }
          setFile(next);
        }} /></div>
        <p className="text-xs text-muted-foreground">Photo JPG, PNG, WEBP - 5 Mo max</p>
      </div>
      <Button type="submit" className="min-h-11 w-full" disabled={saving}>{saving ? <Loader2 className="animate-spin" /> : <Save />}Enregistrer la boutique</Button>
    </form>
  </section>;
}