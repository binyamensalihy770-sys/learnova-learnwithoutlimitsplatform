import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { coursesQuery, subjectsQuery } from "@/lib/catalog";
import { Crumbs } from "@/components/learnova/site-header";
import { toneFor } from "@/components/learnova/subject-swatch";

export const Route = createFileRoute("/classroom/$subject")({
  loader: async ({ context, params }) => {
    const [subjects] = await Promise.all([context.queryClient.ensureQueryData(subjectsQuery()), context.queryClient.ensureQueryData(coursesQuery())]);
    const s = subjects.find((x) => x.code === params.subject);
    if (!s) throw notFound();
    return { name: s.display_name, description: s.description ?? "" };
  },
  head: ({ loaderData }) => ({
    meta: loaderData
      ? [
          { title: `${loaderData.name} classroom — Learnova` },
          { name: "description", content: loaderData.description },
          { property: "og:title", content: `${loaderData.name} classroom — Learnova` },
          { property: "og:description", content: loaderData.description },
          { property: "og:type", content: "website" },
          { name: "twitter:card", content: "summary_large_image" },
        ]
      : [{ title: "Classroom — Learnova" }, { name: "robots", content: "noindex" }],
  }),
  notFoundComponent: () => <div className="wrap py-20"><h1 className="text-4xl">Subject not found</h1><Link to="/catalog" className="text-accent">Back to catalog</Link></div>,
  errorComponent: () => <div className="wrap py-20"><h1 className="text-4xl">This classroom didn't load</h1></div>,
  component: Classroom,
});

function Classroom() {
  const { subject } = Route.useParams();
  const { data: subjects } = useSuspenseQuery(subjectsQuery());
  const { data: courses } = useSuspenseQuery(coursesQuery());
  const s = subjects.find((x) => x.code === subject);
  const list = courses.filter((c) => c.subjects?.code === subject);
  return (
    <div className="wrap pb-10">
      <Crumbs items={[{ label: "Catalog", to: "/catalog" }, { label: s?.display_name ?? subject }]} />
      <div className="flex items-center gap-4">
        <span className={`grid h-14 w-14 place-items-center text-2xl text-primary-foreground ${toneFor(s?.color)}`}>{s?.icon}</span>
        <h1 className="text-4xl leading-tight md:text-6xl">{s?.display_name} <em className="text-accent">classroom</em></h1>
      </div>
      <p className="mt-4 max-w-xl text-muted-foreground">{s?.description}</p>
      <div className="mt-12 grid gap-6 md:grid-cols-2">
        {list.map((c) => (
          <Link key={c.id} to="/course/$slug" params={{ slug: c.slug }} className="rounded-xl border border-border bg-card p-7 hover:border-primary">
            <span className="eyebrow">{c.code} · {c.grade_levels?.display_name}</span>
            <h2 className="mt-3 text-3xl">{c.title}</h2>
            <p className="mt-2 text-sm text-muted-foreground">{c.description}</p>
          </Link>
        ))}
        {list.length === 0 && <p className="text-sm text-muted-foreground">No published courses yet.</p>}
      </div>
    </div>
  );
}
