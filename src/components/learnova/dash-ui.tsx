import { Link } from "@tanstack/react-router";
import type { ComponentType, CSSProperties, ReactNode } from "react";
import { ArrowUpRight } from "lucide-react";
import { cn } from "@/lib/utils";

export type Tone = "mint" | "coral" | "cobalt" | "sun" | "lilac";

export const tones: Record<Tone, { chip: string; bar: string; dot: string }> = {
  mint: { chip: "bg-chart-1/15 text-chart-1", bar: "bg-chart-1", dot: "bg-chart-1" },
  coral: { chip: "bg-chart-2/15 text-chart-2", bar: "bg-chart-2", dot: "bg-chart-2" },
  cobalt: { chip: "bg-chart-3/12 text-chart-3", bar: "bg-chart-3", dot: "bg-chart-3" },
  sun: { chip: "bg-chart-4/30 text-highlight-foreground", bar: "bg-chart-4", dot: "bg-chart-4" },
  lilac: { chip: "bg-chart-5/15 text-chart-5", bar: "bg-chart-5", dot: "bg-chart-5" },
};

const subjectTones: Record<string, Tone> = {
  green: "mint",
  red: "coral",
  blue: "cobalt",
  yellow: "sun",
  purple: "lilac",
};
export function toneForSubject(color: string | null | undefined, fallbackIndex = 0): Tone {
  if (color && subjectTones[color]) return subjectTones[color];
  const order: Tone[] = ["cobalt", "mint", "coral", "lilac", "sun"];
  return order[fallbackIndex % order.length] ?? "cobalt";
}

type Icon = ComponentType<{ className?: string }>;

/** Staggered entrance helper: pass the index of the element within its group. */
export const stagger = (index: number): CSSProperties => ({
  animationDelay: `${Math.min(index, 8) * 60}ms`,
});

export function WelcomeHero({
  greeting,
  name,
  role,
  subtitle,
  children,
  aside,
}: {
  greeting: string;
  name: string;
  role: string;
  subtitle: string;
  children?: ReactNode;
  aside?: ReactNode;
}) {
  return (
    <section
      aria-labelledby="welcome-heading"
      className="relative animate-rise overflow-hidden rounded-3xl bg-ink text-ink-foreground"
    >
      <div aria-hidden="true" className="paper-grid absolute inset-0 opacity-40" />
      <div className="relative flex flex-col gap-8 p-6 sm:p-8 lg:flex-row lg:items-end lg:justify-between lg:p-10">
        <div className="flex max-w-2xl flex-col gap-4">
          <span className="inline-flex w-fit items-center gap-2 rounded-full bg-ink-foreground/10 px-3 py-1 text-xs font-semibold text-ink-foreground">
            <span aria-hidden="true" className="h-2 w-2 rounded-full bg-highlight" />
            {role}
          </span>
          <h1
            id="welcome-heading"
            className="text-4xl text-balance text-ink-foreground sm:text-5xl lg:text-6xl"
          >
            {greeting}, <span className="text-highlight">{name || "there"}</span>!
          </h1>
          <p className="max-w-xl text-base leading-relaxed text-pretty text-ink-foreground/75">
            {subtitle}
          </p>
          {children && <div className="flex flex-wrap gap-2 pt-2">{children}</div>}
        </div>
        {aside && <div className="lg:min-w-80">{aside}</div>}
      </div>
    </section>
  );
}

export function HeroAction({
  to,
  icon: Icon,
  children,
  primary,
}: {
  to: string;
  icon: Icon;
  children: ReactNode;
  primary?: boolean;
}) {
  return (
    <Link
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      to={to as any}
      className={cn(
        "inline-flex items-center gap-2 rounded-full px-4 py-2.5 text-sm font-semibold",
        primary
          ? "bg-highlight text-highlight-foreground hover:bg-highlight/90"
          : "bg-ink-foreground/10 text-ink-foreground hover:bg-ink-foreground/20",
      )}
    >
      <Icon className="h-4 w-4" aria-hidden="true" />
      {children}
    </Link>
  );
}

export function HeroStats({ stats }: { stats: { label: string; value: ReactNode }[] }) {
  return (
    <dl className="grid grid-cols-3 gap-2 rounded-2xl bg-ink-foreground/8 p-2">
      {stats.map((s) => (
        <div key={s.label} className="flex flex-col gap-1 rounded-xl bg-ink-foreground/5 px-3 py-3">
          <dt className="text-[11px] font-semibold tracking-wide text-ink-foreground/60 uppercase">
            {s.label}
          </dt>
          <dd className="font-display text-2xl font-semibold text-ink-foreground">{s.value}</dd>
        </div>
      ))}
    </dl>
  );
}

export function Panel({
  title,
  icon: Icon,
  tone = "cobalt",
  action,
  children,
  className,
  index = 0,
  description,
}: {
  title: string;
  icon?: Icon;
  tone?: Tone;
  action?: { to: string; label: string; params?: Record<string, string> } | undefined;
  children: ReactNode;
  className?: string;
  index?: number;
  description?: string;
}) {
  return (
    <section
      style={stagger(index)}
      className={cn("surface flex animate-rise flex-col gap-4 p-5 sm:p-6", className)}
    >
      <header className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          {Icon && (
            <span
              className={cn(
                "grid h-9 w-9 shrink-0 place-items-center rounded-xl",
                tones[tone].chip,
              )}
            >
              <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
            </span>
          )}
          <div className="flex flex-col">
            <h2 className="text-lg leading-tight font-semibold sm:text-xl">{title}</h2>
            {description && <p className="text-sm text-muted-foreground">{description}</p>}
          </div>
        </div>
        {action && (
          <Link
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            to={action.to as any}
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            params={action.params as any}
            className="inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold text-primary hover:bg-secondary"
          >
            {action.label}
            <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        )}
      </header>
      {children}
    </section>
  );
}

export function StatTile({
  label,
  value,
  hint,
  icon: Icon,
  tone = "cobalt",
  index = 0,
}: {
  label: string;
  value: ReactNode;
  hint?: string;
  icon: Icon;
  tone?: Tone;
  index?: number;
}) {
  return (
    <div style={stagger(index)} className="surface flex animate-rise flex-col gap-3 p-4 sm:p-5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold text-muted-foreground sm:text-sm">{label}</span>
        <span className={cn("grid h-8 w-8 place-items-center rounded-lg", tones[tone].chip)}>
          <Icon className="h-4 w-4" aria-hidden="true" />
        </span>
      </div>
      <span className="font-display text-3xl font-semibold tracking-tight text-foreground">
        {value}
      </span>
      {hint && <span className="text-xs text-muted-foreground">{hint}</span>}
    </div>
  );
}

export function ProgressBar({
  value,
  tone = "cobalt",
  label,
}: {
  value: number;
  tone?: Tone;
  label: string;
}) {
  const pct = Math.max(0, Math.min(100, Math.round(value)));
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuenow={pct}
      aria-valuemin={0}
      aria-valuemax={100}
      className="h-2 w-full overflow-hidden rounded-full bg-muted"
    >
      <div
        className={cn("h-full origin-left animate-fill rounded-full", tones[tone].bar)}
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}

export function EmptyState({
  icon: Icon,
  title,
  body,
  action,
}: {
  icon: Icon;
  title: string;
  body: string;
  action?: { to: string; label: string };
}) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-border bg-muted/50 px-6 py-8 text-center">
      <span className="grid h-11 w-11 place-items-center rounded-2xl bg-card text-muted-foreground shadow-xs">
        <Icon className="h-5 w-5" aria-hidden="true" />
      </span>
      <div className="flex flex-col gap-1">
        <p className="font-semibold text-foreground">{title}</p>
        <p className="max-w-xs text-sm leading-relaxed text-muted-foreground">{body}</p>
      </div>
      {action && (
        <Link
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          to={action.to as any}
          className="mt-1 rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary/90"
        >
          {action.label}
        </Link>
      )}
    </div>
  );
}

export function ToolTile({
  to,
  icon: Icon,
  label,
  hint,
  tone = "cobalt",
}: {
  to: string;
  icon: Icon;
  label: string;
  hint?: string;
  tone?: Tone;
}) {
  return (
    <Link
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      to={to as any}
      className="lift group flex min-h-24 flex-col justify-between gap-3 rounded-2xl border border-border bg-card p-4"
    >
      <span className={cn("grid h-9 w-9 place-items-center rounded-xl", tones[tone].chip)}>
        <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
      </span>
      <span className="flex flex-col">
        <span className="text-sm font-semibold text-foreground group-hover:text-primary">
          {label}
        </span>
        {hint && <span className="text-xs leading-snug text-muted-foreground">{hint}</span>}
      </span>
    </Link>
  );
}

export function Pill({ children, tone = "cobalt" }: { children: ReactNode; tone?: Tone }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold",
        tones[tone].chip,
      )}
    >
      {children}
    </span>
  );
}

export function ListRow({
  title,
  meta,
  tone = "cobalt",
  right,
  to,
  params,
}: {
  title: string;
  meta?: ReactNode;
  tone?: Tone;
  right?: ReactNode;
  to?: string;
  params?: Record<string, string>;
}) {
  const body = (
    <>
      <span
        aria-hidden="true"
        className={cn("mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full", tones[tone].dot)}
      />
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="truncate text-sm font-semibold text-foreground">{title}</span>
        {meta && <span className="truncate text-xs text-muted-foreground">{meta}</span>}
      </span>
      {right && <span className="shrink-0 text-right">{right}</span>}
    </>
  );
  const cls = "flex items-start gap-3 rounded-xl px-2 py-2.5";
  return (
    <li>
      {to ? (
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        <Link to={to as any} params={params as any} className={cn(cls, "hover:bg-secondary")}>
          {body}
        </Link>
      ) : (
        <div className={cls}>{body}</div>
      )}
    </li>
  );
}

export function DashboardSkeleton() {
  return (
    <div className="flex flex-col gap-6" aria-busy="true" aria-label="Loading your dashboard">
      <div className="h-64 animate-pulse rounded-3xl bg-muted" />
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className="h-28 animate-pulse rounded-2xl bg-muted" />
        ))}
      </div>
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="h-72 animate-pulse rounded-2xl bg-muted lg:col-span-2" />
        <div className="h-72 animate-pulse rounded-2xl bg-muted" />
      </div>
    </div>
  );
}

export function ErrorNote({ message }: { message: string }) {
  return (
    <p
      role="alert"
      className="rounded-2xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive"
    >
      {message}
    </p>
  );
}

export const relativeTime = (iso: string | null | undefined, now = Date.now()) => {
  if (!iso) return "";
  const diff = new Date(iso).getTime() - now;
  const abs = Math.abs(diff);
  const rtf = new Intl.RelativeTimeFormat(undefined, { numeric: "auto" });
  const units: [Intl.RelativeTimeFormatUnit, number][] = [
    ["day", 86_400_000],
    ["hour", 3_600_000],
    ["minute", 60_000],
  ];
  for (const [unit, ms] of units)
    if (abs >= ms || unit === "minute") return rtf.format(Math.round(diff / ms), unit);
  return "";
};

export const shortDate = (iso: string | null | undefined) =>
  iso
    ? new Date(iso).toLocaleDateString(undefined, {
        weekday: "short",
        day: "numeric",
        month: "short",
      })
    : "";
