import { useQuery } from "@tanstack/react-query";
import {
  Bell,
  BookOpen,
  CalendarDays,
  CheckCheck,
  ClipboardCheck,
  ClipboardList,
  FilePlus2,
  GraduationCap,
  Inbox,
  LineChart,
  ListChecks,
  Users,
  Wrench,
  Activity,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { canManageCurriculum, greetingFor, type AppRole } from "@/lib/auth";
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
  shortDate,
  toneForSubject,
  tones,
  type Tone,
} from "@/components/learnova/dash-ui";
import { cn } from "@/lib/utils";

function useTeacherDashboard(userId: string) {
  return useQuery({
    queryKey: ["dashboard", "teacher", userId],
    queryFn: async () => {
      const [courses, enrollments, assignments, submissions, profiles, completions] =
        await Promise.all([
          supabase
            .from("courses")
            .select("id, slug, title, code, status, subjects(color, icon, display_name)")
            .order("title"),
          supabase.from("course_enrollments").select("course_id, student_user_id, enrolled_at"),
          supabase
            .from("assignments")
            .select("id, title, status, due_at, course_id, created_by, created_at, courses(title)")
            .order("created_at", { ascending: false }),
          supabase
            .from("assignment_submissions")
            .select(
              "id, assignment_id, student_user_id, status, grade, submitted_at, graded_at, assignments(title, course_id)",
            )
            .order("submitted_at", { ascending: false }),
          supabase.from("profiles").select("id, given_name, family_name, display_name"),
          supabase
            .from("lesson_completions")
            .select("student_user_id, completed_at")
            .order("completed_at", { ascending: false })
            .limit(200),
        ]);
      const failed = [courses, enrollments, assignments, submissions, profiles, completions].find(
        (r) => r.error,
      );
      if (failed?.error) throw failed.error;

      const names = new Map(
        (profiles.data ?? []).map((p) => [
          p.id,
          [p.given_name, p.family_name].filter(Boolean).join(" ") || p.display_name || "Student",
        ]),
      );
      const enrolByCourse = new Map<string, number>();
      for (const e of enrollments.data ?? [])
        enrolByCourse.set(e.course_id, (enrolByCourse.get(e.course_id) ?? 0) + 1);
      const subs = submissions.data ?? [];
      const pending = subs.filter((s) => s.grade == null);
      const graded = subs.length - pending.length;

      const subsByAssignment = new Map<string, { total: number; graded: number }>();
      for (const s of subs) {
        const entry = subsByAssignment.get(s.assignment_id) ?? { total: 0, graded: 0 };
        entry.total += 1;
        if (s.grade != null) entry.graded += 1;
        subsByAssignment.set(s.assignment_id, entry);
      }

      const allAssignments = assignments.data ?? [];
      const mine = allAssignments.filter((a) => a.created_by === userId);
      const managed = (mine.length ? mine : allAssignments).slice(0, 5).map((a) => ({
        ...a,
        counts: subsByAssignment.get(a.id) ?? { total: 0, graded: 0 },
        enrolled: enrolByCourse.get(a.course_id) ?? 0,
      }));

      const now = Date.now();
      const dueSoon = allAssignments.filter(
        (a) =>
          a.status === "published" &&
          a.due_at &&
          new Date(a.due_at).getTime() > now &&
          new Date(a.due_at).getTime() < now + 3 * 86_400_000,
      );

      const activeStudents = new Set([
        ...(completions.data ?? [])
          .filter(
            (c) => c.completed_at && new Date(c.completed_at).getTime() > now - 7 * 86_400_000,
          )
          .map((c) => c.student_user_id),
        ...subs
          .filter(
            (s) => s.submitted_at && new Date(s.submitted_at).getTime() > now - 7 * 86_400_000,
          )
          .map((s) => s.student_user_id),
      ]).size;

      type Activity = { key: string; title: string; meta: string; at: string; tone: Tone };
      const activity: Activity[] = [
        ...subs.slice(0, 8).map((s) => ({
          key: `s-${s.id}`,
          title: names.get(s.student_user_id) ?? "Student",
          meta: `${s.grade != null ? "Graded" : "Submitted"} · ${s.assignments?.title ?? "Homework"}`,
          at: s.submitted_at ?? "",
          tone: (s.grade != null ? "mint" : "coral") as Tone,
        })),
        ...(enrollments.data ?? [])
          .filter((e) => e.enrolled_at)
          .sort((a, b) => (b.enrolled_at ?? "").localeCompare(a.enrolled_at ?? ""))
          .slice(0, 4)
          .map((e) => ({
            key: `e-${e.student_user_id}-${e.course_id}`,
            title: names.get(e.student_user_id) ?? "Student",
            meta: `Enrolled · ${(courses.data ?? []).find((c) => c.id === e.course_id)?.title ?? "Course"}`,
            at: e.enrolled_at ?? "",
            tone: "cobalt" as Tone,
          })),
      ]
        .filter((a) => a.at)
        .sort((a, b) => b.at.localeCompare(a.at))
        .slice(0, 7);

      return {
        courses: (courses.data ?? []).map((c, i) => ({
          ...c,
          tone: toneForSubject(c.subjects?.color, i),
          students: enrolByCourse.get(c.id) ?? 0,
        })),
        students: new Set((enrollments.data ?? []).map((e) => e.student_user_id)).size,
        pending: pending
          .slice(0, 5)
          .map((s) => ({ ...s, name: names.get(s.student_user_id) ?? "Student" })),
        pendingCount: pending.length,
        graded,
        totalSubs: subs.length,
        managed,
        mineCount: mine.length,
        dueSoon,
        activeStudents,
        activity,
      };
    },
  });
}

export function TeacherDashboard({
  userId,
  firstName,
  roleLabel,
  roles,
}: {
  userId: string;
  firstName: string;
  roleLabel: string;
  roles: AppRole[];
}) {
  const q = useTeacherDashboard(userId);
  const curriculum = canManageCurriculum(roles);
  if (q.isLoading) return <DashboardSkeleton />;
  if (q.error || !q.data)
    return (
      <ErrorNote message="We couldn't load your teaching workspace. Please refresh to try again." />
    );
  const d = q.data;
  const gradingPct = d.totalSubs ? (d.graded / d.totalSubs) * 100 : 100;

  return (
    <div className="flex flex-col gap-6 lg:gap-8">
      <WelcomeHero
        greeting={greetingFor()}
        name={firstName}
        role={`${roleLabel} · Teaching workspace`}
        subtitle={
          d.pendingCount
            ? `You have ${d.pendingCount} submission${d.pendingCount === 1 ? "" : "s"} waiting for review across your classes.`
            : "Every submission is graded. Your classes are in great shape."
        }
        aside={
          <HeroStats
            stats={[
              { label: "Courses", value: d.courses.length },
              { label: "Students", value: d.students },
              { label: "To grade", value: d.pendingCount },
            ]}
          />
        }
      >
        <HeroAction to="/manage" icon={ClipboardCheck} primary>
          Review submissions
        </HeroAction>
        <HeroAction to="/manage/performance" icon={LineChart}>
          Class performance
        </HeroAction>
        <HeroAction to="/timetables" icon={CalendarDays}>
          Timetable
        </HeroAction>
      </WelcomeHero>

      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <StatTile
          index={1}
          label="Awaiting review"
          value={d.pendingCount}
          hint="Ungraded submissions"
          icon={Inbox}
          tone="coral"
        />
        <StatTile
          index={2}
          label="Graded"
          value={d.graded}
          hint={`of ${d.totalSubs} submissions`}
          icon={CheckCheck}
          tone="mint"
        />
        <StatTile
          index={3}
          label="Active this week"
          value={d.activeStudents}
          hint="Students learning"
          icon={Activity}
          tone="cobalt"
        />
        <StatTile
          index={4}
          label="Due in 3 days"
          value={d.dueSoon.length}
          hint="Published homework"
          icon={Bell}
          tone="sun"
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="flex flex-col gap-6 lg:col-span-2">
          <Panel
            title="Submission reviews"
            icon={ClipboardCheck}
            tone="coral"
            index={2}
            action={{ to: "/manage", label: "Open desk" }}
            description="Oldest work first is fairest — start at the top."
          >
            {d.pending.length === 0 ? (
              <EmptyState
                icon={CheckCheck}
                title="Inbox zero"
                body="All homework submissions have been graded."
              />
            ) : (
              <ul className="-mx-2 flex flex-col">
                {d.pending.map((s) => (
                  <ListRow
                    key={s.id}
                    to="/manage"
                    title={s.name}
                    meta={s.assignments?.title}
                    tone="coral"
                    right={
                      <span className="text-xs text-muted-foreground">
                        {relativeTime(s.submitted_at)}
                      </span>
                    }
                  />
                ))}
              </ul>
            )}
          </Panel>

          <Panel
            title={d.mineCount ? "My assignments" : "Assignments"}
            icon={ClipboardList}
            tone="lilac"
            index={3}
            action={curriculum ? { to: "/manage/lessons", label: "Manage" } : undefined}
          >
            {d.managed.length === 0 ? (
              <EmptyState
                icon={FilePlus2}
                title="No assignments yet"
                body="Assignments created for your courses will be tracked here."
              />
            ) : (
              <ul className="flex flex-col gap-3">
                {d.managed.map((a) => {
                  const expected = Math.max(a.enrolled, a.counts.total);
                  const pct = expected ? (a.counts.total / expected) * 100 : 0;
                  return (
                    <li
                      key={a.id}
                      className="flex flex-col gap-2 rounded-2xl border border-border p-4"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="min-w-0 truncate font-semibold text-foreground">
                          {a.title}
                        </span>
                        <Pill tone={a.status === "published" ? "mint" : "sun"}>{a.status}</Pill>
                      </div>
                      <span className="text-xs text-muted-foreground">
                        {a.courses?.title}
                        {a.due_at ? ` · Due ${shortDate(a.due_at)}` : ""}
                      </span>
                      <div className="flex items-center gap-3">
                        <ProgressBar value={pct} tone="lilac" label={`${a.title} submissions`} />
                        <span className="shrink-0 text-xs font-semibold text-muted-foreground">
                          {a.counts.total}/{expected} in · {a.counts.graded} graded
                        </span>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </Panel>

          <Panel
            title="Courses & classes"
            icon={GraduationCap}
            tone="cobalt"
            index={4}
            action={{ to: "/catalog", label: "Catalog" }}
          >
            {d.courses.length === 0 ? (
              <EmptyState
                icon={BookOpen}
                title="No courses yet"
                body="Courses will appear here as soon as they are created."
              />
            ) : (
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
                      <span className="flex items-center gap-1 text-xs text-muted-foreground">
                        <Users className="h-3.5 w-3.5" aria-hidden="true" />
                        {c.students} enrolled
                      </span>
                    </span>
                    {c.status !== "published" && <Pill tone="sun">{c.status}</Pill>}
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </div>

        <div className="flex flex-col gap-6">
          <Panel title="Teaching progress" icon={ListChecks} tone="mint" index={2}>
            <div className="flex flex-col gap-2">
              <div className="flex items-baseline justify-between">
                <span className="text-sm text-muted-foreground">Grading complete</span>
                <span className="font-display text-2xl font-semibold text-foreground">
                  {Math.round(gradingPct)}%
                </span>
              </div>
              <ProgressBar value={gradingPct} tone="mint" label="Grading completion" />
            </div>
            <dl className="grid grid-cols-2 gap-2 text-sm">
              <div className="rounded-xl bg-muted p-3">
                <dt className="text-xs text-muted-foreground">Assignments</dt>
                <dd className="font-display text-xl font-semibold text-foreground">
                  {d.mineCount || d.managed.length}
                </dd>
              </div>
              <div className="rounded-xl bg-muted p-3">
                <dt className="text-xs text-muted-foreground">Students</dt>
                <dd className="font-display text-xl font-semibold text-foreground">{d.students}</dd>
              </div>
            </dl>
          </Panel>

          <Panel title="Notifications" icon={Bell} tone="sun" index={3}>
            <ul className="-mx-2 flex flex-col">
              {d.pendingCount > 0 && (
                <ListRow
                  to="/manage"
                  title={`${d.pendingCount} submissions to grade`}
                  meta="Homework desk"
                  tone="coral"
                />
              )}
              {d.dueSoon.map((a) => (
                <ListRow
                  key={a.id}
                  title={a.title}
                  meta={`Due ${relativeTime(a.due_at)} · ${a.courses?.title ?? ""}`}
                  tone="sun"
                />
              ))}
              {d.pendingCount === 0 && d.dueSoon.length === 0 && (
                <li className="px-2 text-sm text-muted-foreground">{"You're all caught up."}</li>
              )}
            </ul>
          </Panel>

          <Panel title="Student activity" icon={Activity} tone="cobalt" index={4}>
            {d.activity.length === 0 ? (
              <EmptyState
                icon={Activity}
                title="No activity yet"
                body="Enrolments and submissions will show up here."
              />
            ) : (
              <ol className="-mx-2 flex flex-col">
                {d.activity.map((a) => (
                  <ListRow
                    key={a.key}
                    title={a.title}
                    meta={a.meta}
                    tone={a.tone}
                    right={
                      <span className="text-xs text-muted-foreground">{relativeTime(a.at)}</span>
                    }
                  />
                ))}
              </ol>
            )}
          </Panel>

          <Panel title="Teaching tools" icon={Wrench} tone="lilac" index={5}>
            <div className="grid grid-cols-2 gap-2">
              <ToolTile to="/manage" icon={ClipboardCheck} label="Grade homework" tone="coral" />
              <ToolTile
                to="/manage/performance"
                icon={LineChart}
                label="Performance"
                tone="cobalt"
              />
              {curriculum && (
                <ToolTile to="/manage/lessons" icon={BookOpen} label="Lessons" tone="mint" />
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
              {!curriculum && (
                <ToolTile to="/timetables" icon={CalendarDays} label="Timetable" tone="sun" />
              )}
            </div>
          </Panel>
        </div>
      </div>
    </div>
  );
}
