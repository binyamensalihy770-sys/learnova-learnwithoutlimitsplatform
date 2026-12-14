export function PerformanceMeter({ label, value }: { label: string; value: number | null }) {
  const width = value ?? 0;
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3 text-xs">
        <span className="text-muted-foreground">{label}</span>
        <span className="font-semibold tabular-nums text-primary">
          {value === null ? "—" : `${value}%`}
        </span>
      </div>
      <div
        className="mt-1 h-1.5 rounded-full bg-secondary"
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={width}
        aria-valuetext={value === null ? "No results yet" : `${value} percent`}
      >
        <div className="h-1.5 rounded-full bg-accent" style={{ width: `${width}%` }} />
      </div>
    </div>
  );
}
