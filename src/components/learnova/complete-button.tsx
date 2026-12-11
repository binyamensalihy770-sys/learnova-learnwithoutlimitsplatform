import { Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useSession } from "@/lib/auth";

export function CompleteButton({ lessonId, courseId }: { lessonId: string; courseId: string }) {
  const { user, ready } = useSession();
  const qc = useQueryClient();
  const key = ["completion", lessonId, user?.id];
  const done = useQuery({
    queryKey: key,
    enabled: !!user,
    queryFn: async () => {
      const { data } = await supabase.from("lesson_completions").select("lesson_id").eq("lesson_id", lessonId).eq("student_user_id", user?.id ?? "").maybeSingle();
      return !!data;
    },
  });
  const toggle = useMutation({
    mutationFn: async (complete: boolean) => {
      const uid = user?.id ?? "";
      if (complete) {
        await supabase.from("course_enrollments").upsert({ course_id: courseId, student_user_id: uid }, { onConflict: "course_id,student_user_id", ignoreDuplicates: true });
        const { error } = await supabase.from("lesson_completions").insert({ lesson_id: lessonId, student_user_id: uid });
        if (error) throw error;
      } else {
        const { error } = await supabase.from("lesson_completions").delete().eq("lesson_id", lessonId).eq("student_user_id", uid);
        if (error) throw error;
      }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["completion", lessonId] });
      qc.invalidateQueries({ queryKey: ["enrollment", courseId] });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
    },
    onError: () => toast.error("Couldn't save your progress."),
  });
  if (!ready) return null;
  if (!user) return <Link to="/auth" className="text-xs font-semibold text-primary hover:text-accent">Sign in to track progress ↗</Link>;
  return done.data ? (
    <button onClick={() => toggle.mutate(false)} disabled={toggle.isPending} className="rounded-xl border border-accent px-4 py-3 text-xs font-semibold text-accent">✓ Completed — undo</button>
  ) : (
    <button onClick={() => toggle.mutate(true)} disabled={toggle.isPending || done.isLoading} className="rounded-lg bg-primary px-4 py-3 text-xs font-semibold text-primary-foreground">Mark lesson complete</button>
  );
}
