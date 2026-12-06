import { Link } from "@tanstack/react-router";
import { Heart, LogIn, LogOut, Settings, ShieldCheck, ShoppingBag, Store } from "lucide-react";

import { useAuth } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { Logo } from "./logo";

const navItem =
  "flex flex-col items-center gap-0.5 rounded-lg px-1.5 py-1 text-[11px] font-medium text-brand-deep-foreground/85 transition-colors hover:bg-brand-deep-foreground/10 hover:text-brand-deep-foreground sm:flex-row sm:gap-2 sm:px-3 sm:py-2 sm:text-sm";

export function SiteHeader() {
  const { session, ready, isAdmin, signOut } = useAuth();

  return (
    <header className="sticky top-0 z-40 bg-brand-deep text-brand-deep-foreground shadow-md">
      <div className="mx-auto flex min-h-16 max-w-6xl flex-wrap items-center justify-between gap-2 px-4 py-2">
        <Logo />
        <nav className="flex flex-wrap items-center gap-1" aria-label="Navigation principale">
          <Link
            aria-label="Vendre"
            title="Vendre"
            to="/vendeur"
            className={navItem}
            activeProps={{ className: "bg-brand-deep-foreground/10" }}
          >
            <Store className="size-5 sm:size-4" />
            <span className={session ? "sr-only sm:not-sr-only" : undefined}>Vendre</span>
          </Link>
          {ready && session && (
            <Link
              aria-label="Favoris"
              title="Favoris"
              to="/favoris"
              className={navItem}
              activeProps={{ className: "bg-brand-deep-foreground/10" }}
            >
              <Heart className="size-5 sm:size-4" />
              <span className="sr-only sm:not-sr-only">Favoris</span>
            </Link>
          )}
          {ready && session && (
            <Link
              aria-label="Commandes"
              title="Commandes"
              to="/commandes"
              className={navItem}
              activeProps={{ className: "bg-brand-deep-foreground/10" }}
            >
              <ShoppingBag className="size-5 sm:size-4" />
              <span className={session ? "sr-only sm:not-sr-only" : undefined}>Commandes</span>
            </Link>
          )}
          {isAdmin && (
            <Link
              aria-label="Admin"
              title="Admin"
              to="/admin"
              className={navItem}
              activeProps={{ className: "bg-brand-deep-foreground/10" }}
            >
              <ShieldCheck className="size-5 sm:size-4" />
              <span className={session ? "sr-only sm:not-sr-only" : undefined}>Admin</span>
            </Link>
          )}
          {ready && session && (
            <Link
              aria-label="Paramètres"
              title="Paramètres"
              to="/parametres"
              className={navItem}
              activeProps={{ className: "bg-brand-deep-foreground/10" }}
            >
              <Settings className="size-5 sm:size-4" />
              <span className={session ? "sr-only sm:not-sr-only" : undefined}>Paramètres</span>
            </Link>
          )}
          {ready && session ? (
            <Button variant="ghost" type="button" aria-label="Déconnexion" title="Déconnexion" onClick={() => void signOut()} className={navItem}>
              <LogOut className="size-5 sm:size-4" />
              <span className="sr-only sm:not-sr-only">Déconnexion</span>
            </Button>
          ) : (
            <Link to="/auth" className={navItem}>
              <LogIn className="size-5 sm:size-4" />
              <span>Connexion</span>
            </Link>
          )}
        </nav>
      </div>
    </header>
  );
}
