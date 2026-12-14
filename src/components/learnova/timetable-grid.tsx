import { TIMETABLE_DAYS, type TimetableSlot } from "@/lib/timetable";

export function TimetableGrid({ slots, label }: { slots: TimetableSlot[]; label: string }) {
  if (slots.length === 0) {
    return <p className="text-sm text-muted-foreground">No weekly sessions have been added yet.</p>;
  }
  const days = [...new Set(slots.map((slot) => slot.day))].sort((a, b) => a - b);
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3" role="group" aria-label={label}>
      {days.map((day) => (
        <section
          key={day}
          aria-label={TIMETABLE_DAYS[day]}
          className="rounded-xl border border-border bg-card p-4"
        >
          <h3 className="eyebrow text-accent">{TIMETABLE_DAYS[day]}</h3>
          <ul className="mt-2 space-y-3">
            {slots
              .filter((slot) => slot.day === day)
              .map((slot, index) => (
                <li key={`${slot.start}-${index}`} className="text-sm">
                  <p className="font-semibold tabular-nums text-primary">
                    {slot.start}–{slot.end}
                  </p>
                  {slot.room && <p className="text-xs text-muted-foreground">{slot.room}</p>}
                  {slot.note && <p className="text-xs">{slot.note}</p>}
                  {slot.link && (
                    <a
                      href={slot.link}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-1 inline-block text-xs font-semibold text-accent underline underline-offset-2 hover:text-primary"
                    >
                      Join session ↗
                    </a>
                  )}
                </li>
              ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
