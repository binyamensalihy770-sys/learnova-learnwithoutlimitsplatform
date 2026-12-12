import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Download, Plus, Trash2, Upload } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { StaffGate } from "@/components/learnova/staff-gate";
import { Button } from "@/components/ui/button";
import { questionSchema, quizImportSchema, quizTemplate } from "@/lib/quiz-import";

export const Route = createFileRoute("/_authenticated/manage/quizzes")({
  head: () => ({ meta: [
    { title: "Quiz editor — Learnova" },
    { name: "description", content: "Create, import, and publish quizzes for Learnova courses." },
    { property: "og:title", content: "Quiz editor — Learnova" },
    { property: "og:description", content: "Create, import, and publish quizzes for Learnova courses." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary_large_image" },
  ] }),
  component: () => { const { userId } = Route.useRouteContext(); return <StaffGate userId={userId} need="staff"><QuizEditor userId={userId} /></StaffGate>; },
});

const input = "w-full min-w-0 border border-border bg-background px-3 py-2 text-sm";

function QuizEditor({ userId }: { userId: string }) {
  const qc = useQueryClient();
  const [selected, setSelected] = useState("");
  const [type, setType] = useState("multiple_choice");
  const q = useQuery({ queryKey: ["manage-quizzes"], queryFn: async () => {
    const [courses, quizzes] = await Promise.all([
      supabase.from("courses").select("id,title").order("title"),
      supabase.from("quizzes").select("*,quiz_questions(*)").order("created_at", { ascending: false }),
    ]);
    if (courses.error) throw courses.error;
    if (quizzes.error) throw quizzes.error;
    return { courses: courses.data, quizzes: quizzes.data };
  } });
  const quiz = q.data?.quizzes.find((item) => item.id === selected);
  const refresh = () => { qc.invalidateQueries({ queryKey: ["manage-quizzes"] }); qc.invalidateQueries({ queryKey: ["dashboard"] }); };
  const run = useMutation({ mutationFn: async (work: () => Promise<void>) => work(), onSuccess: () => { refresh(); toast.success("Quiz saved."); }, onError: (e) => toast.error(e instanceof Error ? e.message : "Quiz didn't save.") });
  const createQuiz = async (courseId: string, value: ReturnType<typeof quizImportSchema.parse>) => {
    const { questions, ...metadata } = value;
    const { data, error } = await supabase.from("quizzes").insert({ ...metadata, course_id: courseId, created_by: userId, status: "draft" }).select("id").single();
    if (error) throw error;
    const result = await supabase.from("quiz_questions").insert(questions.map((question, position) => ({ ...question, position, quiz_id: data.id })));
    if (result.error) { await supabase.from("quizzes").delete().eq("id", data.id); throw result.error; }
    setSelected(data.id);
  };
  return <div className="wrap py-14">
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div><div className="eyebrow">Staff · assessments</div><h1 className="mt-3 text-5xl sm:text-6xl">Quiz <em className="text-accent">editor.</em></h1></div>
      <Button asChild variant="outline"><Link to="/manage">Teaching desk</Link></Button>
    </div>
    {q.isError && <p role="alert" className="mt-8 text-sm text-destructive">Quizzes could not be loaded. Please try again later.</p>}
    {q.isLoading && <p className="mt-8 text-sm text-muted-foreground">Loading quizzes…</p>}
    <div className="mt-10 grid gap-10 lg:grid-cols-[320px_minmax(0,1fr)]">
      <section className="min-w-0">
        <h2 className="text-3xl">New quiz</h2>
        <form className="mt-4 space-y-3" onSubmit={(e) => {
          e.preventDefault(); const form = e.currentTarget; const f = new FormData(form);
          run.mutate(async () => {
            const { data, error } = await supabase.from("quizzes").insert({ title: String(f.get("title")).trim(), course_id: String(f.get("course")), created_by: userId, status: "draft" }).select("id").single();
            if (error) throw error; setSelected(data.id); form.reset();
          });
        }}>
          <label className="block text-sm">Course<select name="course" required aria-label="New quiz course" className={`${input} mt-1`}><option value="">Choose course</option>{q.data?.courses.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}</select></label>
          <label className="block text-sm">Title<input name="title" required aria-label="New quiz title" className={`${input} mt-1`} /></label>
          <Button disabled={run.isPending || !q.data} type="submit"><Plus />Create draft</Button>
        </form>
        <h2 className="mt-8 text-3xl">Upload quiz</h2>
        <form className="mt-4 space-y-3" onSubmit={(e) => {
          e.preventDefault(); const form = e.currentTarget; const f = new FormData(form);
          run.mutate(async () => {
            const file = f.get("json"); if (!(file instanceof File) || !file.size) throw new Error("Choose a quiz JSON file.");
            if (file.size > 1024 * 1024) throw new Error("Quiz JSON must be under 1 MB.");
            let value: unknown; try { value = JSON.parse(await file.text()); } catch { throw new Error("This file isn't valid JSON."); }
            const parsed = quizImportSchema.safeParse(value);
            if (!parsed.success) throw new Error(parsed.error.issues[0]?.message ?? "Invalid quiz file.");
            await createQuiz(String(f.get("course")), parsed.data); form.reset();
          });
        }}>
          <select name="course" required aria-label="Import quiz course" className={input}><option value="">Choose course</option>{q.data?.courses.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}</select>
          <input name="json" type="file" accept=".json,application/json" required aria-label="Quiz JSON file" className="block w-full min-w-0 text-sm" />
          <div className="flex flex-wrap gap-2"><Button type="submit" disabled={run.isPending || !q.data}><Upload />Import JSON</Button><Button type="button" variant="outline" onClick={() => {
            const url = URL.createObjectURL(new Blob([JSON.stringify(quizTemplate, null, 2)], { type: "application/json" }));
            const a = document.createElement("a"); a.href = url; a.download = "learnova-quiz-template.json"; a.click(); URL.revokeObjectURL(url);
          }}><Download />Template</Button></div>
        </form>
        <h2 className="mt-8 text-3xl">Your quizzes</h2>
        <div className="mt-4 space-y-2">{q.data?.quizzes.map((z) => <Button key={z.id} type="button" variant={selected === z.id ? "secondary" : "outline"} className="h-auto w-full justify-between whitespace-normal py-3 text-left" onClick={() => setSelected(z.id)}><span className="min-w-0 break-words">{z.title}</span><span className="shrink-0 text-xs text-muted-foreground">{z.status}</span></Button>)}</div>
      </section>
      <section className="min-w-0 border-t border-border pt-6 lg:border-l lg:border-t-0 lg:pl-8 lg:pt-0">
        {!quiz && <p className="text-sm text-muted-foreground">No quiz selected.</p>}
        {quiz && <>
          <h2 className="break-words text-3xl">{quiz.title}</h2>
          <form key={quiz.id} className="mt-4 space-y-3" onSubmit={(e) => {
            e.preventDefault(); const f = new FormData(e.currentTarget);
            run.mutate(async () => { const { error } = await supabase.from("quizzes").update({ title: String(f.get("title")).trim(), max_attempts: Number(f.get("attempts")), time_limit_minutes: f.get("minutes") ? Number(f.get("minutes")) : null }).eq("id", quiz.id); if (error) throw error; });
          }}>
            <label className="block text-sm">Title<input name="title" required defaultValue={quiz.title} className={`${input} mt-1`} /></label>
            <div className="grid grid-cols-2 gap-3"><label className="block text-sm">Max attempts<input name="attempts" type="number" min={1} required defaultValue={quiz.max_attempts} className={`${input} mt-1`} /></label><label className="block text-sm">Time limit (minutes)<input name="minutes" type="number" min={1} defaultValue={quiz.time_limit_minutes ?? ""} className={`${input} mt-1`} /></label></div>
            <div className="flex flex-wrap gap-2"><Button type="submit" disabled={run.isPending}>Save settings</Button><Button type="button" variant="outline" disabled={run.isPending} onClick={() => run.mutate(async () => {
              if (quiz.status !== "published") {
                if (!quiz.quiz_questions.length) throw new Error("Add at least one question before publishing.");
                for (const question of quiz.quiz_questions) { const parsed = questionSchema.safeParse(question); if (!parsed.success) throw new Error("Each question needs a valid answer key before publishing."); }
              }
              const { error } = await supabase.from("quizzes").update({ status: quiz.status === "published" ? "draft" : "published" }).eq("id", quiz.id); if (error) throw error;
            })}>{quiz.status === "published" ? "Unpublish" : "Publish quiz"}</Button></div>
          </form>
          <h3 className="mt-8 text-2xl">Questions · {quiz.quiz_questions.length}</h3>
          <ol className="mt-4 space-y-3">{[...quiz.quiz_questions].sort((a,b) => a.position-b.position).map((item, i) => <li key={item.id} className="rounded-xl border border-border bg-card p-4">
            <div className="flex items-start justify-between gap-3"><p className="min-w-0 break-words font-semibold text-primary">{i + 1}. {item.prompt}</p><Button type="button" variant="ghost" size="icon" title="Remove question" aria-label={`Remove question ${i+1}`} disabled={run.isPending || quiz.status === "published"} onClick={() => { if (confirm("Remove this question?")) run.mutate(async () => { const { error } = await supabase.from("quiz_questions").delete().eq("id", item.id); if (error) throw error; }); }}><Trash2 /></Button></div>
            <p className="mt-2 break-words text-sm">Answer: {item.correct_answer} · {item.points} points</p>
          </li>)}</ol>
          {quiz.status !== "published" && <form className="mt-6 space-y-3 border-t border-border pt-6" onSubmit={(e) => {
            e.preventDefault(); const form = e.currentTarget; const f = new FormData(form);
            run.mutate(async () => {
              const parsed = questionSchema.safeParse({ prompt: f.get("prompt"), question_type: type, options: type === "multiple_choice" ? String(f.get("options")).split("\n").map((s) => s.trim()).filter(Boolean) : [], correct_answer: f.get("answer"), points: Number(f.get("points")) });
              if (!parsed.success) throw new Error(parsed.error.issues[0]?.message ?? "Invalid question.");
              const position = Math.max(-1, ...quiz.quiz_questions.map((item) => item.position)) + 1;
              const { error } = await supabase.from("quiz_questions").insert({ ...parsed.data, quiz_id: quiz.id, position }); if (error) throw error; form.reset();
            });
          }}>
            <h3 className="text-2xl">Add question</h3>
            <select value={type} onChange={(e) => setType(e.target.value)} aria-label="Question type" className={input}><option value="multiple_choice">Multiple choice</option><option value="short_answer">Short answer</option></select>
            <label className="block text-sm">Question<textarea name="prompt" required rows={3} className={`${input} mt-1`} /></label>
            {type === "multiple_choice" && <label className="block text-sm">Options (one per line)<textarea name="options" required rows={4} className={`${input} mt-1`} /></label>}
            <div className="grid gap-3 sm:grid-cols-[1fr_100px]"><label className="block text-sm">Correct answer<input name="answer" required className={`${input} mt-1`} /></label><label className="block text-sm">Points<input name="points" type="number" min={0.01} step={0.01} required defaultValue={1} className={`${input} mt-1`} /></label></div>
            <Button type="submit" disabled={run.isPending}><Plus />Add question</Button>
          </form>}
        </>}
      </section>
    </div>
  </div>;
}