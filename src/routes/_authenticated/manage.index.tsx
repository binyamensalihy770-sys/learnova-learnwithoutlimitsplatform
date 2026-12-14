import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { StaffGate } from "@/components/learnova/staff-gate";
import { HomeworkFiles } from "@/components/learnova/homework-files";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/_authenticated/manage/")({
  head: () => ({
    meta: [
      { title: "Staff — Learnova" },
      { name: "description", content: "Grade homework and manage Learnova courses." },
      { property: "og:title", content: "Staff — Learnova" },
      { property: "og:description", content: "Grade homework and manage Learnova courses." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: () => {
    const { userId } = Route.useRouteContext();
    return <StaffGate userId={userId} need="staff"><Manage userId={userId} /></StaffGate>;
  },
});

function Manage({ userId }: { userId: string }) {
  const qc = useQueryClient();
  const q = useQuery({
    queryKey: ["manage"],
    queryFn: async () => {
      const [courses, assignments, subs, profiles] = await Promise.all([
        supabase.from("courses").select("id, title").order("title"),
        supabase.from("assignments").select("id, title, status, due_at, courses(title)").order("created_at", { ascending: false }),
        supabase.from("assignment_submissions").select("*, assignments(title)").order("submitted_at", { ascending: false }),
        supabase.from("profiles").select("id, given_name, family_name"),
      ]);
      return { courses: courses.data ?? [], assignments: assignments.data ?? [], subs: subs.data ?? [], profiles: profiles.data ?? [] };
    },
  });
  const create = useMutation({
    mutationFn: async (v: { course_id: string; title: string; instructions: string; due_at: string | null }) => {
      const { error } = await supabase.from("assignments").insert({ ...v, created_by: userId, status: "published" });
      if (error) throw error;
    },
    onSuccess: () => { toast.success("Assignment published."); qc.invalidateQueries({ queryKey: ["manage"] }); },
    onError: () => toast.error("Couldn't create assignment."),
  });
  const grade = useMutation({
    mutationFn: async (v: { id: string; grade: number; feedback: string }) => {
      const { error } = await supabase.from("assignment_submissions").update({ grade: v.grade, feedback: v.feedback, status: "graded", graded_by: userId, graded_at: new Date().toISOString() }).eq("id", v.id);
      if (error) throw error;
    },
    onSuccess: () => { toast.success("Graded."); qc.invalidateQueries({ queryKey: ["manage"] }); },
    onError: () => toast.error("Couldn't save the grade."),
  });
  const setStatus = useMutation({
    mutationFn: async (v: { id: string; status: "published" | "archived" }) => {
      const { error } = await supabase.from("assignments").update({ status: v.status }).eq("id", v.id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["manage"] }),
  });
  const name = (id: string) => {
    const p = q.data?.profiles.find((x) => x.id === id);
    return p ? `${p.given_name} ${p.family_name}`.trim() || "Student" : "Student";
  };
  const input = "w-full rounded-xl border border-border bg-background px-3 py-2 text-sm";
  return (
    <div className="wrap py-14">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div><div className="eyebrow">Staff</div><h1 className="mt-3 text-4xl leading-tight md:text-6xl">Teaching <em className="text-accent">desk.</em></h1></div>
        <div className="flex flex-wrap gap-2">
          <Button asChild variant="outline"><Link to="/manage/quizzes">Quizzes ↗</Link></Button>
          <Button asChild><Link to="/manage/lessons">Edit lessons & resources ↗</Link></Button>
        </div>
      </div>
      <div className="mt-12 grid gap-10 md:grid-cols-2">
        <section>
          <h2 className="text-3xl">Submissions to grade</h2>
          <div className="mt-4 space-y-4">
            {q.data?.subs.map((s) => (
              <form key={s.id} className="rounded-xl border border-border bg-card p-5" onSubmit={(e) => {
                e.preventDefault();
                const f = new FormData(e.currentTarget);
                grade.mutate({ id: s.id, grade: Number(f.get("grade")), feedback: String(f.get("feedback") ?? "") });
              }}>
                <span className="eyebrow">{s.assignments?.title} · {s.status}</span>
                <p className="mt-1 font-semibold text-primary">{name(s.student_user_id)}</p>
                <p className="mt-2 text-sm">{s.answer_text}</p>
                <HomeworkFiles userId={s.student_user_id} assignmentId={s.assignment_id} />
                <div className="mt-3 grid grid-cols-[6rem_1fr_auto] gap-2">
                  <input name="grade" type="number" min={0} max={100} required defaultValue={s.grade ?? ""} aria-label="Grade" className={input} />
                  <input name="feedback" defaultValue={s.feedback ?? ""} placeholder="Feedback" aria-label="Feedback" className={input} />
                  <button className="rounded-lg bg-primary px-3 text-xs font-semibold text-primary-foreground">Save</button>
                </div>
              </form>
            ))}
            {q.data?.subs.length === 0 && <p className="text-sm text-muted-foreground">No submissions yet.</p>}
          </div>
        </section>
        <section>
          <h2 className="text-3xl">Assignments</h2>
          <form className="mt-4 space-y-2 rounded-xl border border-border bg-card p-5" onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            const due = String(f.get("due_at") ?? "");
            create.mutate({ course_id: String(f.get("course_id")), title: String(f.get("title")), instructions: String(f.get("instructions")), due_at: due ? new Date(due).toISOString() : null });
            e.currentTarget.reset();
          }}>
            <select name="course_id" required aria-label="Course" className={input}>{q.data?.courses.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}</select>
            <input name="title" required placeholder="Title" aria-label="Title" className={input} />
            <textarea name="instructions" required placeholder="Instructions" aria-label="Instructions" rows={3} className={input} />
            <input name="due_at" type="date" aria-label="Due date" className={input} />
            <button className="rounded-lg bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground">Publish assignment</button>
          </form>
          <ul className="mt-4 space-y-2">
            {q.data?.assignments.map((a) => (
              <li key={a.id} className="flex items-center justify-between gap-3 rounded-xl border border-border bg-card p-4 text-sm">
                <span className="min-w-0"><b className="text-primary">{a.title}</b> <span className="text-muted-foreground">· {a.courses?.title} · {a.status}</span></span>
                <button onClick={() => setStatus.mutate({ id: a.id, status: a.status === "archived" ? "published" : "archived" })} className="shrink-0 text-xs font-semibold text-accent">
                  {a.status === "archived" ? "Republish" : "Archive"}
                </button>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
