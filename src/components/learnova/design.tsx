import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

export function Progress({ value, className, barClassName }: { value: number; className?: string; barClassName?: string }) {
  const [w, setW] = useState(0);
  useEffect(() => {
    const t = requestAnimationFrame(() => setW(Math.min(100, Math.max(0, value))));
    return () => cancelAnimationFrame(t);
  }, [value]);
  return (
    <div role="progressbar" aria-valuenow={Math.round(value)} aria-valuemin={0} aria-valuemax={100}
      className={cn("h-2 overflow-hidden rounded-full bg-secondary", className)}>
      <div className={cn("progress-fill h-full rounded-full bg-accent", barClassName)} style={{ width: `${w}%` }} />
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden className={cn("skeleton-shimmer rounded-lg", className)} />;
}

export function CardSkeleton() {
  return (
    <div className="surface-card p-6">
      <Skeleton className="h-3 w-20" />
      <Skeleton className="mt-4 h-6 w-3/4" />
      <Skeleton className="mt-3 h-2 w-full" />
      <Skeleton className="mt-2 h-2 w-1/2" />
    </div>
  );
}

export function EmptyState({ icon, title, hint, action }: { icon: React.ReactNode; title: string; hint?: string; action?: React.ReactNode }) {
  return (
    <div className="animate-fade-in flex flex-col items-center justify-center rounded-xl border border-dashed border-border bg-card/60 px-6 py-10 text-center">
      <div className="grid h-12 w-12 place-items-center rounded-full bg-secondary text-primary">{icon}</div>
      <p className="mt-4 font-semibold text-primary">{title}</p>
      {hint && <p className="mt-1 max-w-xs text-sm text-muted-foreground">{hint}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function RoleBadge({ label }: { label: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-secondary px-3 py-1 text-xs font-semibold text-primary">
      <span className="h-1.5 w-1.5 rounded-full bg-accent" aria-hidden />
      {label}
    </span>
  );
}

export function SectionHeading({ children, action }: { children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="mb-4 flex items-center justify-between gap-3">
      <h2 className="font-serif text-2xl text-primary">{children}</h2>
      {action}
    </div>
  );
}

export function StatCard({ label, value, hint, tone = "accent" }: { label: string; value: string | number; hint?: string; tone?: "accent" | "success" | "warning" | "info" }) {
  const toneBg = {
    accent: "bg-accent/15 text-accent",
    success: "bg-success/15 text-success",
    warning: "bg-warning/20 text-warning",
    info: "bg-info/15 text-info",
  }[tone];
  return (
    <div className="surface-card animate-fade-up p-5">
      <div className={cn("grid h-9 w-9 place-items-center rounded-lg", toneBg)}>{/* tone dot */}
        <span className="h-2 w-2 rounded-full bg-current" aria-hidden />
      </div>
      <p className="mt-3 font-serif text-3xl text-primary">{value}</p>
      <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{label}</p>
      {hint && <p className="mt-1 text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

export function useNow(intervalMs = 60_000) {
  const [now, setNow] = useState(() => new Date());
  const ref = useRef(intervalMs);
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), ref.current);
    return () => clearInterval(id);
  }, []);
  return now;
}
