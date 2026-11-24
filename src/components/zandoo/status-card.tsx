import type { ReactNode } from "react";
import { CheckCircle2, Clock, XCircle } from "lucide-react";

import { cn } from "@/lib/utils";

const styles = {
  pending: {
    icon: Clock,
    box: "border-warning/60 bg-warning/15",
    iconCls: "text-warning-foreground",
    label: "En attente",
  },
  approved: {
    icon: CheckCircle2,
    box: "border-success/50 bg-success/10",
    iconCls: "text-success",
    label: "Approuvé",
  },
  rejected: {
    icon: XCircle,
    box: "border-destructive/40 bg-destructive/10",
    iconCls: "text-destructive",
    label: "Refusé",
  },
} as const;

export type ApplicationStatus = keyof typeof styles;

export function StatusBadge({ status }: { status: ApplicationStatus }) {
  const s = styles[status];
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold",
        s.box,
      )}
    >
      <s.icon className={cn("size-3.5", s.iconCls)} aria-hidden="true" />
      {s.label}
    </span>
  );
}

export function StatusCard({
  status,
  title,
  children,
}: {
  status: ApplicationStatus;
  title: string;
  children?: ReactNode;
}) {
  const s = styles[status];
  return (
    <div className={cn("flex gap-3 rounded-xl border p-4", s.box)}>
      <s.icon className={cn("mt-0.5 size-6 shrink-0", s.iconCls)} aria-hidden="true" />
      <div className="space-y-1">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-lg font-bold">{title}</h2>
          <StatusBadge status={status} />
        </div>
        {children && <div className="text-sm text-muted-foreground">{children}</div>}
      </div>
    </div>
  );
}
