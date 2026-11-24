import { Link } from "@tanstack/react-router";

import { cn } from "@/lib/utils";

export function Logo({ className }: { className?: string }) {
  return (
    <Link
      to="/"
      className={cn("group inline-flex items-center gap-2", className)}
      aria-label="Zandoo, accueil"
    >
      <span className="grid size-8 place-items-center rounded-lg bg-accent text-accent-foreground shadow-sm transition-transform group-hover:-rotate-6">
        <svg viewBox="0 0 24 24" className="size-5" aria-hidden="true">
          <path
            fill="currentColor"
            d="M12 2.5l2.6 6.1 6.6.5-5 4.3 1.6 6.4L12 16.4l-5.8 3.4 1.6-6.4-5-4.3 6.6-.5z"
          />
        </svg>
      </span>
      <span className="font-display text-2xl font-extrabold tracking-tight">
        Zand<span className="text-accent">oo</span>
      </span>
    </Link>
  );
}
