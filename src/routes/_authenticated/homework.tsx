import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { HomeworkFiles } from "@/components/learnova/homework-files";
import { uploadLearningFile, validateLearningFile } from "@/lib/learning-files";
import { Send } from "lucide-react";

export const Route = createFileRoute("/_authenticated/homework")({
  head: () => ({
    meta: [
      { title: "Homework — Learnova" },
      { name: "description", content: "Your Learnova assignments and feedback." },
      { property: "og:title", content: "Homework — Learnova" },
      { property: "og:description", content: "Your Learnova assignments and feedback." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Homework,
});

function Homework() {
  const { userId } = Route.useRouteContext();
  const qc = useQueryClient();
  const q = useQuery({
    queryKey: ["homework", userId],
    queryFn: async () => {
      const [a, s] = await Promise.all([
        supabase.from("assignments").select("id, title, instructions, due_at, courses(title)").eq("status", "published").order("due_at"),
        supabase.from("assignment_submissions").select("*").eq("student_user_id", userId),
      ]);
      if (a.error) throw a.error;
      if (s.error) throw s.error;
      return { assignments: a.data, subs: s.data ?? [] };
    },
  });
  const submit = useMutation({
    mutationFn: async ({ id, text, existing, files }: { id: string; text: string; existing: boolean; files: File[] }) => {
      files.forEach((file) => validateLearningFile(file, "homework"));
      const paths: string[] = [];
      try {
      for (const file of files) paths.push(await uploadLearningFile("homework-files", `${userId}/${id}`, file));
      const { error } = existing
        ? await supabase.from("assignment_submissions").update({ answer_text: text }).eq("assignment_id", id).eq("student_user_id", userId)
        : await supabase.from("assignment_submissions").insert({ assignment_id: id, student_user_id: userId, answer_text: text });
      if (error) throw error;
      } catch (error) {
        if (paths.length) await supabase.storage.from("homework-files").remove(paths);
        throw error;
      }
    },
    onSuccess: () => { toast.success("Submitted."); qc.invalidateQueries({ queryKey: ["homework"] }); qc.invalidateQueries({ queryKey: ["homework-files"] }); },
    onError: (error) => toast.error(error instanceof Error ? error.message : "Couldn't submit."),
  });
  return (
    <div className="wrap py-14">
      <div className="eyebrow">Homework</div>
      <h1 className="mt-3 text-6xl">Your <em className="text-accent">assignments.</em></h1>
      {q.isLoading && <p className="mt-8 text-sm text-muted-foreground">Loading…</p>}
      {q.isError && <p role="alert" className="mt-8 text-sm text-destructive">Homework could not be loaded. Please try again later.</p>}
      <div className="mt-10 space-y-6">
        {q.data?.assignments.map((a) => {
          const sub = q.data.subs.find((s) => s.assignment_id === a.id);
          return (
            <article key={a.id} className="rounded-xl border border-border bg-card p-6">
              <span className="eyebrow">{a.courses?.title}{a.due_at ? ` · due ${new Date(a.due_at).toLocaleDateString()}` : ""}</span>
              <h2 className="mt-2 text-3xl">{a.title}</h2>
              <p className="mt-2 text-sm">{a.instructions}</p>
              {sub?.status === "graded" || sub?.status === "returned" ? (
                <div className="mt-4 bg-secondary p-4 text-sm">
                  <p><b>Grade:</b> {sub.grade ?? "—"} / 100</p>
                  {sub.feedback && <p className="mt-1"><b>Feedback:</b> {sub.feedback}</p>}
                  <p className="mt-2 text-muted-foreground">Your answer: {sub.answer_text}</p>
                </div>
              ) : (
                <form className="mt-4" onSubmit={(e) => {
                  e.preventDefault();
                  const form = e.currentTarget;
                  const data = new FormData(form);
                  const text = String(data.get("answer") ?? "").trim();
                  const files = data.getAll("files").filter((file): file is File => file instanceof File && file.size > 0);
                  if (!text && !files.length && !sub) { toast.error("Add an answer or attach a file."); return; }
                  submit.mutate({ id: a.id, text, existing: !!sub, files }, { onSuccess: () => { const field = form.elements.namedItem("files"); if (field instanceof HTMLInputElement) field.value = ""; } });
                }}>
                  <textarea name="answer" aria-label={`Answer for ${a.title}`} defaultValue={sub?.answer_text ?? ""} rows={4} className="w-full rounded-xl border border-border bg-background p-3 text-sm" />
                  <label className="mt-3 block text-sm font-semibold text-primary">Attachments
                    <input type="file" name="files" multiple disabled={submit.isPending} accept="application/pdf,image/jpeg,image/png,video/mp4,video/webm" aria-label={`Attachments for ${a.title}`} className="mt-2 block w-full min-w-0 text-xs font-normal" />
                  </label>
                  <p className="mt-1 text-xs text-muted-foreground">PDF, JPG, PNG, MP4, WebM · up to 50 MB each</p>
                  <div className="mt-3 flex flex-wrap items-center gap-4">
                    <Button type="submit" disabled={submit.isPending}><Send />{submit.isPending ? "Submitting…" : sub ? "Update submission" : "Submit homework"}</Button>
                    {sub && <span className="text-xs text-muted-foreground">Submitted {new Date(sub.submitted_at).toLocaleString()}</span>}
                  </div>
                </form>
              )}
              {sub && <HomeworkFiles userId={userId} assignmentId={a.id} />}
            </article>
          );
        })}
        {q.data && q.data.assignments.length === 0 && <p className="text-sm text-muted-foreground">No homework yet. Assignments appear here for courses you're enrolled in.</p>}
      </div>
    </div>
  );
}
