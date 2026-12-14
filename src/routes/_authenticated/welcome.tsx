import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { canManageCurriculum, isStaffRole, useRoles } from "@/lib/auth";

export const Route = createFileRoute("/_authenticated/welcome")({
  head: () => ({ meta: [{ title: "Welcome — Learnova" }, { name: "description", content: "Choose where to go in Learnova." }] }),
  component: Welcome,
});

function Welcome() {
  const { userId } = Route.useRouteContext();
  const roles = useRoles(userId).data ?? [];
  const me = useQuery({
    queryKey: ["welcome", userId],
    queryFn: async () => {
      const [{ data: u }, { data: p }] = await Promise.all([
        supabase.auth.getUser(),
        supabase.from("profiles").select("given_name").eq("id", userId).maybeSingle(),
      ]);
      return p?.given_name || (u.user?.email ?? "").split("@")[0];
    },
  }).data;
  const staff = isStaffRole(roles);
  const badge = roles.includes("administrator") ? "Administrator" : staff ? "Staff" : "Student";
  const card = "block rounded-xl border border-border bg-card p-8 hover:border-primary";
  return (
    <div className="wrap py-14">
      <span className="rounded-full bg-accent px-3 py-1 text-xs font-semibold text-primary-foreground">{badge}</span>
      <h1 className="mt-4 text-6xl">Hi{me ? `, ${me}` : ""}.</h1>
      <p className="mt-2 text-muted-foreground">Where would you like to go?</p>
      <div className="mt-10 grid gap-6 md:grid-cols-2">
        <Link to="/dashboard" className={card}><h2 className="text-3xl">My dashboard ↗</h2><p className="mt-2 text-sm text-muted-foreground">Courses, progress, quizzes and certificates.</p></Link>
        {staff && <Link to="/manage" className={card}><h2 className="text-3xl">Staff desk ↗</h2><p className="mt-2 text-sm text-muted-foreground">Review and grade homework.</p></Link>}
        {canManageCurriculum(roles) && <Link to="/manage/lessons" className={card}><h2 className="text-3xl">Lessons & uploads ↗</h2><p className="mt-2 text-sm text-muted-foreground">Edit lessons, add PDFs and videos.</p></Link>}
        {canManageCurriculum(roles) && <Link to="/manage/quizzes" className={card}><h2 className="text-3xl">Quizzes ↗</h2><p className="mt-2 text-sm text-muted-foreground">Create and import quizzes.</p></Link>}
        <Link to="/timetables" className={card}><h2 className="text-3xl">My timetable ↗</h2><p className="mt-2 text-sm text-muted-foreground">Weekly sessions and official timetables.</p></Link>
        <Link to="/progress" className={card}><h2 className="text-3xl">My performance ↗</h2><p className="mt-2 text-sm text-muted-foreground">Progress, quiz scores and homework grades.</p></Link>
        {canManageCurriculum(roles) && <Link to="/manage/timetables" className={card}><h2 className="text-3xl">Timetable uploader ↗</h2><p className="mt-2 text-sm text-muted-foreground">Publish sessions and PDFs for every course.</p></Link>}
        {staff && <Link to="/manage/performance" className={card}><h2 className="text-3xl">Class performance ↗</h2><p className="mt-2 text-sm text-muted-foreground">See how every student is progressing.</p></Link>}
        {!staff && <Link to="/homework" className={card}><h2 className="text-3xl">Homework ↗</h2><p className="mt-2 text-sm text-muted-foreground">Submit and track your work.</p></Link>}
        <Link to="/catalog" className={card}><h2 className="text-3xl">Course catalog ↗</h2><p className="mt-2 text-sm text-muted-foreground">Biology, Chemistry, Mathematics and Physics.</p></Link>
      </div>
    </div>
  );
}
