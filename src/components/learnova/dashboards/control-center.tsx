import { useQuery } from "@tanstack/react-query";
import {
  Activity,
  BarChart3,
  BookOpen,
  Building2,
  CalendarDays,
  ClipboardCheck,
  GraduationCap,
  LayoutDashboard,
  LineChart,
  ListChecks,
  Megaphone,
  ShieldCheck,
  Sparkles,
  UserRound,
  Users,
  Gauge,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { canManageCurriculum, greetingFor, initialsOf, type AppRole } from "@/lib/auth";
import {
  DashboardSkeleton,
  EmptyState,
  ErrorNote,
  HeroAction,
  HeroStats,
  ListRow,
  Panel,
  Pill,
  ProgressBar,
  StatTile,
  ToolTile,
  WelcomeHero,
  relativeTime,
  toneForSubject,
  tones,
  type Tone,
} from "@/components/learnova/dash-ui";
import { cn } from "@/lib/utils";

const roleTone: Record<AppRole, Tone> = {
  student: "cobalt",
  teacher: "mint",
  academic_staff: "lilac",
  student_support: "sun",
  management: "coral",
  administrator: "coral",
};
const roleName: Record<AppRole, string> = {
  student: "Students",
  teacher: "Teachers",
  academic_staff: "Academic staff",
  student_support: "Student support",
  management: "Management",
  administrator: "Administrators",
};

function useControlCenter() {
  return useQuery({
    queryKey: ["dashboard", "control"],
    queryFn: async () => {
      const [
        profiles,
        roles,
        courses,
        enrollments,
        submissions,
        attempts,
        completions,
        certs,
        assignments,
        quizzes,
      ] = await Promise.all([
        supabase
          .from("profiles")
          .select("id, given_name, family_name, display_name, created_at")
          .order("created_at", { ascending: false }),
        supabase.from("user_roles").select("user_id, role"),
        supabase
          .from("courses")
          .select("id, title, code, status, subjects(color, icon, display_name)")
          .order("title"),
        supabase
          .from("course_enrollments")
          .select("course_id, student_user_id, enrolled_at, status"),
        supabase
          .from("assignment_submissions")
          .select("id, student_user_id, grade, submitted_at, assignments(title)")
          .order("submitted_at", { ascending: false }),
        supabase
          .from("quiz_attempts")
          .select("student_user_id, score, max_score, submitted_at, quizzes(title)")
          .order("submitted_at", { ascending: false }),
        supabase
          .from("lesson_completions")
          .select("student_user_id, completed_at")
          .order("completed_at", { ascending: false })
          .limit(500),
        supabase.from("certificates").select("id", { count: "exact", head: true }),
        supabase
          .from("assignments")
          .select("id, title, status, due_at, created_at, courses(title)")
          .order("created_at", { ascending: false }),
        supabase
          .from("quizzes")
          .select("id, title, status, created_at, courses(title)")
          .order("created_at", { ascending: false }),
      ]);
      const failed = [
        profiles,
        roles,
        courses,
        enrollments,
        submissions,
        attempts,
        completions,
        assignments,
        quizzes,
      ].find((r) => r.error);
      if (failed?.error) throw failed.error;

      const roleRows = roles.data ?? [];
      const rolesByUser = new Map<string, AppRole[]>();
      for (const r of roleRows)
        rolesByUser.set(r.user_id, [...(rolesByUser.get(r.user_id) ?? []), r.role as AppRole]);
      const roleCounts = new Map<AppRole, number>();
      for (const r of roleRows)
        roleCounts.set(r.role as AppRole, (roleCounts.get(r.role as AppRole) ?? 0) + 1);
      const names = new Map(
        (profiles.data ?? []).map((p) => [
          p.id,
          [p.given_name, p.family_name].filter(Boolean).join(" ") || p.display_name || "Member",
        ]),
      );

      const now = Date.now();
      const week = now - 7 * 86_400_000;
      const recent = (iso: string | null) => !!iso && new Date(iso).getTime() > week;
      const subs = submissions.data ?? [];
      const atts = attempts.data ?? [];
      const comps = completions.data ?? [];

      const activeLearners = new Set([
        ...comps.filter((c) => recent(c.completed_at)).map((c) => c.student_user_id),
        ...subs.filter((s) => recent(s.submitted_at)).map((s) => s.student_user_id),
        ...atts.filter((a) => recent(a.submitted_at)).map((a) => a.student_user_id),
      ]).size;

      const scored = atts.filter((a) => (a.max_score ?? 0) > 0);
      const quizAvg = scored.length
        ? (scored.reduce((s, a) => s + (a.score ?? 0) / (a.max_score ?? 1), 0) / scored.length) *
          100
        : null;
      const pending = subs.filter((s) => s.grade == null).length;
      const enrolRows = enrollments.data ?? [];
      const completedEnrol = enrolRows.filter((e) => e.status === "completed").length;

      const enrolByCourse = new Map<string, number>();
      for (const e of enrolRows)
        enrolByCourse.set(e.course_id, (enrolByCourse.get(e.course_id) ?? 0) + 1);
      const courseRows = (courses.data ?? []).map((c, i) => ({
        ...c,
        tone: toneForSubject(c.subjects?.color, i),
        enrolled: enrolByCourse.get(c.id) ?? 0,
      }));
      const maxEnrol = Math.max(1, ...courseRows.map((c) => c.enrolled));

      type Feed = { key: string; title: string; meta: string; at: string; tone: Tone };
      const feed: Feed[] = [
        ...subs.slice(0, 6).map((s) => ({
          key: `s-${s.id}`,
          title: names.get(s.student_user_id) ?? "Student",
          meta: `Submitted · ${s.assignments?.title ?? "Homework"}`,
          at: s.submitted_at ?? "",
          tone: "coral" as Tone,
        })),
        ...atts.slice(0, 6).map((a, i) => ({
          key: `q-${i}-${a.submitted_at}`,
          title: names.get(a.student_user_id) ?? "Student",
          meta: `Quiz · ${a.quizzes?.title ?? ""} · ${a.score ?? 0}/${a.max_score ?? 0}`,
          at: a.submitted_at ?? "",
          tone: "lilac" as Tone,
        })),
        ...enrolRows
          .filter((e) => e.enrolled_at)
          .sort((a, b) => (b.enrolled_at ?? "").localeCompare(a.enrolled_at ?? ""))
          .slice(0, 6)
          .map((e) => ({
            key: `e-${e.student_user_id}-${e.course_id}`,
            title: names.get(e.student_user_id) ?? "Student",
            meta: `Enrolled · ${courseRows.find((c) => c.id === e.course_id)?.title ?? "Course"}`,
            at: e.enrolled_at ?? "",
            tone: "cobalt" as Tone,
          })),
      ]
        .filter((f) => f.at)
        .sort((a, b) => b.at.localeCompare(a.at))
        .slice(0, 8);

      const announcements = [
        ...(assignments.data ?? [])
          .filter((a) => a.status === "published")
          .map((a) => ({
            key: `a-${a.id}`,
            title: a.title,
            kind: "Homework",
            course: a.courses?.title ?? "",
            at: a.created_at,
          })),
        ...(quizzes.data ?? [])
          .filter((q) => q.status === "published")
          .map((q) => ({
            key: `z-${q.id}`,
            title: q.title,
            kind: "Quiz",
            course: q.courses?.title ?? "",
            at: q.created_at,
          })),
      ]
        .sort((a, b) => b.at.localeCompare(a.at))
        .slice(0, 5);

      return {
        members: (profiles.data ?? []).length,
        recentMembers: (profiles.data ?? []).slice(0, 5).map((p) => ({
          ...p,
          name: names.get(p.id) ?? "Member",
          roles: rolesByUser.get(p.id) ?? [],
        })),
        roleCounts: [...roleCounts.entries()].sort((a, b) => b[1] - a[1]),
        canSeeRoles: roleRows.length > 1,
        courses: courseRows,
        maxEnrol,
        published: courseRows.filter((c) => c.status === "published").length,
        drafts: courseRows.filter((c) => c.status !== "published").length,
        enrolments: enrolRows.length,
        completionRate: enrolRows.length ? (completedEnrol / enrolRows.length) * 100 : 0,
        activeLearners,
        quizAvg,
        pending,
        lessonsThisWeek: comps.filter((c) => recent(c.completed_at)).length,
        submissionsThisWeek: subs.filter((s) => recent(s.submitted_at)).length,
        certificates: certs.count ?? 0,
        draftAssignments: (assignments.data ?? []).filter((a) => a.status !== "published").length,
        draftQuizzes: (quizzes.data ?? []).filter((q) => q.status !== "published").length,
        feed,
        announcements,
      };
    },
  });
}

export function ControlCenter({
  firstName,
  roleLabel,
  roles,
}: {
  firstName: string;
  roleLabel: string;
  roles: AppRole[];
}) {
  const q = useControlCenter();
  const curriculum = canManageCurriculum(roles);
  if (q.isLoading) return <DashboardSkeleton />;
  if (q.error || !q.data)
    return (
      <ErrorNote message="We couldn't load the control center. Please refresh to try again." />
    );
  const d = q.data;

  return (
    <div className="flex flex-col gap-6 lg:gap-8">
      <WelcomeHero
        greeting={greetingFor()}
        name={firstName}
        role={`${roleLabel} · Control center`}
        subtitle={`${d.activeLearners} learner${d.activeLearners === 1 ? " was" : "s were"} active this week across ${d.published} published course${d.published === 1 ? "" : "s"}.`}
        aside={
          <HeroStats
            stats={[
              { label: "Members", value: d.members },
              { label: "Courses", value: d.courses.length },
              { label: "Enrolled", value: d.enrolments },
            ]}
          />
        }
      >
        <HeroAction to="/manage/performance" icon={LineChart} primary>
          Performance
        </HeroAction>
        <HeroAction to="/manage" icon={ClipboardCheck}>
          Staff desk
        </HeroAction>
        <HeroAction to="/catalog" icon={BookOpen}>
          Catalog
        </HeroAction>
      </WelcomeHero>

      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <StatTile
          index={1}
          label="Active learners"
          value={d.activeLearners}
          hint="Last 7 days"
          icon={Activity}
          tone="mint"
        />
        <StatTile
          index={2}
          label="Quiz average"
          value={d.quizAvg == null ? "—" : `${Math.round(d.quizAvg)}%`}
          hint="Platform-wide"
          icon={Sparkles}
          tone="lilac"
        />
        <StatTile
          index={3}
          label="Awaiting grading"
          value={d.pending}
          hint="Homework submissions"
          icon={ClipboardCheck}
          tone="coral"
        />
        <StatTile
          index={4}
          label="Certificates"
          value={d.certificates}
          hint="Issued to date"
          icon={GraduationCap}
          tone="sun"
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="flex flex-col gap-6 lg:col-span-2">
          <Panel
            title="Performance analytics"
            icon={BarChart3}
            tone="cobalt"
            index={2}
            action={{ to: "/manage/performance", label: "Details" }}
          >
            <div className="grid gap-4 sm:grid-cols-3">
              {[
                { label: "Course completion", value: d.completionRate, tone: "mint" as Tone },
                { label: "Quiz average", value: d.quizAvg ?? 0, tone: "lilac" as Tone },
                {
                  label: "Courses published",
                  value: d.courses.length ? (d.published / d.courses.length) * 100 : 0,
                  tone: "cobalt" as Tone,
                },
              ].map((m) => (
                <div key={m.label} className="flex flex-col gap-2 rounded-2xl bg-muted p-4">
                  <span className="text-xs font-semibold text-muted-foreground">{m.label}</span>
                  <span className="font-display text-2xl font-semibold text-foreground">
                    {Math.round(m.value)}%
                  </span>
                  <ProgressBar value={m.value} tone={m.tone} label={m.label} />
                </div>
              ))}
            </div>
            <div className="flex flex-col gap-3">
              <h3 className="text-sm font-semibold text-muted-foreground">Enrolments by course</h3>
              {d.courses.length === 0 ? (
                <p className="text-sm text-muted-foreground">No courses yet.</p>
              ) : (
                <ul className="flex flex-col gap-2.5">
                  {[...d.courses]
                    .sort((a, b) => b.enrolled - a.enrolled)
                    .slice(0, 6)
                    .map((c) => (
                      <li
                        key={c.id}
                        className="grid grid-cols-[minmax(0,9rem)_1fr_2.5rem] items-center gap-3 text-sm sm:grid-cols-[minmax(0,14rem)_1fr_3rem]"
                      >
                        <span className="truncate font-medium text-foreground">{c.title}</span>
                        <span className="h-2.5 overflow-hidden rounded-full bg-muted">
                          <span
                            className={cn(
                              "block h-full origin-left animate-fill rounded-full",
                              tones[c.tone].bar,
                            )}
                            style={{ width: `${(c.enrolled / d.maxEnrol) * 100}%` }}
                          />
                        </span>
                        <span className="text-right font-semibold text-foreground tabular-nums">
                          {c.enrolled}
                        </span>
                      </li>
                    ))}
                </ul>
              )}
            </div>
          </Panel>

          <div className="grid gap-6 md:grid-cols-2">
            <Panel title="Student & teacher activity" icon={Activity} tone="mint" index={3}>
              {d.feed.length === 0 ? (
                <EmptyState
                  icon={Activity}
                  title="No activity yet"
                  body="Submissions, quiz attempts and enrolments will stream in here."
                />
              ) : (
                <ol className="-mx-2 flex flex-col">
                  {d.feed.map((f) => (
                    <ListRow
                      key={f.key}
                      title={f.title}
                      meta={f.meta}
                      tone={f.tone}
                      right={
                        <span className="text-xs text-muted-foreground">{relativeTime(f.at)}</span>
                      }
                    />
                  ))}
                </ol>
              )}
            </Panel>

            <Panel
              title="User management"
              icon={Users}
              tone="lilac"
              index={4}
              description={`${d.members} members`}
            >
              {d.canSeeRoles && d.roleCounts.length > 0 && (
                <ul className="flex flex-wrap gap-2">
                  {d.roleCounts.map(([role, count]) => (
                    <li key={role}>
                      <Pill tone={roleTone[role]}>
                        {roleName[role]} · {count}
                      </Pill>
                    </li>
                  ))}
                </ul>
              )}
              <h3 className="text-sm font-semibold text-muted-foreground">Newest members</h3>
              <ul className="flex flex-col gap-1">
                {d.recentMembers.map((m) => (
                  <li key={m.id} className="flex items-center gap-3 rounded-xl px-1 py-1.5">
                    <span
                      aria-hidden="true"
                      className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-secondary text-xs font-semibold text-secondary-foreground"
                    >
                      {initialsOf(m.name)}
                    </span>
                    <span className="flex min-w-0 flex-1 flex-col">
                      <span className="truncate text-sm font-semibold text-foreground">
                        {m.name}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        Joined {relativeTime(m.created_at)}
                      </span>
                    </span>
                    {m.roles[0] && (
                      <Pill tone={roleTone[m.roles[0]]}>
                        {roleName[m.roles[0]].replace(/s$/, "")}
                      </Pill>
                    )}
                  </li>
                ))}
                {d.recentMembers.length === 0 && (
                  <li className="flex items-center gap-2 text-sm text-muted-foreground">
                    <UserRound className="h-4 w-4" aria-hidden="true" /> No members yet.
                  </li>
                )}
              </ul>
            </Panel>
          </div>

          <Panel
            title="Course & academic management"
            icon={BookOpen}
            tone="cobalt"
            index={5}
            action={{ to: "/catalog", label: "Catalog" }}
          >
            <ul className="grid gap-3 sm:grid-cols-2">
              {d.courses.map((c) => (
                <li
                  key={c.id}
                  className="flex items-center gap-3 rounded-2xl border border-border p-3"
                >
                  <span
                    aria-hidden="true"
                    className={cn(
                      "grid h-10 w-10 shrink-0 place-items-center rounded-xl text-lg",
                      tones[c.tone].chip,
                    )}
                  >
                    {c.subjects?.icon || <BookOpen className="h-5 w-5" />}
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="truncate text-sm font-semibold text-foreground">
                      {c.title}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      {c.code} · {c.enrolled} enrolled
                    </span>
                  </span>
                  <Pill tone={c.status === "published" ? "mint" : "sun"}>{c.status}</Pill>
                </li>
              ))}
            </ul>
          </Panel>
        </div>

        <div className="flex flex-col gap-6">
          <Panel title="Operations" icon={Gauge} tone="sun" index={2}>
            <dl className="grid grid-cols-2 gap-2">
              {[
                { label: "Lessons this week", value: d.lessonsThisWeek },
                { label: "Submissions this week", value: d.submissionsThisWeek },
                { label: "Draft courses", value: d.drafts },
                { label: "Draft homework", value: d.draftAssignments },
                { label: "Draft quizzes", value: d.draftQuizzes },
                { label: "To grade", value: d.pending },
              ].map((m) => (
                <div key={m.label} className="rounded-xl bg-muted p-3">
                  <dt className="text-xs leading-snug text-muted-foreground">{m.label}</dt>
                  <dd className="font-display text-xl font-semibold text-foreground tabular-nums">
                    {m.value}
                  </dd>
                </div>
              ))}
            </dl>
          </Panel>

          <Panel
            title="Announcements"
            icon={Megaphone}
            tone="coral"
            index={3}
            description="Recently published"
          >
            {d.announcements.length === 0 ? (
              <EmptyState
                icon={Megaphone}
                title="Nothing published yet"
                body="Published homework and quizzes appear here."
              />
            ) : (
              <ul className="-mx-2 flex flex-col">
                {d.announcements.map((a) => (
                  <ListRow
                    key={a.key}
                    title={a.title}
                    meta={`${a.kind} · ${a.course}`}
                    tone={a.kind === "Quiz" ? "lilac" : "coral"}
                    right={
                      <span className="text-xs text-muted-foreground">{relativeTime(a.at)}</span>
                    }
                  />
                ))}
              </ul>
            )}
          </Panel>

          <Panel title="Administrative shortcuts" icon={ShieldCheck} tone="lilac" index={4}>
            <div className="grid grid-cols-2 gap-2">
              <ToolTile to="/manage" icon={LayoutDashboard} label="Staff desk" tone="cobalt" />
              <ToolTile to="/manage/performance" icon={LineChart} label="Performance" tone="mint" />
              {curriculum && (
                <ToolTile to="/manage/lessons" icon={BookOpen} label="Lessons" tone="coral" />
              )}
              {curriculum && (
                <ToolTile to="/manage/quizzes" icon={ListChecks} label="Quizzes" tone="lilac" />
              )}
              {curriculum && (
                <ToolTile
                  to="/manage/timetables"
                  icon={CalendarDays}
                  label="Timetables"
                  tone="sun"
                />
              )}
              <ToolTile to="/verify" icon={Building2} label="Verify certificate" tone="sun" />
            </div>
          </Panel>
        </div>
      </div>
    </div>
  );
}
