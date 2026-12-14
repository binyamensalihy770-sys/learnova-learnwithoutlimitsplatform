import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Award, BookOpen, ClipboardList, Compass, GraduationCap, Sparkles } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { isStaffRole, useRoles } from "@/lib/auth";
import { greetingFor } from "@/lib/greeting";
import { CardSkeleton, EmptyState, Progress, RoleBadge, SectionHeading, StatCard } from "@/components/learnova/design";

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

type CourseCard = {
  course_id: string;
  total: number;
  done: number;
  courses: { id: string; slug: string; title: string; code: string; units: { topics: { lessons: { id: string; status: string }[] }[] }[] } | null;
};

function Dashboard() {
  const { userId } = Route.useRouteContext();
  const roles = useRoles(userId).data ?? [];
  const staff = isStaffRole(roles);
  const q = useQuery({
    queryKey: ["dashboard", userId],
    queryFn: async () => {
      const [profile, enrollments, completions, quizzes, attempts, certs, submissions] = await Promise.all([
        supabase.from("profiles").select("given_name, family_name").eq("id", userId).maybeSingle(),
        supabase.from("course_enrollments").select("course_id, status, courses(id, slug, title, code, units(topics(lessons(id, status))))").eq("student_user_id", userId),
        supabase.from("lesson_completions").select("lesson_id").eq("student_user_id", userId),
        supabase.from("quizzes").select("id, title, max_attempts, course_id").eq("status", "published"),
        supabase.from("quiz_attempts").select("quiz_id, score, max_score, submitted_at").eq("student_user_id", userId).order("submitted_at", { ascending: false }),
        supabase.from("certificates").select("certificate_code, issued_at, courses(title)").eq("student_user_id", userId),
        supabase.from("assignment_submissions").select("id, status, submitted_at").eq("student_user_id", userId),
      ]);
      const done = new Set((completions.data ?? []).map((c) => c.lesson_id));
      const courses: CourseCard[] = (enrollments.data ?? []).map((e) => {
        const ids = (e.courses?.units ?? []).flatMap((u) => u.topics.flatMap((t) => t.lessons.filter((l) => l.status === "published").map((l) => l.id)));
        const n = ids.filter((id) => done.has(id)).length;
        return { ...e, total: ids.length, done: n };
      });
      return { profile: profile.data, courses, quizzes: quizzes.data ?? [], attempts: attempts.data ?? [], certs: certs.data ?? [], subs: submissions.data ?? [] };
    },
  });
  const d = q.data;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const email = useQuery({ queryKey: ["me-email"], queryFn: async () => (await supabase.auth.getUser()).data.user?.email ?? "" }).data ?? "";
  const name = d?.profile?.given_name || email.split("@")[0];
  const badge = roles.includes("administrator") ? "Administrator" : staff ? "Staff" : "Student";

  const lessonsDone = d?.courses.reduce((a, c) => a + c.done, 0) ?? 0;
  const lessonsTotal = d?.courses.reduce((a, c) => a + c.total, 0) ?? 0;
  const overall = lessonsTotal ? Math.round((lessonsDone / lessonsTotal) * 100) : 0;
  const nextCourse = d?.courses.find((c) => c.done < c.total) ?? d?.courses[0];
  const graded = d?.subs.filter((s) => s.status === "graded").length ?? 0;
  const pending = d?.subs.filter((s) => s.status !== "graded").length ?? 0;

  return (
    <div className="wrap py-10 md:py-14">
      <header className="animate-fade-up">
        <RoleBadge label={badge} />
        <h1 className="mt-4 text-4xl leading-tight md:text-6xl">{greetingFor()}{name ? `, ${name}` : ""}.</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {lessonsTotal > 0 ? `You've completed ${lessonsDone} of ${lessonsTotal} lessons — ${nextCourse ? `"${nextCourse.courses?.title}" is up next.` : "all courses finished."}` : "Let's find your first course."}
        </p>
      </header>

      {q.isLoading && (
        <div className="mt-10 grid gap-4 md:grid-cols-3">
          <CardSkeleton /><CardSkeleton /><CardSkeleton />
        </div>
      )}

      {d && (
        <>
          <div className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-4 md:gap-4">
            <StatCard label="Lessons done" value={lessonsDone} tone="accent" />
            <StatCard label="Overall progress" value={`${overall}%`} tone="success" />
            <StatCard label="Quizzes taken" value={d.attempts.length} tone="info" />
            <StatCard label="Certificates" value={d.certs.length} tone="warning" />
          </div>

          {staff && (
            <section className="panel-tint mt-8 rounded-xl border border-border p-6">
              <div className="flex items-center gap-2"><Sparkles className="h-4 w-4 text-accent" /><h2 className="text-2xl">Staff desk</h2></div>
              <div className="mt-4 flex flex-wrap gap-3">
                <Link to="/manage" className="rounded-lg bg-primary px-4 py-2.5 text-xs font-semibold text-primary-foreground hover:bg-primary/90">Review homework</Link>
                <Link to="/manage/lessons" className="rounded-lg bg-primary px-4 py-2.5 text-xs font-semibold text-primary-foreground hover:bg-primary/90">Edit lessons &amp; uploads</Link>
                <Link to="/manage/quizzes" className="rounded-lg bg-primary px-4 py-2.5 text-xs font-semibold text-primary-foreground hover:bg-primary/90">Manage quizzes</Link>
              </div>
            </section>
          )}

          <div className="mt-12 grid gap-10 lg:grid-cols-[1fr_340px]">
            <section>
              <SectionHeading action={<Link to="/catalog" className="text-xs font-semibold text-primary hover:text-accent">Browse catalog</Link>}>Your courses</SectionHeading>
              {d.courses.length === 0 ? (
                <EmptyState icon={<Compass className="h-6 w-6" />} title="No enrollments yet" hint="Browse the catalog and enroll in your first course."
                  action={<Link to="/catalog" className="rounded-lg bg-primary px-4 py-2.5 text-xs font-semibold text-primary-foreground hover:bg-primary/90">Explore the catalog</Link>} />
              ) : (
                <div className="space-y-4">
                  {d.courses.map((c: CourseCard, i) => {
                    const pct = c.total ? Math.round((c.done / c.total) * 100) : 0;
                    return (
                      <Link key={c.course_id} to="/course/$slug" params={{ slug: c.courses?.slug ?? "" }}
                        className="surface-card animate-fade-up block p-6 hover:border-primary" style={{ animationDelay: `${i * 60}ms` }}>
                        <div className="flex items-center justify-between gap-3">
                          <span className="eyebrow">{c.courses?.code}</span>
                          <span className="text-xs font-semibold text-accent">{pct}%</span>
                        </div>
                        <p className="mt-1 font-serif text-2xl text-primary">{c.courses?.title}</p>
                        <Progress value={pct} className="mt-3" />
                        <p className="mt-2 text-xs text-muted-foreground">{c.done} of {c.total} lessons</p>
                      </Link>
                    );
                  })}
                </div>
              )}

              <div className="mt-10">
                <SectionHeading>Quick actions</SectionHeading>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                  <Link to="/homework" className="surface-card flex flex-col items-start gap-2 p-4 hover:border-primary"><ClipboardList className="h-5 w-5 text-accent" /><span className="text-sm font-semibold text-primary">Homework{pending > 0 ? ` (${pending} awaiting grade)` : ""}</span></Link>
                  <Link to="/catalog" className="surface-card flex flex-col items-start gap-2 p-4 hover:border-primary"><BookOpen className="h-5 w-5 text-info" /><span className="text-sm font-semibold text-primary">Catalog</span></Link>
                  <Link to="/verify" className="surface-card flex flex-col items-start gap-2 p-4 hover:border-primary"><Award className="h-5 w-5 text-success" /><span className="text-sm font-semibold text-primary">Verify certificate</span></Link>
                </div>
              </div>
            </section>

            <aside className="space-y-8">
              <div>
                <SectionHeading>Quizzes</SectionHeading>
                <ul className="space-y-3">
                  {d.quizzes.map((z) => {
                    const mine = d.attempts.filter((a) => a.quiz_id === z.id);
                    const best = mine[0];
                    return (
                      <li key={z.id} className="surface-card p-4">
                        <Link to="/quiz/$quizId" params={{ quizId: z.id }} className="font-semibold text-primary hover:text-accent">{z.title}</Link>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                          {best ? `Last score ${best.score}/${best.max_score} · ` : ""}{mine.length}/{z.max_attempts} attempts used
                        </p>
                      </li>
                    );
                  })}
                  {d.quizzes.length === 0 && <li><EmptyState icon={<GraduationCap className="h-5 w-5" />} title="No quizzes yet" hint="Enroll in a course to see its quizzes." /></li>}
                </ul>
              </div>
              <div>
                <SectionHeading>Certificates</SectionHeading>
                <ul className="space-y-3">
                  {d.certs.map((c) => (
                    <li key={c.certificate_code} className="surface-card p-4 text-sm">
                      <p className="font-semibold text-primary">{c.courses?.title}</p>
                      <p className="font-mono text-xs text-muted-foreground">{c.certificate_code}</p>
                    </li>
                  ))}
                  {d.certs.length === 0 && <li><EmptyState icon={<Award className="h-5 w-5" />} title="No certificates yet" hint="Finish every lesson in a course to earn one." /></li>}
                </ul>
              </div>
              {graded > 0 && <p className="text-xs text-muted-foreground">{graded} graded submission{graded === 1 ? "" : "s"} — see feedback in homework.</p>}
            </aside>
          </div>
        </>
      )}
    </div>
  );
}
