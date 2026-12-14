import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { courseQuery } from "@/lib/catalog";
import { Crumbs } from "@/components/learnova/site-header";
import { EnrollPanel } from "@/components/learnova/enroll-panel";
import { TimetableGrid } from "@/components/learnova/timetable-grid";
import { fetchTimetableRows, parseTimetable } from "@/lib/timetable";

export const Route = createFileRoute("/course/$slug")({
  loader: async ({ context, params }) => {
    const c = await context.queryClient.ensureQueryData(courseQuery(params.slug));
    return { title: c.title, description: c.description ?? "" };
  },
  head: ({ loaderData }) => ({
    meta: loaderData
      ? [
          { title: `${loaderData.title} — Learnova` },
          { name: "description", content: loaderData.description },
          { property: "og:title", content: `${loaderData.title} — Learnova` },
          { property: "og:description", content: loaderData.description },
          { property: "og:type", content: "website" },
          { name: "twitter:card", content: "summary_large_image" },
        ]
      : [{ title: "Course — Learnova" }, { name: "robots", content: "noindex" }],
  }),
  notFoundComponent: () => <div className="wrap py-20"><h1 className="text-4xl">Course not found</h1><Link to="/catalog" className="text-accent">Back to catalog</Link></div>,
  errorComponent: () => <div className="wrap py-20"><h1 className="text-4xl">This course didn't load</h1></div>,
  component: CoursePage,
});

function CoursePage() {
  const { slug } = Route.useParams();
  const { data: c } = useSuspenseQuery(courseQuery(slug));
  const lessonIds = c.units.flatMap((u) => u.topics.flatMap((t) => t.lessons.filter((l) => l.status === "published").map((l) => l.id)));
  const timetable = useQuery({
    queryKey: ["course-timetable", c.id],
    enabled: lessonIds.length > 0,
    queryFn: async () => (await fetchTimetableRows(lessonIds))[0] ?? null,
  });
  const timetableSlots = parseTimetable(timetable.data?.description ?? null);
  return (
    <div className="wrap pb-10">
      <Crumbs items={[{ label: "Catalog", to: "/catalog" }, { label: c.subjects?.display_name ?? "", to: "/classroom/$subject", params: { subject: c.subjects?.code ?? "" } }, { label: c.title }]} />
      <div className="grid gap-10 md:grid-cols-[1fr_320px]">
        <div>
          <span className="eyebrow">{c.code} · {c.grade_levels?.display_name}</span>
          <h1 className="mt-3 text-6xl leading-none">{c.title}</h1>
          <p className="mt-5 max-w-xl text-muted-foreground">{c.description}</p>
          {timetableSlots.length > 0 && (
            <section aria-labelledby="weekly-timetable" className="mt-10">
              <h2 id="weekly-timetable" className="text-3xl">Weekly timetable</h2>
              <div className="mt-4">
                <TimetableGrid slots={timetableSlots} label={`${c.title} weekly timetable`} />
              </div>
            </section>
          )}
          <ol className="mt-12 space-y-8">
            {c.units.map((u, i) => (
              <li key={u.id} className="border-t border-border pt-6">
                <Link to="/unit/$unitId" params={{ unitId: u.id }} className="flex items-baseline gap-4 hover:text-accent">
                  <span className="text-xs font-bold text-accent">Unit {i + 1}</span>
                  <h2 className="text-3xl">{u.title}</h2>
                </Link>
                <ul className="mt-4 space-y-3 pl-14">
                  {u.topics.map((t) => (
                    <li key={t.id}>
                      <Link to="/topic/$topicId" params={{ topicId: t.id }} className="font-semibold text-primary hover:text-accent">{t.title}</Link>
                      <ul className="mt-1 space-y-1">
                        {t.lessons.filter((l) => l.status === "published").map((l) => (
                          <li key={l.id}>
                            <Link to="/lesson/$lessonId" params={{ lessonId: l.id }} className="text-sm text-muted-foreground hover:text-accent">
                              {l.title} <span className="eyebrow ml-2">{l.lesson_type}</span>
                            </Link>
                          </li>
                        ))}
                      </ul>
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ol>
        </div>
        <aside><EnrollPanel courseId={c.id} lessonIds={lessonIds} /></aside>
      </div>
    </div>
  );
}
