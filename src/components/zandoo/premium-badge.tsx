import { Star } from "lucide-react";

import { cn } from "@/lib/utils";

export function PremiumBadge({
  label = "PREMIUM",
  className,
}: {
  label?: string;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-md bg-premium px-2 py-0.5 text-[11px] font-extrabold tracking-wide text-premium-foreground shadow-sm",
        className,
      )}
    >
      <Star className="size-3 fill-current" aria-hidden="true" />
      {label}
    </span>
  );
}
