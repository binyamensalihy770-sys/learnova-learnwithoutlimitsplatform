import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/_authenticated/quiz/$quizId")({
  head: () => ({
    meta: [
      { title: "Quiz — Learnova" },
      { name: "description", content: "Take a Learnova quiz." },
      { property: "og:title", content: "Quiz — Learnova" },
      { property: "og:description", content: "Take a Learnova quiz." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Quiz,
});

function Quiz() {
  const { quizId } = Route.useParams();
  const { userId } = Route.useRouteContext();
  const qc = useQueryClient();
  const q = useQuery({
    queryKey: ["quiz", quizId, userId],
    queryFn: async () => {
      const [quiz, questions, attempts] = await Promise.all([
        supabase.from("quizzes").select("id, title, max_attempts, time_limit_minutes").eq("id", quizId).maybeSingle(),
        supabase.rpc("get_quiz_questions", { _quiz_id: quizId }),
        supabase.from("quiz_attempts").select("id, score, max_score, attempt_number").eq("quiz_id", quizId).eq("student_user_id", userId).order("attempt_number", { ascending: false }),
      ]);
      return { quiz: quiz.data, questions: questions.data ?? [], attempts: attempts.data ?? [] };
    },
  });
  const submit = useMutation({
    mutationFn: async (answers: Record<string, string>) => {
      const { error } = await supabase.rpc("submit_quiz", { _quiz_id: quizId, _answers: answers });
      if (error) throw error;
    },
    onSuccess: () => { toast.success("Quiz submitted."); qc.invalidateQueries({ queryKey: ["quiz", quizId] }); qc.invalidateQueries({ queryKey: ["dashboard"] }); },
    onError: () => toast.error("Couldn't submit this quiz."),
  });
  if (q.isLoading) return <div className="wrap py-14 text-sm text-muted-foreground">Loading quiz…</div>;
  const d = q.data;
  if (!d?.quiz) return <div className="wrap py-14"><h1 className="text-4xl">Quiz not available</h1><p className="mt-2 text-sm text-muted-foreground">Enrol in its course first.</p><Link to="/catalog" className="text-accent">Browse courses</Link></div>;
  const left = d.quiz.max_attempts - d.attempts.length;
  const last = d.attempts[0];
  return (
    <div className="wrap max-w-3xl py-14">
      <div className="eyebrow">Quiz · {left} of {d.quiz.max_attempts} attempts left</div>
      <h1 className="mt-3 text-5xl">{d.quiz.title}</h1>
      {last && <p className="mt-4 bg-secondary p-4 text-sm">Latest score: <b>{last.score} / {last.max_score}</b> (attempt {last.attempt_number})</p>}
      {left > 0 ? (
        <form className="mt-8 space-y-8" onSubmit={(e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          const answers: Record<string, string> = {};
          d.questions.forEach((qq) => { answers[qq.id] = String(f.get(qq.id) ?? ""); });
          submit.mutate(answers);
          e.currentTarget.reset();
        }}>
          {d.questions.map((qq, i) => (
            <fieldset key={qq.id} className="rounded-xl border border-border bg-card p-6">
              <legend className="px-2 text-xs font-bold text-accent">Question {i + 1}</legend>
              <p className="font-semibold text-primary">{qq.prompt}</p>
              {qq.question_type === "multiple_choice" ? (
                <div className="mt-3 space-y-2">
                  {(qq.options as string[]).map((o) => (
                    <label key={o} className="flex items-center gap-3 text-sm"><input type="radio" name={qq.id} value={o} required /> {o}</label>
                  ))}
                </div>
              ) : (
                <input name={qq.id} required aria-label={`Answer to question ${i + 1}`} className="mt-3 w-full rounded-xl border border-border bg-background px-3 py-2 text-sm" />
              )}
            </fieldset>
          ))}
          <button disabled={submit.isPending} className="rounded-lg bg-primary px-5 py-3 text-xs font-semibold text-primary-foreground">Submit answers</button>
        </form>
      ) : (
        <p className="mt-8 text-sm text-muted-foreground">You've used every attempt for this quiz.</p>
      )}
    </div>
  );
}
