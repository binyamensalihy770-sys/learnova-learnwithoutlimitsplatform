import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { BookOpen, ClipboardList, Inbox, Users } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { StaffGate } from "@/components/learnova/staff-gate";
import { greetingFor } from "@/lib/greeting";
import { CardSkeleton, EmptyState, SectionHeading, StatCard } from "@/components/learnova/design";

export const Route = createFileRoute("/_authenticated/dashboard/teaching")({
  head: () => ({
    meta: [
      { title: "Teaching workspace — Learnova" },
      { name: "description", content: "Classes, submissions and teaching tools." },
      { property: "og:title", content: "Teaching workspace — Learnova" },
      { property: "og:description", content: "Classes, submissions and teaching tools." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: TeachingGate,
});

function TeachingGate() {
  const { userId } = Route.useRouteContext();
  return <StaffGate userId={userId} need="staff"><Teaching /></TeachingGate>;
}

function Teaching() {
  const q = useQuery({
    queryKey: ["teaching"],
    queryFn: async () => {
      const [courses, assignments, subs, profiles] = await Promise.all([
        supabase.from("courses").select("id, title, code").order("title"),
        supabase.from("assignments").select("id, title, status, due_at, courses(title)").order("created_at", { ascending: false }),
        supabase.from("assignment_submissions").select("id, status, grade, submitted_at, student_user_id, assignments(title)").order("submitted_at", { ascending: false }),
        supabase.from("profiles").select("id, given_name, family_name"),
      ]);
      return { courses: courses.data ?? [], assignments: assignments.data ?? [], subs: subs.data ?? [], profiles: profiles.data ?? [] };
    },
  });
  const d = q.data;
  const name = (id: string) => {
    const p = d?.profiles.find((x) => x.id === id);
    return p ? `${p.given_name} ${p.family_name}`.trim() || "Student" : "Student";
  };
  const toGrade = d?.subs.filter((s) => s.status !== "graded") ?? [];
  const graded = d?.subs.filter((s) => s.status === "graded") ?? [];

  return (
    <div className="wrap py-10 md:py-14">
      <header className="animate-fade-up">
        <p className="eyebrow">Teaching workspace</p>
        <h1 className="mt-4 text-4xl leading-tight md:text-6xl">{greetingFor()}, teacher.</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {toGrade.length > 0 ? `${toGrade.length} submission${toGrade.length === 1 ? "" : "s"} waiting for your review.` : "Everything is graded — nicely done."}
        </p>
      </header>

      {q.isLoading && <div className="mt-10 grid gap-4 md:grid-cols-3"><CardSkeleton /><CardSkeleton /><CardSkeleton /></div>}

      {d && (
        <>
          <div className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-4 md:gap-4">
            <StatCard label="Courses" value={d.courses.length} tone="accent" />
            <StatCard label="Assignments" value={d.assignments.length} tone="info" />
            <StatCard label="Awaiting grade" value={toGrade.length} tone="warning" />
            <StatCard label="Graded" value={graded.length} tone="success" />
          </div>

          <div className="mt-12 grid gap-10 lg:grid-cols-[1fr_360px]">
            <section>
              <SectionHeading action={<Link to="/manage" className="text-xs font-semibold text-primary hover:text-accent">Open grading desk</Link>}>Latest submissions</SectionHeading>
              {toGrade.length === 0 ? (
                <EmptyState icon={<Inbox className="h-6 w-6" />} title="Inbox zero" hint="New submissions will appear here as students hand work in." />
              ) : (
                <ul className="space-y-3">
                  {toGrade.slice(0, 5).map((s, i) => (
                    <li key={s.id} className="surface-card animate-fade-up p-4" style={{ animationDelay: `${i * 50}ms` }}>
                      <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{s.assignments?.title}</p>
                      <p className="mt-1 font-semibold text-primary">{name(s.student_user_id)}</p>
                      <p className="mt-1 text-xs text-muted-foreground">{new Date(s.submitted_at ?? "").toLocaleDateString()}</p>
                    </li>
                  ))}
                </ul>
              )}

              <div className="mt-10">
                <SectionHeading>Teaching tools</SectionHeading>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                  <Link to="/manage" className="surface-card flex flex-col items-start gap-2 p-4 hover:border-primary"><ClipboardList className="h-5 w-5 text-accent" /><span className="text-sm font-semibold text-primary">Grade homework</span></Link>
                  <Link to="/manage/lessons" className="surface-card flex flex-col items-start gap-2 p-4 hover:border-primary"><BookOpen className="h-5 w-5 text-info" /><span className="text-sm font-semibold text-primary">Lessons &amp; media</span></Link>
                  <Link to="/manage/quizzes" className="surface-card flex flex-col items-start gap-2 p-4 hover:border-primary"><Users className="h-5 w-5 text-success" /><span className="text-sm font-semibold text-primary">Quizzes</span></Link>
                </div>
              </div>
            </section>

            <aside>
              <SectionHeading>Assignments</SectionHeading>
              <ul className="space-y-3">
                {d.assignments.slice(0, 6).map((a) => (
                  <li key={a.id} className="surface-card p-4 text-sm">
                    <p className="font-semibold text-primary">{a.title}</p>
                    <p className="text-xs text-muted-foreground">{a.courses?.title} · {a.status}{a.due_at ? ` · due ${new Date(a.due_at).toLocaleDateString()}` : ""}</p>
                  </li>
                ))}
                {d.assignments.length === 0 && <li><EmptyState icon={<ClipboardList className="h-5 w-5" />} title="No assignments yet" hint="Create your first assignment from the grading desk." /></li>}
              </ul>
            </aside>
          </div>
        </>
      )}
    </div>
  );
}
