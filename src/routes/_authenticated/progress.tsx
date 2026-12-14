import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { PerformanceMeter } from "@/components/learnova/performance-meter";
import { average, overallFor, summariseCourse } from "@/lib/performance";

export const Route = createFileRoute("/_authenticated/progress")({
  head: () => ({
    meta: [
      { title: "My performance — Learnova" },
      {
        name: "description",
        content: "Track your lesson progress, quiz results and homework grades.",
      },
      { property: "og:title", content: "My performance — Learnova" },
      {
        property: "og:description",
        content: "Track your lesson progress, quiz results and homework grades.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Progress,
});

function Progress() {
  const { userId } = Route.useRouteContext();
  const q = useQuery({
    queryKey: ["progress", userId],
    queryFn: async () => {
      const [enrollments, completions, attempts, submissions] = await Promise.all([
        supabase
          .from("course_enrollments")
          .select(
            "course_id, status, courses(id, code, title, slug, units(topics(lessons(id, status))))",
          )
          .eq("student_user_id", userId),
        supabase.from("lesson_completions").select("lesson_id").eq("student_user_id", userId),
        supabase
          .from("quiz_attempts")
          .select("quiz_id, score, max_score, submitted_at, quizzes(course_id, title)")
          .eq("student_user_id", userId)
          .order("submitted_at", { ascending: false }),
        supabase
          .from("assignment_submissions")
          .select("grade, submitted_at, assignments(course_id, title)")
          .eq("student_user_id", userId)
          .order("submitted_at", { ascending: false }),
      ]);
      if (enrollments.error) throw enrollments.error;
      if (completions.error) throw completions.error;
      if (attempts.error) throw attempts.error;
      if (submissions.error) throw submissions.error;
      const completed = new Set((completions.data ?? []).map((completion) => completion.lesson_id));
      const attemptRows = attempts.data ?? [];
      const submissionRows = submissions.data ?? [];
      const summaries = (enrollments.data ?? [])
        .map((enrollment) => enrollment.courses)
        .filter((course) => Boolean(course))
        .map((course) => summariseCourse(course!, completed, attemptRows, submissionRows));
      return { summaries, attempts: attemptRows, submissions: submissionRows };
    },
  });

  const d = q.data;
  const summaries = d?.summaries ?? [];
  const lessonsDone = summaries.reduce((sum, course) => sum + course.done, 0);
  const lessonsTotal = summaries.reduce((sum, course) => sum + course.total, 0);
  const quizPct = average(
    summaries.flatMap((course) => (course.quizPct === null ? [] : [course.quizPct])),
  );
  const homeworkPct = average(
    summaries.flatMap((course) => (course.homeworkPct === null ? [] : [course.homeworkPct])),
  );
  const overall = overallFor(summaries);

  const recent = [
    ...(d?.attempts ?? []).map((attempt) => ({
      key: `quiz-${attempt.quiz_id}-${attempt.submitted_at}`,
      at: attempt.submitted_at,
      kind: "Quiz",
      title: attempt.quizzes?.title ?? "Quiz",
      result:
        attempt.max_score > 0 ? `${Math.round((attempt.score / attempt.max_score) * 100)}%` : "—",
    })),
    ...(d?.submissions ?? [])
      .filter((submission) => submission.grade !== null)
      .map((submission) => ({
        key: `homework-${submission.submitted_at}`,
        at: submission.submitted_at,
        kind: "Homework",
        title: submission.assignments?.title ?? "Homework",
        result: `${Math.round(Number(submission.grade))}/100`,
      })),
  ]
    .sort((a, b) => b.at.localeCompare(a.at))
    .slice(0, 6);

  return (
    <div className="wrap py-14">
      <div className="eyebrow">My learning</div>
      <h1 className="mt-3 text-6xl">
        Your <em className="text-accent">performance.</em>
      </h1>
      <p className="mt-3 max-w-xl text-sm text-muted-foreground">
        Lesson progress, quiz results and homework grades for every course you are enrolled in.
      </p>

      {q.isLoading && <p className="mt-8 text-sm text-muted-foreground">Loading your results…</p>}
      {q.isError && (
        <p role="alert" className="mt-8 text-sm text-destructive">
          Your results could not be loaded. Please try again later.
        </p>
      )}

      {d && (
        <>
          <section
            aria-label="Overall results"
            className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
          >
            {[
              { label: "Overall", value: overall === null ? "—" : `${overall}%` },
              {
                label: "Lessons completed",
                value: lessonsTotal ? `${lessonsDone} / ${lessonsTotal}` : "—",
              },
              { label: "Quiz average", value: quizPct === null ? "—" : `${quizPct}%` },
              { label: "Homework average", value: homeworkPct === null ? "—" : `${homeworkPct}%` },
            ].map((stat) => (
              <div key={stat.label} className="rounded-xl border border-border bg-card p-5">
                <div className="eyebrow">{stat.label}</div>
                <p className="mt-2 font-serif text-4xl tabular-nums text-primary">{stat.value}</p>
              </div>
            ))}
          </section>

          <div className="mt-12 grid gap-10 lg:grid-cols-[minmax(0,1fr)_320px]">
            <section aria-labelledby="by-course">
              <h2 id="by-course" className="text-3xl">
                By course
              </h2>
              {summaries.length === 0 && (
                <p className="mt-4 text-sm text-muted-foreground">
                  You are not enrolled in a course yet.{" "}
                  <Link to="/catalog" className="font-semibold text-accent">
                    Browse the catalog ↗
                  </Link>
                </p>
              )}
              <div className="mt-6 space-y-4">
                {summaries.map((course) => (
                  <article key={course.id} className="rounded-xl border border-border bg-card p-6">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <div>
                        <span className="eyebrow">{course.code}</span>
                        <h3 className="text-2xl">
                          <Link
                            to="/course/$slug"
                            params={{ slug: course.slug }}
                            className="hover:text-accent"
                          >
                            {course.title}
                          </Link>
                        </h3>
                      </div>
                      <span className="rounded-full bg-secondary px-3 py-1 text-xs font-semibold tabular-nums text-primary">
                        {course.overall === null ? "No results yet" : `${course.overall}% overall`}
                      </span>
                    </div>
                    <div className="mt-4 grid gap-4 sm:grid-cols-3">
                      <PerformanceMeter
                        label={`Lessons (${course.done}/${course.total})`}
                        value={course.total ? course.progressPct : null}
                      />
                      <PerformanceMeter
                        label={`Quizzes (${course.quizzesTaken})`}
                        value={course.quizPct}
                      />
                      <PerformanceMeter
                        label={`Homework (${course.graded})`}
                        value={course.homeworkPct}
                      />
                    </div>
                  </article>
                ))}
              </div>
            </section>

            <aside aria-labelledby="recent-results">
              <h2 id="recent-results" className="text-2xl">
                Recent results
              </h2>
              {recent.length === 0 ? (
                <p className="mt-3 text-sm text-muted-foreground">
                  Your quiz and homework results will appear here.
                </p>
              ) : (
                <ul className="mt-3 space-y-2">
                  {recent.map((item) => (
                    <li
                      key={item.key}
                      className="flex items-baseline justify-between gap-3 rounded-xl border border-border bg-card p-4 text-sm"
                    >
                      <span className="min-w-0">
                        <span className="eyebrow">{item.kind}</span>
                        <span className="mt-1 block truncate font-semibold text-primary">
                          {item.title}
                        </span>
                      </span>
                      <span className="shrink-0 font-semibold tabular-nums text-primary">
                        {item.result}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
              <Link
                to="/homework"
                className="mt-6 inline-block text-xs font-semibold text-primary hover:text-accent"
              >
                Go to homework ↗
              </Link>
            </aside>
          </div>
        </>
      )}
    </div>
  );
}
