import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";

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
      return { assignments: a.data, subs: s.data ?? [] };
    },
  });
  const submit = useMutation({
    mutationFn: async ({ id, text, existing }: { id: string; text: string; existing: boolean }) => {
      const { error } = existing
        ? await supabase.from("assignment_submissions").update({ answer_text: text }).eq("assignment_id", id).eq("student_user_id", userId)
        : await supabase.from("assignment_submissions").insert({ assignment_id: id, student_user_id: userId, answer_text: text });
      if (error) throw error;
    },
    onSuccess: () => { toast.success("Submitted."); qc.invalidateQueries({ queryKey: ["homework"] }); },
    onError: () => toast.error("Couldn't submit."),
  });
  return (
    <div className="wrap py-14">
      <div className="eyebrow">Homework</div>
      <h1 className="mt-3 text-6xl">Your <em className="text-accent">assignments.</em></h1>
      {q.isLoading && <p className="mt-8 text-sm text-muted-foreground">Loading…</p>}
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
                  const text = String(new FormData(e.currentTarget).get("answer") ?? "").trim();
                  if (!text) return;
                  submit.mutate({ id: a.id, text, existing: !!sub });
                }}>
                  <textarea name="answer" aria-label={`Answer for ${a.title}`} defaultValue={sub?.answer_text ?? ""} rows={4} className="w-full rounded-xl border border-border bg-background p-3 text-sm" />
                  <div className="mt-2 flex items-center gap-4">
                    <button disabled={submit.isPending} className="rounded-lg bg-primary px-4 py-3 text-xs font-semibold text-primary-foreground">{sub ? "Update submission" : "Submit"}</button>
                    {sub && <span className="text-xs text-muted-foreground">Submitted {new Date(sub.submitted_at).toLocaleString()}</span>}
                  </div>
                </form>
              )}
            </article>
          );
        })}
        {q.data && q.data.assignments.length === 0 && <p className="text-sm text-muted-foreground">No homework yet. Assignments appear here for courses you're enrolled in.</p>}
      </div>
    </div>
  );
}
