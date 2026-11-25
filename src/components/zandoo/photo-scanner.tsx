import { useEffect, useRef, useState, type ChangeEvent, type ReactNode } from "react";
import { Camera, ImagePlus, RefreshCw, ScanSearch } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { CATEGORIES } from "@/lib/categories";
import { matchCategories } from "@/lib/search";
import { cn } from "@/lib/utils";

export type PhotoSearch = { cat: string | undefined; q: string | undefined; previewUrl: string };

const MAX_BYTES = 15 * 1024 * 1024;

/** Photo stays on the phone: it is only shown as a preview, never uploaded. */
export function PhotoScanner({
  children,
  onSearch,
}: {
  children: ReactNode;
  onSearch: (search: PhotoSearch) => void;
}) {
  const [open, setOpen] = useState(false);
  const [preview, setPreview] = useState<string | null>(null);
  const [cat, setCat] = useState<string | undefined>(undefined);
  const [catTouched, setCatTouched] = useState(false);
  const [words, setWords] = useState("");
  const cameraRef = useRef<HTMLInputElement>(null);
  const galleryRef = useRef<HTMLInputElement>(null);

  // Suggest a category from the keywords until the user picks one.
  useEffect(() => {
    if (catTouched) return;
    setCat(matchCategories(words)[0]);
  }, [words, catTouched]);

  function reset() {
    setPreview(null);
    setCat(undefined);
    setCatTouched(false);
    setWords("");
  }

  function onFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast.error("Choisissez une photo (JPG, PNG…).");
      return;
    }
    if (file.size > MAX_BYTES) {
      toast.error("Photo trop lourde (15 Mo maximum).");
      return;
    }
    setPreview(URL.createObjectURL(file));
    // Gallery files sometimes carry a useful name ("chaussure-noire.jpg").
    const guess = matchCategories(file.name.replace(/\.[a-z0-9]+$/i, ""))[0];
    if (guess && !catTouched) setCat(guess);
  }

  function submit() {
    if (!preview || (!cat && !words.trim())) return;
    onSearch({ cat, q: words.trim() || undefined, previewUrl: preview });
    setOpen(false);
    setCatTouched(false);
    setWords("");
    setPreview(null);
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        setOpen(o);
        if (!o) reset();
      }}
    >
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 font-display text-xl">
            <ScanSearch className="size-5 text-primary" aria-hidden="true" /> Scanner photo
          </DialogTitle>
          <DialogDescription>
            Photographiez un article (chaussure, sac, robe…) pour trouver des produits qui lui ressemblent.
          </DialogDescription>
        </DialogHeader>

        <input
          ref={cameraRef}
          type="file"
          accept="image/*"
          capture="environment"
          className="hidden"
          onChange={onFile}
          aria-label="Prendre une photo"
        />
        <input
          ref={galleryRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={onFile}
          aria-label="Choisir dans la galerie"
        />

        {!preview ? (
          <div className="grid gap-3">
            <Button size="lg" className="h-14 text-base" onClick={() => cameraRef.current?.click()}>
              <Camera className="size-5" /> Prendre une photo
            </Button>
            <Button
              size="lg"
              variant="outline"
              className="h-14 text-base"
              onClick={() => galleryRef.current?.click()}
            >
              <ImagePlus className="size-5" /> Choisir dans la galerie
            </Button>
            <p className="text-center text-xs text-muted-foreground">
              Votre photo reste sur votre téléphone : elle n'est pas envoyée.
            </p>
          </div>
        ) : (
          <div className="grid gap-4">
            <div className="flex items-center gap-3">
              <img
                src={preview}
                alt="Votre photo"
                className="size-24 shrink-0 rounded-xl border object-cover"
              />
              <Button variant="ghost" size="sm" onClick={reset}>
                <RefreshCw /> Changer de photo
              </Button>
            </div>

            <div className="grid gap-2">
              <p className="text-sm font-semibold">Qu'est-ce que c'est ?</p>
              <div className="grid grid-cols-2 gap-2">
                {CATEGORIES.map((c) => {
                  const Icon = c.icon;
                  const active = cat === c.slug;
                  return (
                    <button
                      key={c.slug}
                      type="button"
                      aria-pressed={active}
                      onClick={() => {
                        setCatTouched(true);
                        setCat(active ? undefined : c.slug);
                      }}
                      className={cn(
                        "flex items-center gap-2 rounded-lg border px-3 py-2.5 text-left text-sm font-medium transition-colors",
                        active
                          ? "border-primary bg-primary text-primary-foreground"
                          : "bg-card hover:border-primary/50",
                      )}
                    >
                      <Icon className="size-4 shrink-0" aria-hidden="true" />
                      <span className="truncate">{c.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid gap-1.5">
              <label htmlFor="scan-words" className="text-sm font-semibold">
                Mots-clés <span className="font-normal text-muted-foreground">(facultatif)</span>
              </label>
              <Input
                id="scan-words"
                value={words}
                onChange={(e) => setWords(e.target.value)}
                placeholder="ex. chaussure noire, sac en cuir"
                maxLength={60}
              />
            </div>

            <Button size="lg" className="h-12" disabled={!cat && !words.trim()} onClick={submit}>
              <ScanSearch /> Trouver des produits similaires
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
