import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { BookOpen, ClipboardCheck, GraduationCap, Megaphone, Shield, Users } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { StaffGate } from "@/components/learnova/staff-gate";
import { greetingFor } from "@/lib/greeting";
import { CardSkeleton, EmptyState, SectionHeading, StatCard } from "@/components/learnova/design";

export const Route = createFileRoute("/_authenticated/dashboard/control")({
  head: () => ({
    meta: [
      { title: "Control center — Learnova" },
      { name: "description", content: "Platform overview for administrators and management." },
      { property: "og:title", content: "Control center — Learnova" },
      { property: "og:description", content: "Platform overview for administrators and management." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: () => {
    const Ctx = Route.useRouteContext();
    return <StaffGate userId={Ctx.userId} need="staff"><ControlCenter userId={Ctx.userId} /></StaffGate>;
  },
});

function ControlCenter({ userId }: { userId: string }) {
  const q = useQuery({
    queryKey: ["control-center", userId],
    queryFn: async () => {
      const [profiles, roles, courses, subs, certs, enrollments, lessons] = await Promise.all([
        supabase.from("profiles").select("id, given_name, family_name"),
        supabase.from("user_roles").select("role"),
        supabase.from("courses").select("id, title, code, status"),
        supabase.from("assignment_submissions").select("id, status, submitted_at").order("submitted_at", { ascending: false }),
        supabase.from("certificates").select("id, issued_at"),
        supabase.from("course_enrollments").select("id, status"),
        supabase.from("lesson_completions").select("id").limit(5000),
      ]);
      return {
        profiles: profiles.data ?? [],
        roles: roles.data ?? [],
        courses: courses.data ?? [],
        subs: subs.data ?? [],
        certs: certs.data ?? [],
        enrollments: enrollments.data ?? [],
        completions: lessons.data ?? [],
      };
    },
  });
  const d = q.data;
  const count = (roles: string[]) => d?.roles.filter((r) => roles.includes(r.role)).length ?? 0;
  const teachers = count(["teacher", "academic_staff"]);
  const students = count(["student"]);

  return (
    <div className="wrap py-10 md:py-14">
      <header className="animate-fade-up">
        <p className="eyebrow">Control center</p>
        <h1 className="mt-4 text-4xl leading-tight md:text-6xl">{greetingFor()} — platform at a glance.</h1>
        <p className="mt-2 text-sm text-muted-foreground">A unified view for administrators and management. Actions respect each role's permissions.</p>
      </header>

      {q.isLoading && <div className="mt-10 grid gap-4 md:grid-cols-4"><CardSkeleton /><CardSkeleton /><CardSkeleton /><CardSkeleton /></div>}

      {d && (
        <>
          <div className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-4 md:gap-4">
            <StatCard label="Students" value={students} tone="accent" hint={`${d.profiles.length} profiles total`} />
            <StatCard label="Staff" value={teachers} tone="info" />
            <StatCard label="Courses" value={d.courses.length} tone="success" />
            <StatCard label="Certificates issued" value={d.certs.length} tone="warning" />
          </div>

          <div className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-4 md:gap-4">
            <StatCard label="Enrollments" value={d.enrollments.length} tone="accent" />
            <StatCard label="Submissions" value={d.subs.length} tone="info" />
            <StatCard label="Lessons completed" value={d.completions.length} tone="success" />
            <StatCard label="Submissions graded" value={d.subs.filter((s) => s.status === "graded").length} tone="warning" />
          </div>

          <div className="mt-12 grid gap-10 lg:grid-cols-[1fr_360px]">
            <section>
              <SectionHeading>Management shortcuts</SectionHeading>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                <Link to="/manage" className="surface-card flex flex-col items-start gap-2 p-4 hover:border-primary"><ClipboardCheck className="h-5 w-5 text-accent" /><span className="text-sm font-semibold text-primary">Grading desk</span></Link>
                <Link to="/manage/lessons" className="surface-card flex flex-col items-start gap-2 p-4 hover:border-primary"><BookOpen className="h-5 w-5 text-info" /><span className="text-sm font-semibold text-primary">Curriculum</span></Link>
                <Link to="/manage/quizzes" className="surface-card flex flex-col items-start gap-2 p-4 hover:border-primary"><GraduationCap className="h-5 w-5 text-success" /><span className="text-sm font-semibold text-primary">Quizzes</span></Link>
              </div>
            </section>
            <aside>
              <SectionHeading>Recent activity</SectionHeading>
              <ul className="space-y-3">
                {d.subs.slice(0, 6).map((s) => (
                  <li key={s.id} className="surface-card flex items-center justify-between gap-3 p-4 text-sm">
                    <span className="min-w-0 truncate"><Users className="mr-2 inline h-4 w-4 text-muted-foreground" />Submission {s.status}</span>
                    <span className="shrink-0 text-xs text-muted-foreground">{s.submitted_at ? new Date(s.submitted_at).toLocaleDateString() : ""}</span>
                  </li>
                ))}
                {d.subs.length === 0 && <li><EmptyState icon={<Megaphone className="h-5 w-5" />} title="Quiet so far" hint="Student submissions and activity will appear here." /></li>}
              </ul>
              <p className="mt-6 flex items-start gap-2 text-xs text-muted-foreground"><Shield className="mt-0.5 h-4 w-4 shrink-0 text-accent" />User management and role changes stay in the existing staff areas, gated by the current permission system.</p>
            </aside>
          </div>
        </>
      )}
    </div>
  );
}
