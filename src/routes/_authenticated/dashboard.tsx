import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { canManageCurriculum, isStaffRole, useRoles } from "@/lib/auth";

export const Route = createFileRoute("/_authenticated/dashboard")({
  head: () => ({
    meta: [
      { title: "Dashboard — Learnova" },
      { name: "description", content: "Your courses, progress and work at Learnova." },
      { property: "og:title", content: "Dashboard — Learnova" },
      { property: "og:description", content: "Your courses, progress and work at Learnova." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Dashboard,
});

function Dashboard() {
  const { userId } = Route.useRouteContext();
  const q = useQuery({
    queryKey: ["dashboard", userId],
    queryFn: async () => {
      const [profile, enrollments, completions, quizzes, attempts, certs] = await Promise.all([
        supabase.from("profiles").select("given_name, family_name").eq("id", userId).maybeSingle(),
        supabase.from("course_enrollments").select("course_id, status, courses(id, slug, title, code, units(topics(lessons(id, status))))").eq("student_user_id", userId),
        supabase.from("lesson_completions").select("lesson_id").eq("student_user_id", userId),
        supabase.from("quizzes").select("id, title, max_attempts, course_id").eq("status", "published"),
        supabase.from("quiz_attempts").select("quiz_id, score, max_score, submitted_at").eq("student_user_id", userId).order("submitted_at", { ascending: false }),
        supabase.from("certificates").select("certificate_code, issued_at, courses(title)").eq("student_user_id", userId),
      ]);
      const done = new Set((completions.data ?? []).map((c) => c.lesson_id));
      const courses = (enrollments.data ?? []).map((e) => {
        const ids = (e.courses?.units ?? []).flatMap((u) => u.topics.flatMap((t) => t.lessons.filter((l) => l.status === "published").map((l) => l.id)));
        const n = ids.filter((id) => done.has(id)).length;
        return { ...e, total: ids.length, done: n };
      });
      return { profile: profile.data, courses, quizzes: quizzes.data ?? [], attempts: attempts.data ?? [], certs: certs.data ?? [] };
    },
  });
  const d = q.data;
  const roles = useRoles(userId).data ?? [];
  const staff = isStaffRole(roles);
  const email = useQuery({ queryKey: ["me-email"], queryFn: async () => (await supabase.auth.getUser()).data.user?.email ?? "" }).data ?? "";
  const name = d?.profile?.given_name || email.split("@")[0];
  const badge = roles.includes("administrator") ? "Administrator" : staff ? "Staff" : "Student";
  return (
    <div className="wrap py-14">
      <span className="rounded-full bg-accent px-3 py-1 text-xs font-semibold text-primary-foreground">{badge}</span>
      <h1 className="mt-3 text-6xl">Welcome back{name ? `, ${name}` : ""}.</h1>
      <div className="mt-6 flex flex-wrap gap-3">
        <Link to="/timetables" className="rounded-lg border border-primary px-4 py-3 text-xs font-semibold text-primary hover:bg-secondary">
          My timetable ↗
        </Link>
        <Link to="/progress" className="rounded-lg border border-primary px-4 py-3 text-xs font-semibold text-primary hover:bg-secondary">
          My performance ↗
        </Link>
      </div>
      {staff && (
        <section className="mt-10 rounded-xl border border-border bg-card p-6">
          <h2 className="text-3xl">Staff desk</h2>
          <div className="mt-4 flex flex-wrap gap-3">
            <Link to="/manage" className="rounded-lg bg-primary px-4 py-3 text-xs font-semibold text-primary-foreground">Review homework ↗</Link>
            {canManageCurriculum(roles) && <Link to="/manage/lessons" className="rounded-lg bg-primary px-4 py-3 text-xs font-semibold text-primary-foreground">Edit lessons & uploads ↗</Link>}
            {canManageCurriculum(roles) && <Link to="/manage/quizzes" className="rounded-lg bg-primary px-4 py-3 text-xs font-semibold text-primary-foreground">Manage quizzes ↗</Link>}
            {canManageCurriculum(roles) && <Link to="/manage/timetables" className="rounded-lg bg-primary px-4 py-3 text-xs font-semibold text-primary-foreground">Timetable uploader ↗</Link>}
            <Link to="/manage/performance" className="rounded-lg bg-primary px-4 py-3 text-xs font-semibold text-primary-foreground">Class performance ↗</Link>
          </div>
        </section>
      )}
      {q.isLoading && <p className="mt-8 text-sm text-muted-foreground">Loading your studies…</p>}
      {d && (
        <div className="mt-12 grid gap-10 md:grid-cols-[1fr_340px]">
          <section>
            <h2 className="text-3xl">Your courses</h2>
            {d.courses.length === 0 && (
              <p className="mt-4 text-sm text-muted-foreground">You haven't enrolled yet. <Link to="/catalog" className="text-accent">Browse the catalog ↗</Link></p>
            )}
            <div className="mt-6 space-y-4">
              {d.courses.map((c) => {
                const pct = c.total ? Math.round((c.done / c.total) * 100) : 0;
                return (
                  <Link key={c.course_id} to="/course/$slug" params={{ slug: c.courses?.slug ?? "" }} className="block rounded-xl border border-border bg-card p-6 hover:border-primary">
                    <span className="eyebrow">{c.courses?.code}</span>
                    <p className="mt-1 font-serif text-2xl text-primary">{c.courses?.title}</p>
                    <div className="mt-3 h-1 bg-secondary"><div className="h-1 bg-accent" style={{ width: `${pct}%` }} /></div>
                    <p className="mt-2 text-xs text-muted-foreground">{c.done} of {c.total} lessons · {pct}%</p>
                  </Link>
                );
              })}
            </div>
          </section>
          <aside className="space-y-8">
            <div>
              <h2 className="text-2xl">Quizzes</h2>
              <ul className="mt-3 space-y-2">
                {d.quizzes.map((z) => {
                  const mine = d.attempts.filter((a) => a.quiz_id === z.id);
                  const best = mine[0];
                  return (
                    <li key={z.id} className="rounded-xl border border-border bg-card p-4">
                      <Link to="/quiz/$quizId" params={{ quizId: z.id }} className="font-semibold text-primary hover:text-accent">{z.title} ↗</Link>
                      <p className="text-xs text-muted-foreground">
                        {best ? `Last score ${best.score}/${best.max_score} · ` : ""}{mine.length}/{z.max_attempts} attempts used
                      </p>
                    </li>
                  );
                })}
                {d.quizzes.length === 0 && <li className="text-sm text-muted-foreground">Enrol in a course to see its quizzes.</li>}
              </ul>
            </div>
            <div>
              <h2 className="text-2xl">Certificates</h2>
              <ul className="mt-3 space-y-2">
                {d.certs.map((c) => (
                  <li key={c.certificate_code} className="rounded-xl border border-border bg-card p-4 text-sm">
                    <p className="font-semibold text-primary">{c.courses?.title}</p>
                    <p className="font-mono text-xs">{c.certificate_code}</p>
                  </li>
                ))}
                {d.certs.length === 0 && <li className="text-sm text-muted-foreground">Finish every lesson in a course to earn one.</li>}
              </ul>
            </div>
            <Link to="/homework" className="inline-block text-xs font-semibold text-primary hover:text-accent">Go to homework ↗</Link>
          </aside>
        </div>
      )}
    </div>
  );
}
