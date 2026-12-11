import { Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useSession } from "@/lib/auth";

export function EnrollPanel({ courseId, lessonIds }: { courseId: string; lessonIds: string[] }) {
  const { user, ready } = useSession();
  const qc = useQueryClient();
  const status = useQuery({
    queryKey: ["enrollment", courseId, user?.id],
    enabled: !!user,
    queryFn: async () => {
      const [{ data: e }, { data: done }, { data: cert }] = await Promise.all([
        supabase.from("course_enrollments").select("id, status").eq("course_id", courseId).eq("student_user_id", user?.id ?? "").maybeSingle(),
        supabase.from("lesson_completions").select("lesson_id").eq("student_user_id", user?.id ?? "").in("lesson_id", lessonIds.length ? lessonIds : ["00000000-0000-0000-0000-000000000000"]),
        supabase.from("certificates").select("certificate_code").eq("course_id", courseId).eq("student_user_id", user?.id ?? "").maybeSingle(),
      ]);
      return { enrolled: !!e, done: done?.length ?? 0, cert: cert?.certificate_code ?? null };
    },
  });
  const enroll = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("course_enrollments").insert({ course_id: courseId, student_user_id: user?.id ?? "" });
      if (error) throw error;
    },
    onSuccess: () => { toast.success("You're enrolled."); qc.invalidateQueries({ queryKey: ["enrollment", courseId] }); qc.invalidateQueries({ queryKey: ["dashboard"] }); },
    onError: () => toast.error("Couldn't enrol right now."),
  });
  const certify = useMutation({
    mutationFn: async () => {
      const { data, error } = await supabase.rpc("issue_certificate", { _course_id: courseId });
      if (error) throw error;
      return data;
    },
    onSuccess: () => { toast.success("Certificate issued."); qc.invalidateQueries({ queryKey: ["enrollment", courseId] }); },
    onError: () => toast.error("Complete every lesson first."),
  });

  if (!ready) return null;
  if (!user)
    return (
      <div className="rounded-xl border border-border bg-card p-6">
        <p className="text-sm text-muted-foreground">Sign in to enrol and track your progress.</p>
        <Link to="/auth" className="mt-4 inline-block bg-primary px-4 py-3 text-xs font-semibold text-primary-foreground">Sign in to enrol</Link>
      </div>
    );
  const s = status.data;
  const pct = lessonIds.length ? Math.round(((s?.done ?? 0) / lessonIds.length) * 100) : 0;
  return (
    <div className="rounded-xl border border-border bg-card p-6">
      {s?.enrolled ? (
        <>
          <div className="eyebrow">Your progress</div>
          <p className="mt-2 font-serif text-4xl text-primary">{pct}%</p>
          <div className="mt-3 h-1 bg-secondary"><div className="h-1 bg-accent" style={{ width: `${pct}%` }} /></div>
          <p className="mt-2 text-xs text-muted-foreground">{s.done} of {lessonIds.length} lessons complete</p>
          {s.cert ? (
            <p className="mt-4 text-sm">Certificate: <span className="font-mono font-semibold text-primary">{s.cert}</span></p>
          ) : pct === 100 ? (
            <button onClick={() => certify.mutate()} disabled={certify.isPending} className="mt-4 bg-primary px-4 py-3 text-xs font-semibold text-primary-foreground">Claim certificate</button>
          ) : null}
        </>
      ) : (
        <button onClick={() => enroll.mutate()} disabled={enroll.isPending || status.isLoading} className="rounded-lg bg-primary px-4 py-3 text-xs font-semibold text-primary-foreground">
          Enrol in this course ↗
        </button>
      )}
    </div>
  );
}
