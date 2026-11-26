import { Link } from "@tanstack/react-router";
import { LogIn, LogOut, Settings, ShieldCheck, ShoppingBag, Store } from "lucide-react";

import { useAuth } from "@/lib/auth";
import { Logo } from "./logo";

const navItem =
  "flex flex-col items-center gap-0.5 rounded-lg px-1.5 py-1 text-[11px] font-medium text-brand-deep-foreground/85 transition-colors hover:bg-brand-deep-foreground/10 hover:text-brand-deep-foreground sm:flex-row sm:gap-2 sm:px-3 sm:py-2 sm:text-sm";

export function SiteHeader() {
  const { session, ready, isAdmin, signOut } = useAuth();

  return (
    <header className="sticky top-0 z-40 bg-brand-deep text-brand-deep-foreground shadow-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-2 px-4">
        <Logo />
        <nav className="flex items-center gap-1" aria-label="Navigation principale">
          <Link
            to="/vendeur"
            className={navItem}
            activeProps={{ className: "bg-brand-deep-foreground/10" }}
          >
            <Store className="size-5 sm:size-4" />
            <span>Vendre</span>
          </Link>
          {ready && session && (
            <Link
              to="/commandes"
              className={navItem}
              activeProps={{ className: "bg-brand-deep-foreground/10" }}
            >
              <ShoppingBag className="size-5 sm:size-4" />
              <span>Commandes</span>
            </Link>
          )}
          {isAdmin && (
            <Link
              to="/admin"
              className={navItem}
              activeProps={{ className: "bg-brand-deep-foreground/10" }}
            >
              <ShieldCheck className="size-5 sm:size-4" />
              <span>Admin</span>
            </Link>
          )}
          {ready && session && (
            <Link
              to="/parametres"
              className={navItem}
              activeProps={{ className: "bg-brand-deep-foreground/10" }}
            >
              <Settings className="size-5 sm:size-4" />
              <span>Paramètres</span>
            </Link>
          )}
          {ready && session ? (
            <button type="button" onClick={() => void signOut()} className={navItem}>
              <LogOut className="size-5 sm:size-4" />
              <span>Déconnexion</span>
            </button>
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
