import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { isUuid, lessonQuery } from "@/lib/catalog";
import { Crumbs } from "@/components/learnova/site-header";
import { CompleteButton } from "@/components/learnova/complete-button";
import { LessonFile } from "@/components/learnova/lesson-file";
import { isTimetableResource } from "@/lib/timetable";

export const Route = createFileRoute("/lesson/$lessonId")({
  loader: async ({ context, params }) => {
    if (!isUuid(params.lessonId)) throw notFound();
    const l = await context.queryClient.ensureQueryData(lessonQuery(params.lessonId));
    return { title: l.title, summary: l.summary ?? "" };
  },
  head: ({ loaderData }) => ({
    meta: loaderData
      ? [
          { title: `${loaderData.title} — Learnova` },
          { name: "description", content: loaderData.summary },
          { property: "og:title", content: `${loaderData.title} — Learnova` },
          { property: "og:description", content: loaderData.summary },
          { property: "og:type", content: "article" },
          { name: "twitter:card", content: "summary_large_image" },
        ]
      : [{ title: "Lesson — Learnova" }, { name: "robots", content: "noindex" }],
  }),
  notFoundComponent: () => <div className="wrap py-20"><h1 className="text-4xl">Lesson not found</h1><Link to="/catalog" className="text-accent">Back to catalog</Link></div>,
  errorComponent: () => <div className="wrap py-20"><h1 className="text-4xl">This lesson didn't load</h1></div>,
  component: LessonPage,
});

function LessonPage() {
  const { lessonId } = Route.useParams();
  const { data: l } = useSuspenseQuery(lessonQuery(lessonId));
  const topic = l.topics;
  const unit = topic?.units;
  const course = unit?.courses;
  const siblings = [...(topic?.lessons ?? [])].filter((x) => x.status === "published").sort((a, b) => a.position - b.position);
  const idx = siblings.findIndex((x) => x.id === l.id);
  const prev = idx > 0 ? siblings[idx - 1] : undefined;
  const next = idx >= 0 ? siblings[idx + 1] : undefined;
  return (
    <div className="wrap pb-10">
      <Crumbs items={[
        { label: course?.grade_levels?.display_name ?? "" },
        { label: course?.subjects?.display_name ?? "" },
        { label: course?.title ?? "", to: "/course/$slug", params: { slug: course?.slug ?? "" } },
        { label: unit?.title ?? "", to: "/unit/$unitId", params: { unitId: unit?.id ?? "" } },
        { label: topic?.title ?? "", to: "/topic/$topicId", params: { topicId: topic?.id ?? "" } },
        { label: l.title },
      ]} />
      {l.status !== "published" && <p className="mb-4 inline-block bg-secondary px-3 py-1 text-xs font-semibold text-primary">Preview · {l.status}</p>}
      <div className="grid gap-12 md:grid-cols-[1fr_300px]">
        <article>
          <span className="eyebrow">{l.lesson_type} · {l.estimated_minutes ?? "—"} min</span>
          <h1 className="mt-3 text-6xl leading-none">{l.title}</h1>
          <p className="mt-5 text-lg text-muted-foreground">{l.summary}</p>
          {l.objectives.length > 0 && (
            <section className="mt-10 border-l-2 border-accent pl-6">
              <div className="eyebrow">Learning objectives</div>
              <ul className="mt-3 list-disc space-y-2 pl-5 text-sm">{l.objectives.map((o) => <li key={o}>{o}</li>)}</ul>
            </section>
          )}
          {l.sections.map((s) => (
            <section key={s.title} className="mt-10">
              <h2 className="text-3xl">{s.title}</h2>
              {s.paragraphs.map((p, i) => <p key={i} className="mt-4 leading-7">{p}</p>)}
            </section>
          ))}
          {l.examples.map((e) => (
            <section key={e.title} className="mt-10 bg-secondary p-6">
              <div className="eyebrow">Example</div>
              <h3 className="mt-2 text-2xl">{e.title}</h3>
              <p className="mt-2 text-sm leading-7">{e.text}</p>
            </section>
          ))}
          <div className="mt-12 flex flex-wrap justify-between gap-4 border-t border-border pt-6 text-sm">
            {prev ? <Link to="/lesson/$lessonId" params={{ lessonId: prev.id }} className="text-primary hover:text-accent">← {prev.title}</Link> : <span />}
            {next && <Link to="/lesson/$lessonId" params={{ lessonId: next.id }} className="text-primary hover:text-accent">{next.title} →</Link>}
          </div>
        </article>
        <aside className="space-y-6">
          <CompleteButton lessonId={l.id} courseId={course?.id ?? ""} />
          <div>
            <div className="eyebrow">Resources</div>
            <ul className="mt-3 space-y-3">
              {l.learning_resources.filter((r) => !isTimetableResource(r.resource_type)).map((r) => (
                <li key={r.id} className="rounded-xl border border-border bg-card p-4">
                  <span className="eyebrow text-accent">{r.resource_type}</span>
                  {r.storage_key ? <LessonFile path={r.storage_key} title={r.title} type={r.resource_type} /> : r.external_url ? (
                    <a href={r.external_url} target="_blank" rel="noreferrer" className="mt-1 block font-semibold text-primary hover:text-accent">{r.title} ↗</a>
                  ) : (
                    <p className="mt-1 font-semibold text-primary">{r.title}</p>
                  )}
                  {r.description && <p className="mt-1 text-xs text-muted-foreground">{r.description}</p>}
                </li>
              ))}
            </ul>
          </div>
        </aside>
      </div>
    </div>
  );
}
