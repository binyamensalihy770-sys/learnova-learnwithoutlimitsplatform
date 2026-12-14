import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { isUuid, unitQuery } from "@/lib/catalog";
import { Crumbs } from "@/components/learnova/site-header";

export const Route = createFileRoute("/unit/$unitId")({
  loader: async ({ context, params }) => {
    if (!isUuid(params.unitId)) throw notFound();
    const u = await context.queryClient.ensureQueryData(unitQuery(params.unitId));
    return { title: u.title };
  },
  head: ({ loaderData }) => ({
    meta: loaderData
      ? [
          { title: `${loaderData.title} — Learnova` },
          { name: "description", content: `Topics in the unit ${loaderData.title}.` },
          { property: "og:title", content: `${loaderData.title} — Learnova` },
          { property: "og:description", content: `Topics in the unit ${loaderData.title}.` },
          { property: "og:type", content: "website" },
          { name: "twitter:card", content: "summary_large_image" },
        ]
      : [{ title: "Unit — Learnova" }, { name: "robots", content: "noindex" }],
  }),
  notFoundComponent: () => <div className="wrap py-20"><h1 className="text-4xl">Unit not found</h1></div>,
  errorComponent: () => <div className="wrap py-20"><h1 className="text-4xl">This unit didn't load</h1></div>,
  component: UnitPage,
});

function UnitPage() {
  const { unitId } = Route.useParams();
  const { data: u } = useSuspenseQuery(unitQuery(unitId));
  return (
    <div className="wrap pb-10">
      <Crumbs items={[{ label: "Catalog", to: "/catalog" }, { label: u.courses?.title ?? "", to: "/course/$slug", params: { slug: u.courses?.slug ?? "" } }, { label: u.title }]} />
      <h1 className="text-4xl leading-tight md:text-6xl">{u.title}</h1>
      {u.description && <p className="mt-4 text-muted-foreground">{u.description}</p>}
      <div className="mt-10 grid gap-6 md:grid-cols-2">
        {u.topics.map((t, i) => (
          <Link key={t.id} to="/topic/$topicId" params={{ topicId: t.id }} className="rounded-xl border border-border bg-card p-7 hover:border-primary">
            <span className="eyebrow">Topic {i + 1}</span>
            <h2 className="mt-3 text-3xl">{t.title}</h2>
            <p className="mt-2 text-xs text-muted-foreground">{t.lessons.filter((l) => l.status === "published").length} lessons</p>
          </Link>
        ))}
      </div>
    </div>
  );
}
