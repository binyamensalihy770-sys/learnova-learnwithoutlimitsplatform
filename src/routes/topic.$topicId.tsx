import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { isUuid, topicQuery } from "@/lib/catalog";
import { Crumbs } from "@/components/learnova/site-header";

export const Route = createFileRoute("/topic/$topicId")({
  loader: async ({ context, params }) => {
    if (!isUuid(params.topicId)) throw notFound();
    const t = await context.queryClient.ensureQueryData(topicQuery(params.topicId));
    return { title: t.title };
  },
  head: ({ loaderData }) => ({
    meta: loaderData
      ? [
          { title: `${loaderData.title} — Learnova` },
          { name: "description", content: `Lessons on ${loaderData.title}.` },
          { property: "og:title", content: `${loaderData.title} — Learnova` },
          { property: "og:description", content: `Lessons on ${loaderData.title}.` },
          { property: "og:type", content: "website" },
          { name: "twitter:card", content: "summary_large_image" },
        ]
      : [{ title: "Topic — Learnova" }, { name: "robots", content: "noindex" }],
  }),
  notFoundComponent: () => <div className="wrap py-20"><h1 className="text-4xl">Topic not found</h1></div>,
  errorComponent: () => <div className="wrap py-20"><h1 className="text-4xl">This topic didn't load</h1></div>,
  component: TopicPage,
});

function TopicPage() {
  const { topicId } = Route.useParams();
  const { data: t } = useSuspenseQuery(topicQuery(topicId));
  const course = t.units?.courses;
  return (
    <div className="wrap pb-10">
      <Crumbs items={[
        { label: "Catalog", to: "/catalog" },
        { label: course?.title ?? "", to: "/course/$slug", params: { slug: course?.slug ?? "" } },
        { label: t.units?.title ?? "", to: "/unit/$unitId", params: { unitId: t.units?.id ?? "" } },
        { label: t.title },
      ]} />
      <h1 className="text-4xl leading-tight md:text-6xl">{t.title}</h1>
      <ol className="mt-10 border-t border-border">
        {t.lessons.filter((l) => l.status === "published").map((l, i) => (
          <li key={l.id} className="border-b border-border">
            <Link to="/lesson/$lessonId" params={{ lessonId: l.id }} className="grid grid-cols-[3rem_minmax(0,1fr)_auto] items-center gap-4 py-6 hover:text-accent">
              <span className="text-xs font-bold text-accent">0{i + 1}</span>
              <span className="min-w-0">
                <span className="block font-serif text-2xl text-primary">{l.title}</span>
                <span className="block text-sm text-muted-foreground">{l.summary}</span>
              </span>
              <span className="eyebrow">{l.lesson_type} · {l.estimated_minutes ?? "—"} min</span>
            </Link>
          </li>
        ))}
      </ol>
    </div>
  );
}
