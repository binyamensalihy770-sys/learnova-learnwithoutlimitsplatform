import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { StaffGate } from "@/components/learnova/staff-gate";
import type { Section } from "@/lib/catalog";
import { LessonUpload } from "@/components/learnova/lesson-upload";
import { isTimetableResource } from "@/lib/timetable";

export const Route = createFileRoute("/_authenticated/manage/lessons")({
  head: () => ({
    meta: [
      { title: "Lesson editor — Learnova" },
      { name: "description", content: "Create, edit, reorder and publish Learnova lessons." },
      { property: "og:title", content: "Lesson editor — Learnova" },
      { property: "og:description", content: "Create, edit, reorder and publish Learnova lessons." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: () => {
    const { userId } = Route.useRouteContext();
    return <StaffGate userId={userId} need="curriculum"><Editor /></StaffGate>;
  },
});

const input = "w-full rounded-xl border border-border bg-background px-3 py-2 text-sm";

function Editor() {
  const qc = useQueryClient();
  const [courseId, setCourseId] = useState<string>("");
  const [editing, setEditing] = useState<string | null>(null);
  const courses = useQuery({
    queryKey: ["mgr-courses"],
    queryFn: async () => (await supabase.from("courses").select("id, title").order("title")).data ?? [],
  });
  const cid = courseId || courses.data?.[0]?.id || "";
  const tree = useQuery({
    queryKey: ["mgr-tree", cid],
    enabled: !!cid,
    queryFn: async () => {
      const { data, error } = await supabase.from("units")
        .select("id, title, position, topics(id, title, position, lessons(*, learning_resources(*)))")
        .eq("course_id", cid).order("position");
      if (error) throw error;
      return data.map((u) => ({ ...u, topics: [...u.topics].sort((a, b) => a.position - b.position).map((t) => ({ ...t, lessons: [...t.lessons].sort((a, b) => a.position - b.position) })) }));
    },
  });
  const refresh = () => { qc.invalidateQueries({ queryKey: ["mgr-tree"] }); qc.invalidateQueries({ queryKey: ["lesson"] }); qc.invalidateQueries({ queryKey: ["course"] }); qc.invalidateQueries({ queryKey: ["topic"] }); };
  const run = useMutation({
    mutationFn: async (fn: () => PromiseLike<{ error: unknown }>) => { const { error } = await fn(); if (error) throw error; },
    onSuccess: refresh,
    onError: () => toast.error("That change didn't save."),
  });

  return (
    <div className="wrap py-14">
      <div className="eyebrow">Staff · curriculum</div>
      <h1 className="mt-3 text-6xl">Lesson <em className="text-accent">editor.</em></h1>
      <select value={cid} onChange={(e) => setCourseId(e.target.value)} aria-label="Course" className="mt-8 max-w-md rounded-xl border border-border bg-card px-3 py-2 text-sm">
        {courses.data?.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
      </select>
      <div className="mt-10 space-y-10">
        {tree.data?.map((u) => (
          <section key={u.id}>
            <h2 className="text-3xl">{u.title}</h2>
            {u.topics.map((t) => (
              <div key={t.id} className="mt-5 border-l-2 border-accent pl-5">
                <h3 className="text-xl">{t.title}</h3>
                <ul className="mt-3 space-y-2">
                  {t.lessons.map((l, i) => (
                    <li key={l.id} className="rounded-xl border border-border bg-card p-4">
                      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
                        <span className="min-w-0 truncate"><b className="text-primary">{l.title}</b> <span className="eyebrow ml-2">{l.status}</span></span>
                        <span className="flex shrink-0 flex-wrap gap-2 text-xs font-semibold">
                          <button aria-label={`Move ${l.title} up`} disabled={i === 0} onClick={() => {
                            const other = t.lessons[i - 1];
                            if (other) run.mutate(async () => { await supabase.from("lessons").update({ position: other.position }).eq("id", l.id); return supabase.from("lessons").update({ position: l.position }).eq("id", other.id); });
                          }}>↑</button>
                          <button aria-label={`Move ${l.title} down`} disabled={i === t.lessons.length - 1} onClick={() => {
                            const other = t.lessons[i + 1];
                            if (other) run.mutate(async () => { await supabase.from("lessons").update({ position: other.position }).eq("id", l.id); return supabase.from("lessons").update({ position: l.position }).eq("id", other.id); });
                          }}>↓</button>
                          <button className="text-primary" onClick={() => setEditing(editing === l.id ? null : l.id)}>{editing === l.id ? "Close" : "Edit"}</button>
                          {l.status !== "published" ? (
                            <button className="text-accent" onClick={() => run.mutate(() => supabase.from("lessons").update({ status: "published", published_at: new Date().toISOString() }).eq("id", l.id))}>Publish</button>
                          ) : (
                            <button className="text-muted-foreground" onClick={() => run.mutate(() => supabase.from("lessons").update({ status: "archived" }).eq("id", l.id))}>Archive</button>
                          )}
                          <button className="text-destructive" onClick={() => { if (confirm(`Delete "${l.title}"?`)) run.mutate(() => supabase.from("lessons").delete().eq("id", l.id)); }}>Delete</button>
                        </span>
                      </div>
                      {editing === l.id && (
                        <div className="mt-4 space-y-4">
                          <form className="space-y-2" onSubmit={(e) => {
                            e.preventDefault();
                            const f = new FormData(e.currentTarget);
                            const lines = (k: string) => String(f.get(k) ?? "").split("\n").map((s) => s.trim()).filter(Boolean);
                            const sections: Section[] = [{ title: String(f.get("section_title") || "Key idea"), paragraphs: lines("body") }];
                            const mins = Number(f.get("minutes"));
                            run.mutate(() => supabase.from("lessons").update({
                              title: String(f.get("title")), summary: String(f.get("summary")), lesson_type: String(f.get("type")),
                              estimated_minutes: mins > 0 ? mins : null, objectives: lines("objectives"), sections,
                            }).eq("id", l.id));
                            toast.success("Lesson saved.");
                          }}>
                            <input name="title" defaultValue={l.title} required aria-label="Lesson title" className={input} />
                            <input name="summary" defaultValue={l.summary ?? ""} placeholder="Summary" aria-label="Summary" className={input} />
                            <div className="grid grid-cols-2 gap-2">
                              <input name="type" defaultValue={l.lesson_type} aria-label="Lesson type" className={input} />
                              <input name="minutes" type="number" min={1} defaultValue={l.estimated_minutes ?? ""} aria-label="Minutes" className={input} />
                            </div>
                            <textarea name="objectives" rows={2} defaultValue={(l.objectives as string[]).join("\n")} placeholder="Objectives, one per line" aria-label="Objectives" className={input} />
                            <input name="section_title" defaultValue={(l.sections as Section[])[0]?.title ?? "Key idea"} aria-label="Section heading" className={input} />
                            <textarea name="body" rows={5} defaultValue={(l.sections as Section[]).flatMap((s) => s.paragraphs).join("\n")} placeholder="Explanation, one paragraph per line" aria-label="Explanation" className={input} />
                            <button className="rounded-lg bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground">Save lesson</button>
                          </form>
                          <div>
                            <div className="eyebrow">Resources</div>
                            <ul className="mt-2 space-y-1 text-sm">
                              {[...l.learning_resources].filter((r) => !isTimetableResource(r.resource_type)).sort((a, b) => a.position - b.position).map((r) => (
                                <li key={r.id} className="flex justify-between gap-2"><span>{r.resource_type}: {r.title}</span>
                                  <button className="text-xs text-destructive" onClick={() => run.mutate(() => supabase.from("learning_resources").delete().eq("id", r.id))}>Remove</button></li>
                              ))}
                            </ul>
                            <form className="mt-2 grid gap-2 sm:grid-cols-[8rem_1fr_1fr_auto]" onSubmit={(e) => {
                              e.preventDefault();
                              const f = new FormData(e.currentTarget);
                              const url = String(f.get("url") ?? "").trim();
                              run.mutate(() => supabase.from("learning_resources").insert({
                                lesson_id: l.id, position: l.learning_resources.length, resource_type: String(f.get("rtype")),
                                title: String(f.get("rtitle")), external_url: url || null,
                              }));
                              e.currentTarget.reset();
                            }}>
                              <input name="rtype" required placeholder="Type" aria-label="Resource type" className={input} />
                              <input name="rtitle" required placeholder="Title" aria-label="Resource title" className={input} />
                              <input name="url" type="url" placeholder="Link (optional)" aria-label="Resource link" className={input} />
                              <button className="rounded-lg bg-primary px-3 text-xs font-semibold text-primary-foreground">Add</button>
                            </form>
                            <LessonUpload lessonId={l.id} position={l.learning_resources.length} onSaved={refresh} />
                          </div>
                        </div>
                      )}
                    </li>
                  ))}
                </ul>
                <form className="mt-3 flex gap-2" onSubmit={(e) => {
                  e.preventDefault();
                  const title = String(new FormData(e.currentTarget).get("new") ?? "").trim();
                  if (!title) return;
                  const pos = (t.lessons.at(-1)?.position ?? -1) + 1;
                  run.mutate(() => supabase.from("lessons").insert({ topic_id: t.id, title, position: pos }));
                  e.currentTarget.reset();
                }}>
                  <input name="new" placeholder="New lesson title" aria-label={`New lesson in ${t.title}`} className={input} />
                  <button className="shrink-0 rounded-xl border border-primary px-3 text-xs font-semibold text-primary">Add draft</button>
                </form>
              </div>
            ))}
          </section>
        ))}
      </div>
    </div>
  );
}
