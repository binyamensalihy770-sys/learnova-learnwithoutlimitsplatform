import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { z } from "zod";
import { coursesQuery, subjectsQuery } from "@/lib/catalog";
import { toneFor } from "@/components/learnova/subject-swatch";

export const Route = createFileRoute("/catalog")({
  validateSearch: z.object({ subject: z.string().optional(), q: z.string().optional() }),
  head: () => ({
    meta: [
      { title: "Course catalog — Learnova" },
      { name: "description", content: "Browse Learnova courses by subject and grade." },
      { property: "og:title", content: "Course catalog — Learnova" },
      { property: "og:description", content: "Browse Learnova courses by subject and grade." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  loader: async ({ context }) => {
    await Promise.all([context.queryClient.ensureQueryData(coursesQuery()), context.queryClient.ensureQueryData(subjectsQuery())]);
  },
  component: Catalog,
});

function Catalog() {
  const { data: courses } = useSuspenseQuery(coursesQuery());
  const { data: subjects } = useSuspenseQuery(subjectsQuery());
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const q = (search.q ?? "").toLowerCase();
  const shown = courses.filter(
    (c) => (!search.subject || c.subjects?.code === search.subject) && (!q || c.title.toLowerCase().includes(q) || (c.description ?? "").toLowerCase().includes(q)),
  );
  return (
    <div className="wrap py-10 md:py-14">
      <div className="animate-fade-up">
        <div className="eyebrow">Course catalog</div>
        <h1 className="mt-4 text-4xl leading-tight md:text-6xl">Find your <em className="text-accent">course.</em></h1>
      </div>
      <div className="mt-8 flex flex-col gap-3 md:flex-row md:flex-wrap md:items-center">
        <div className="flex flex-wrap items-center gap-2">
          <button onClick={() => navigate({ to: ".", search: (p) => ({ ...p, subject: undefined }) })}
            className={`rounded-full border px-4 py-2 text-xs font-semibold ${!search.subject ? "border-primary bg-primary text-primary-foreground" : "border-border text-primary hover:border-primary"}`}>All</button>
          {subjects.map((s) => (
            <button key={s.id} onClick={() => navigate({ to: ".", search: (p) => ({ ...p, subject: s.code }) })}
              className={`rounded-full border px-4 py-2 text-xs font-semibold ${search.subject === s.code ? "border-primary bg-primary text-primary-foreground" : "border-border text-primary hover:border-primary"}`}>
              {s.display_name}
            </button>
          ))}
        </div>
        <input aria-label="Search courses" placeholder="Search courses" defaultValue={search.q ?? ""}
          onChange={(e) => navigate({ to: ".", search: (p) => ({ ...p, q: e.target.value || undefined }), replace: true })}
          className="w-full rounded-xl border border-border bg-card px-4 py-2.5 text-sm md:ml-auto md:w-64" />
      </div>
      <div className="mt-10 grid gap-5 sm:grid-cols-2">
        {shown.map((c, i) => (
          <Link key={c.id} to="/course/$slug" params={{ slug: c.slug }}
            className="surface-card animate-fade-up group p-6 hover:border-primary" style={{ animationDelay: `${Math.min(i, 6) * 60}ms` }}>
            <div className="flex items-center gap-3">
              <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-lg text-lg text-primary-foreground ${toneFor(c.subjects?.color)}`}>{c.subjects?.icon}</span>
              <span className="eyebrow">{c.code} · {c.grade_levels?.display_name}</span>
            </div>
            <h2 className="mt-4 text-2xl group-hover:text-accent md:text-3xl">{c.title}</h2>
            <p className="mt-2 text-sm text-muted-foreground">{c.description}</p>
            <p className="mt-4 text-xs font-semibold text-primary">{c.units.length} units</p>
          </Link>
        ))}
        {shown.length === 0 && <p className="text-sm text-muted-foreground">No courses match these filters.</p>}
      </div>
    </div>
  );
}
