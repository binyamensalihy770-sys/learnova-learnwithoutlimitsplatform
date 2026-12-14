import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import {
  Award,
  BookOpen,
  CalendarDays,
  CircleCheck,
  ClipboardList,
  Compass,
  Flame,
  Megaphone,
  PlayCircle,
  Sparkles,
  Timer,
  Trophy,
  LineChart,
  History,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { greetingFor } from "@/lib/auth";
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
  stagger,
  toneForSubject,
  tones,
  type Tone,
} from "@/components/learnova/dash-ui";
import { cn } from "@/lib/utils";

type LessonLite = {
  id: string;
  title: string;
  status: string;
  position: number;
  estimated_minutes: number | null;
};

function dayKey(iso: string) {
  const d = new Date(iso);
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
}

function streakFrom(dates: string[]) {
  const days = new Set(dates.map(dayKey));
  const cursor = new Date();
  if (!days.has(dayKey(cursor.toISOString()))) cursor.setDate(cursor.getDate() - 1);
  let streak = 0;
  while (days.has(dayKey(cursor.toISOString()))) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

function useStudentDashboard(userId: string) {
  return useQuery({
    queryKey: ["dashboard", "student", userId],
    queryFn: async () => {
      const [
        enrollments,
        completions,
        quizzes,
        attempts,
        certs,
        assignments,
        submissions,
        catalog,
      ] = await Promise.all([
        supabase
          .from("course_enrollments")
          .select(
            "course_id, status, enrolled_at, courses(id, slug, title, code, subjects(color, icon, display_name), units(position, topics(position, lessons(id, title, status, position, estimated_minutes))))",
          )
          .eq("student_user_id", userId),
        supabase
          .from("lesson_completions")
          .select("lesson_id, completed_at")
          .eq("student_user_id", userId),
        supabase
          .from("quizzes")
          .select("id, title, max_attempts, course_id, created_at, courses(title)")
          .eq("status", "published"),
        supabase
          .from("quiz_attempts")
          .select("quiz_id, score, max_score, submitted_at, quizzes(title)")
          .eq("student_user_id", userId)
          .order("submitted_at", { ascending: false }),
        supabase
          .from("certificates")
          .select("certificate_code, issued_at, courses(title)")
          .eq("student_user_id", userId),
        supabase
          .from("assignments")
          .select("id, title, due_at, course_id, created_at, courses(title)")
          .eq("status", "published")
          .order("due_at", { ascending: true, nullsFirst: false }),
        supabase
          .from("assignment_submissions")
          .select("assignment_id, status, grade, submitted_at, graded_at, assignments(title)")
          .eq("student_user_id", userId),
        supabase
          .from("courses")
          .select("id, slug, title, code, description, subjects(color, icon, display_name)")
          .eq("status", "published")
          .order("title"),
      ]);
      const failed = [
        enrollments,
        completions,
        quizzes,
        attempts,
        certs,
        assignments,
        submissions,
        catalog,
      ].find((r) => r.error);
      if (failed?.error) throw failed.error;

      const completionRows = completions.data ?? [];
      const done = new Set(completionRows.map((c) => c.lesson_id));
      const lessonTitles = new Map<string, string>();
      const lessonCourse = new Map<string, string>();

      const courses = (enrollments.data ?? []).map((e, index) => {
        const ordered: LessonLite[] = [...(e.courses?.units ?? [])]
          .sort((a, b) => a.position - b.position)
          .flatMap((u) =>
            [...u.topics]
              .sort((a, b) => a.position - b.position)
              .flatMap((t) =>
                [...t.lessons]
                  .filter((l) => l.status === "published")
                  .sort((a, b) => a.position - b.position),
              ),
          );
        ordered.forEach((l) => {
          lessonTitles.set(l.id, l.title);
          lessonCourse.set(l.id, e.course_id);
        });
        const completed = ordered.filter((l) => done.has(l.id)).length;
        const next = ordered.find((l) => !done.has(l.id)) ?? null;
        return {
          id: e.course_id,
          slug: e.courses?.slug ?? "",
          title: e.courses?.title ?? "Course",
          code: e.courses?.code ?? "",
          subject: e.courses?.subjects?.display_name ?? "",
          icon: e.courses?.subjects?.icon ?? "",
          tone: toneForSubject(e.courses?.subjects?.color, index),
          total: ordered.length,
          completed,
          pct: ordered.length ? Math.round((completed / ordered.length) * 100) : 0,
          next,
          enrolledAt: e.enrolled_at,
        };
      });

      const enrolledIds = new Set(courses.map((c) => c.id));
      const submittedIds = new Set((submissions.data ?? []).map((s) => s.assignment_id));
      const now = Date.now();
      const upcoming = (assignments.data ?? [])
        .filter((a) => enrolledIds.has(a.course_id) && !submittedIds.has(a.id))
        .filter((a) => !a.due_at || new Date(a.due_at).getTime() > now - 86_400_000)
        .slice(0, 5);

      const lastCompletion = [...completionRows].sort((a, b) =>
        (b.completed_at ?? "").localeCompare(a.completed_at ?? ""),
      )[0];
      const lastCourseId = lastCompletion ? lessonCourse.get(lastCompletion.lesson_id) : undefined;
      const resumeCourse =
        courses.find((c) => c.id === lastCourseId && c.next) ?? courses.find((c) => c.next) ?? null;

      type Activity = { key: string; title: string; meta: string; at: string; tone: Tone };
      const activity: Activity[] = [
        ...completionRows.map((c) => ({
          key: `l-${c.lesson_id}`,
          title: lessonTitles.get(c.lesson_id) ?? "Lesson completed",
          meta: "Lesson completed",
          at: c.completed_at ?? "",
          tone: "mint" as Tone,
        })),
        ...(attempts.data ?? []).map((a, i) => ({
          key: `q-${a.quiz_id}-${i}`,
          title: a.quizzes?.title ?? "Quiz",
          meta: `Quiz · ${a.score ?? 0}/${a.max_score ?? 0}`,
          at: a.submitted_at ?? "",
          tone: "lilac" as Tone,
        })),
        ...(submissions.data ?? []).map((s) => ({
          key: `s-${s.assignment_id}`,
          title: s.assignments?.title ?? "Homework",
          meta: s.grade != null ? `Homework graded · ${s.grade}` : "Homework submitted",
          at: s.graded_at ?? s.submitted_at ?? "",
          tone: "coral" as Tone,
        })),
      ]
        .filter((a) => a.at)
        .sort((a, b) => b.at.localeCompare(a.at))
        .slice(0, 6);

      const announcements = [
        ...(assignments.data ?? [])
          .filter((a) => enrolledIds.has(a.course_id))
          .map((a) => ({
            key: `a-${a.id}`,
            title: a.title,
            kind: "New homework",
            course: a.courses?.title ?? "",
            at: a.created_at,
            to: "/homework",
          })),
        ...(quizzes.data ?? [])
          .filter((q) => enrolledIds.has(q.course_id))
          .map((q) => ({
            key: `z-${q.id}`,
            title: q.title,
            kind: "New quiz",
            course: q.courses?.title ?? "",
            at: q.created_at,
            to: `/quiz/${q.id}`,
          })),
      ]
        .sort((a, b) => b.at.localeCompare(a.at))
        .slice(0, 4);

      const scored = (attempts.data ?? []).filter((a) => (a.max_score ?? 0) > 0);
      const quizAverage = scored.length
        ? Math.round(
            (scored.reduce((sum, a) => sum + (a.score ?? 0) / (a.max_score ?? 1), 0) /
              scored.length) *
              100,
          )
        : null;

      const myQuizzes = (quizzes.data ?? [])
        .filter((q) => enrolledIds.has(q.course_id))
        .map((q) => {
          const mine = (attempts.data ?? []).filter((a) => a.quiz_id === q.id);
          return { ...q, used: mine.length, last: mine[0] ?? null };
        })
        .filter((q) => q.used < q.max_attempts)
        .slice(0, 3);

      return {
        courses,
        resumeCourse,
        upcoming,
        activity,
        announcements,
        myQuizzes,
        certs: certs.data ?? [],
        quizAverage,
        lessonsDone: done.size,
        streak: streakFrom(
          [
            ...completionRows.map((c) => c.completed_at ?? ""),
            ...(attempts.data ?? []).map((a) => a.submitted_at ?? ""),
            ...(submissions.data ?? []).map((s) => s.submitted_at ?? ""),
          ].filter(Boolean),
        ),
        recommended: (catalog.data ?? []).filter((c) => !enrolledIds.has(c.id)).slice(0, 3),
      };
    },
  });
}

function dueLabel(due: string | null) {
  if (!due) return { text: "No due date", tone: "cobalt" as Tone };
  const ms = new Date(due).getTime() - Date.now();
  if (ms < 0) return { text: "Overdue", tone: "coral" as Tone };
  if (ms < 2 * 86_400_000) return { text: `Due ${relativeTime(due)}`, tone: "coral" as Tone };
  if (ms < 7 * 86_400_000) return { text: `Due ${shortDate(due)}`, tone: "sun" as Tone };
  return { text: `Due ${shortDate(due)}`, tone: "mint" as Tone };
}

export function StudentDashboard({
  userId,
  firstName,
  roleLabel,
}: {
  userId: string;
  firstName: string;
  roleLabel: string;
}) {
  const q = useStudentDashboard(userId);
  if (q.isLoading) return <DashboardSkeleton />;
  if (q.error || !q.data)
    return (
      <ErrorNote message="We couldn't load your learning space. Please refresh to try again." />
    );
  const d = q.data;
  const resume = d.resumeCourse;
  const overall = d.courses.length
    ? Math.round(d.courses.reduce((s, c) => s + c.pct, 0) / d.courses.length)
    : 0;

  const subtitle = resume?.next
    ? `Pick up where you left off: “${resume.next.title}” in ${resume.title}.`
    : d.courses.length
      ? "You're all caught up on your lessons. Explore something new or review your progress."
      : "Your learning space is ready. Enrol in your first course to get started.";

  return (
    <div className="flex flex-col gap-6 lg:gap-8">
      <WelcomeHero
        greeting={greetingFor()}
        name={firstName}
        role={roleLabel}
        subtitle={subtitle}
        aside={
          <HeroStats
            stats={[
              { label: "Courses", value: d.courses.length },
              { label: "Lessons", value: d.lessonsDone },
              { label: "Streak", value: `${d.streak}d` },
            ]}
          />
        }
      >
        {resume?.next ? (
          <HeroAction to={`/lesson/${resume.next.id}`} icon={PlayCircle} primary>
            Continue learning
          </HeroAction>
        ) : (
          <HeroAction to="/catalog" icon={Compass} primary>
            Explore courses
          </HeroAction>
        )}
        <HeroAction to="/timetables" icon={CalendarDays}>
          Timetable
        </HeroAction>
        <HeroAction to="/homework" icon={ClipboardList}>
          Homework
        </HeroAction>
      </WelcomeHero>

      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <StatTile
          index={1}
          label="Overall progress"
          value={`${overall}%`}
          hint="Across enrolled courses"
          icon={LineChart}
          tone="cobalt"
        />
        <StatTile
          index={2}
          label="Quiz average"
          value={d.quizAverage == null ? "—" : `${d.quizAverage}%`}
          hint="All attempts"
          icon={Sparkles}
          tone="lilac"
        />
        <StatTile
          index={3}
          label="Homework due"
          value={d.upcoming.length}
          hint="Not yet submitted"
          icon={ClipboardList}
          tone="coral"
        />
        <StatTile
          index={4}
          label="Certificates"
          value={d.certs.length}
          hint="Courses completed"
          icon={Award}
          tone="sun"
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="flex flex-col gap-6 lg:col-span-2">
          {resume?.next && (
            <section
              style={stagger(2)}
              aria-labelledby="continue-heading"
              className="surface flex animate-rise flex-col gap-5 overflow-hidden p-5 sm:flex-row sm:items-center sm:p-6"
            >
              <span
                className={cn(
                  "grid h-16 w-16 shrink-0 place-items-center rounded-2xl text-2xl",
                  tones[resume.tone].chip,
                )}
                aria-hidden="true"
              >
                {resume.icon || <BookOpen className="h-7 w-7" />}
              </span>
              <div className="flex min-w-0 flex-1 flex-col gap-2">
                <span className="eyebrow">Continue learning · {resume.title}</span>
                <h2 id="continue-heading" className="text-xl sm:text-2xl">
                  {resume.next.title}
                </h2>
                <div className="flex items-center gap-3">
                  <ProgressBar
                    value={resume.pct}
                    tone={resume.tone}
                    label={`${resume.title} progress`}
                  />
                  <span className="shrink-0 text-xs font-semibold text-muted-foreground">
                    {resume.pct}%
                  </span>
                </div>
              </div>
              <Link
                to="/lesson/$lessonId"
                params={{ lessonId: resume.next.id }}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground hover:bg-primary/90"
              >
                <PlayCircle className="h-4 w-4" aria-hidden="true" />
                Resume
                {resume.next.estimated_minutes ? (
                  <span className="inline-flex items-center gap-1 text-primary-foreground/75">
                    <Timer className="h-3.5 w-3.5" aria-hidden="true" />
                    {resume.next.estimated_minutes}m
                  </span>
                ) : null}
              </Link>
            </section>
          )}

          <Panel
            title="My courses"
            icon={BookOpen}
            tone="cobalt"
            index={3}
            action={{ to: "/catalog", label: "Catalog" }}
          >
            {d.courses.length === 0 ? (
              <EmptyState
                icon={Compass}
                title="No courses yet"
                body="Browse biology, chemistry, physics and mathematics, then enrol to start learning."
                action={{ to: "/catalog", label: "Browse courses" }}
              />
            ) : (
              <ul className="-mx-1 flex snap-x snap-mandatory gap-3 overflow-x-auto px-1 pb-1 sm:mx-0 sm:grid sm:grid-cols-2 sm:overflow-visible sm:px-0 sm:pb-0">
                {d.courses.map((c) => (
                  <li key={c.id} className="w-[78%] shrink-0 snap-start sm:w-auto">
                    <Link
                      to="/course/$slug"
                      params={{ slug: c.slug }}
                      className="lift group flex h-full flex-col gap-4 rounded-2xl border border-border bg-card p-4"
                    >
                      <div className="flex items-center gap-3">
                        <span
                          aria-hidden="true"
                          className={cn(
                            "grid h-10 w-10 place-items-center rounded-xl text-lg",
                            tones[c.tone].chip,
                          )}
                        >
                          {c.icon || <BookOpen className="h-5 w-5" />}
                        </span>
                        <span className="flex min-w-0 flex-col">
                          <span className="eyebrow truncate">{c.code || c.subject}</span>
                          <span className="truncate font-semibold text-foreground group-hover:text-primary">
                            {c.title}
                          </span>
                        </span>
                      </div>
                      <div className="mt-auto flex flex-col gap-2">
                        <ProgressBar value={c.pct} tone={c.tone} label={`${c.title} progress`} />
                        <span className="flex justify-between text-xs text-muted-foreground">
                          <span>
                            {c.completed}/{c.total} lessons
                          </span>
                          <span className="font-semibold text-foreground">{c.pct}%</span>
                        </span>
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Panel>

          <div className="grid gap-6 md:grid-cols-2">
            <Panel
              title="Upcoming homework"
              icon={ClipboardList}
              tone="coral"
              index={4}
              action={{ to: "/homework", label: "All" }}
            >
              {d.upcoming.length === 0 ? (
                <EmptyState
                  icon={CircleCheck}
                  title="Nothing due"
                  body="You've submitted everything assigned so far. Nice work."
                />
              ) : (
                <ul className="-mx-2 flex flex-col">
                  {d.upcoming.map((a) => {
                    const due = dueLabel(a.due_at);
                    return (
                      <ListRow
                        key={a.id}
                        to="/homework"
                        title={a.title}
                        meta={a.courses?.title}
                        tone={due.tone}
                        right={<Pill tone={due.tone}>{due.text}</Pill>}
                      />
                    );
                  })}
                </ul>
              )}
            </Panel>

            <Panel title="Recent activity" icon={History} tone="mint" index={5}>
              {d.activity.length === 0 ? (
                <EmptyState
                  icon={History}
                  title="No activity yet"
                  body="Complete a lesson or quiz and it will show up here."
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
          </div>
        </div>

        <div className="flex flex-col gap-6">
          <Panel title="Achievements" icon={Trophy} tone="sun" index={3}>
            <ul className="grid grid-cols-3 gap-2">
              {[
                {
                  label: "Day streak",
                  value: d.streak,
                  icon: Flame,
                  tone: "coral" as Tone,
                  earned: d.streak >= 3,
                },
                {
                  label: "Lessons",
                  value: d.lessonsDone,
                  icon: CircleCheck,
                  tone: "mint" as Tone,
                  earned: d.lessonsDone >= 10,
                },
                {
                  label: "Certificates",
                  value: d.certs.length,
                  icon: Award,
                  tone: "sun" as Tone,
                  earned: d.certs.length > 0,
                },
              ].map((b) => (
                <li
                  key={b.label}
                  className={cn(
                    "flex flex-col items-center gap-1.5 rounded-2xl border p-3 text-center",
                    b.earned ? "border-transparent bg-secondary" : "border-dashed border-border",
                  )}
                >
                  <span
                    className={cn(
                      "grid h-9 w-9 place-items-center rounded-full",
                      tones[b.tone].chip,
                    )}
                  >
                    <b.icon className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <span className="font-display text-xl font-semibold text-foreground">
                    {b.value}
                  </span>
                  <span className="text-[11px] leading-tight font-semibold text-muted-foreground">
                    {b.label}
                  </span>
                </li>
              ))}
            </ul>
            {d.certs.length > 0 && (
              <ul className="-mx-2 flex flex-col">
                {d.certs.slice(0, 3).map((c) => (
                  <ListRow
                    key={c.certificate_code}
                    title={c.courses?.title ?? "Certificate"}
                    meta={<span className="font-mono">{c.certificate_code}</span>}
                    tone="sun"
                  />
                ))}
              </ul>
            )}
          </Panel>

          {d.myQuizzes.length > 0 && (
            <Panel title="Quizzes to try" icon={Sparkles} tone="lilac" index={4}>
              <ul className="-mx-2 flex flex-col">
                {d.myQuizzes.map((z) => (
                  <ListRow
                    key={z.id}
                    to="/quiz/$quizId"
                    params={{ quizId: z.id }}
                    title={z.title}
                    meta={
                      z.last ? `Last score ${z.last.score}/${z.last.max_score}` : z.courses?.title
                    }
                    tone="lilac"
                    right={
                      <span className="text-xs text-muted-foreground">
                        {z.used}/{z.max_attempts}
                      </span>
                    }
                  />
                ))}
              </ul>
            </Panel>
          )}

          <Panel
            title="Announcements"
            icon={Megaphone}
            tone="cobalt"
            index={5}
            description="Latest from your courses"
          >
            {d.announcements.length === 0 ? (
              <EmptyState
                icon={Megaphone}
                title="All quiet"
                body="New homework and quizzes from your teachers will appear here."
              />
            ) : (
              <ul className="-mx-2 flex flex-col">
                {d.announcements.map((a) => (
                  <ListRow
                    key={a.key}
                    to={a.to}
                    title={a.title}
                    meta={`${a.kind} · ${a.course}`}
                    tone={a.kind === "New quiz" ? "lilac" : "coral"}
                    right={
                      <span className="text-xs text-muted-foreground">{relativeTime(a.at)}</span>
                    }
                  />
                ))}
              </ul>
            )}
          </Panel>

          <Panel
            title="Recommended for you"
            icon={Compass}
            tone="mint"
            index={6}
            action={{ to: "/catalog", label: "More" }}
          >
            {d.recommended.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                {"You're enrolled in every available course."}
              </p>
            ) : (
              <ul className="flex flex-col gap-2">
                {d.recommended.map((c, i) => {
                  const tone = toneForSubject(c.subjects?.color, i + 1);
                  return (
                    <li key={c.id}>
                      <Link
                        to="/course/$slug"
                        params={{ slug: c.slug }}
                        className="lift flex items-center gap-3 rounded-2xl border border-border bg-card p-3"
                      >
                        <span
                          aria-hidden="true"
                          className={cn(
                            "grid h-10 w-10 shrink-0 place-items-center rounded-xl text-lg",
                            tones[tone].chip,
                          )}
                        >
                          {c.subjects?.icon || <BookOpen className="h-5 w-5" />}
                        </span>
                        <span className="flex min-w-0 flex-col">
                          <span className="truncate text-sm font-semibold text-foreground">
                            {c.title}
                          </span>
                          <span className="truncate text-xs text-muted-foreground">
                            {c.subjects?.display_name ?? c.code}
                          </span>
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </Panel>

          <Panel title="Quick actions" icon={Sparkles} tone="coral" index={7}>
            <div className="grid grid-cols-2 gap-2">
              <ToolTile to="/progress" icon={LineChart} label="Performance" tone="cobalt" />
              <ToolTile to="/timetables" icon={CalendarDays} label="Timetable" tone="mint" />
              <ToolTile to="/homework" icon={ClipboardList} label="Homework" tone="coral" />
              <ToolTile to="/verify" icon={Award} label="Certificates" tone="sun" />
            </div>
          </Panel>
        </div>
      </div>
    </div>
  );
}
