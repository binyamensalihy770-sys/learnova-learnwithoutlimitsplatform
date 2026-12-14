import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { StaffGate } from "@/components/learnova/staff-gate";
import { Button } from "@/components/ui/button";
import { average, overallFor, summariseCourse } from "@/lib/performance";

export const Route = createFileRoute("/_authenticated/manage/performance")({
  head: () => ({
    meta: [
      { title: "Class performance — Learnova" },
      {
        name: "description",
        content: "Lesson progress, quiz results and homework grades for every student.",
      },
      { property: "og:title", content: "Class performance — Learnova" },
      {
        property: "og:description",
        content: "Lesson progress, quiz results and homework grades for every student.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ClassPerformancePage,
});

function ClassPerformancePage() {
  const { userId } = Route.useRouteContext();
  return (
    <StaffGate userId={userId} need="staff">
      <ClassPerformance />
    </StaffGate>
  );
}

function ClassPerformance() {
  const [courseFilter, setCourseFilter] = useState("");
  const q = useQuery({
    queryKey: ["class-performance"],
    queryFn: async () => {
      const [profiles, enrollments, completions, attempts, submissions, courses] =
        await Promise.all([
          supabase.from("profiles").select("id, given_name, family_name").order("family_name"),
          supabase
            .from("course_enrollments")
            .select(
              "student_user_id, course_id, courses(id, code, title, slug, units(topics(lessons(id, status))))",
            ),
          supabase.from("lesson_completions").select("student_user_id, lesson_id"),
          supabase
            .from("quiz_attempts")
            .select("student_user_id, quiz_id, score, max_score, quizzes(course_id)"),
          supabase
            .from("assignment_submissions")
            .select("student_user_id, grade, assignments(course_id)"),
          supabase.from("courses").select("id, code, title").order("title"),
        ]);
      for (const result of [profiles, enrollments, completions, attempts, submissions, courses]) {
        if (result.error) throw result.error;
      }
      return {
        profiles: profiles.data ?? [],
        enrollments: enrollments.data ?? [],
        completions: completions.data ?? [],
        attempts: attempts.data ?? [],
        submissions: submissions.data ?? [],
        courses: courses.data ?? [],
      };
    },
  });

  const d = q.data;
  const rows = (d?.profiles ?? [])
    .map((profile) => {
      const completed = new Set(
        (d?.completions ?? [])
          .filter((c) => c.student_user_id === profile.id)
          .map((c) => c.lesson_id),
      );
      const attempts = (d?.attempts ?? []).filter((a) => a.student_user_id === profile.id);
      const submissions = (d?.submissions ?? []).filter((s) => s.student_user_id === profile.id);
      const summaries = (d?.enrollments ?? [])
        .filter((enrollment) => enrollment.student_user_id === profile.id && enrollment.courses)
        .map((enrollment) => summariseCourse(enrollment.courses!, completed, attempts, submissions))
        .filter((summary) => !courseFilter || summary.id === courseFilter);
      return {
        id: profile.id,
        name: `${profile.given_name} ${profile.family_name}`.trim() || "Student",
        courses: summaries.length,
        done: summaries.reduce((sum, summary) => sum + summary.done, 0),
        total: summaries.reduce((sum, summary) => sum + summary.total, 0),
        quizPct: average(
          summaries.flatMap((summary) => (summary.quizPct === null ? [] : [summary.quizPct])),
        ),
        homeworkPct: average(
          summaries.flatMap((summary) =>
            summary.homeworkPct === null ? [] : [summary.homeworkPct],
          ),
        ),
        overall: overallFor(summaries),
      };
    })
    .filter((row) => !courseFilter || row.courses > 0)
    .sort((a, b) => a.name.localeCompare(b.name));

  const classOverall = average(rows.flatMap((row) => (row.overall === null ? [] : [row.overall])));

  return (
    <div className="wrap py-14">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="eyebrow">Staff · performance</div>
          <h1 className="mt-3 text-6xl">
            Class <em className="text-accent">performance.</em>
          </h1>
        </div>
        <Button asChild variant="outline">
          <Link to="/manage">Teaching desk</Link>
        </Button>
      </div>
      <p className="mt-3 max-w-2xl text-sm text-muted-foreground">
        Built from lesson completions, quiz attempts and graded homework. Only staff can see this
        view.
      </p>

      <div className="mt-8 flex flex-wrap items-end gap-4">
        <label className="block text-xs font-semibold text-primary">
          Course
          <select
            value={courseFilter}
            onChange={(event) => setCourseFilter(event.target.value)}
            className="mt-1 block w-64 rounded-xl border border-border bg-card px-3 py-2 text-sm"
          >
            <option value="">All courses</option>
            {d?.courses.map((course) => (
              <option key={course.id} value={course.id}>
                {course.code} · {course.title}
              </option>
            ))}
          </select>
        </label>
        <p className="text-sm text-muted-foreground">
          {rows.length} {rows.length === 1 ? "student" : "students"} · class average{" "}
          <span className="font-semibold tabular-nums text-primary">
            {classOverall === null ? "—" : `${classOverall}%`}
          </span>
        </p>
      </div>

      {q.isLoading && (
        <p className="mt-8 text-sm text-muted-foreground">Loading student results…</p>
      )}
      {q.isError && (
        <p role="alert" className="mt-8 text-sm text-destructive">
          Student results could not be loaded. Please try again later.
        </p>
      )}

      {d && (
        <div className="mt-8 overflow-x-auto rounded-xl border border-border bg-card">
          <table className="w-full min-w-[640px] text-left text-sm">
            <caption className="sr-only">Student performance by course</caption>
            <thead>
              <tr className="border-b border-border text-xs uppercase tracking-wide text-muted-foreground">
                <th scope="col" className="px-4 py-3 font-semibold">
                  Student
                </th>
                <th scope="col" className="px-4 py-3 font-semibold">
                  Courses
                </th>
                <th scope="col" className="px-4 py-3 font-semibold">
                  Lessons
                </th>
                <th scope="col" className="px-4 py-3 font-semibold">
                  Quizzes
                </th>
                <th scope="col" className="px-4 py-3 font-semibold">
                  Homework
                </th>
                <th scope="col" className="px-4 py-3 font-semibold">
                  Overall
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id} className="border-b border-border last:border-0">
                  <th scope="row" className="px-4 py-3 font-semibold text-primary">
                    {row.name}
                  </th>
                  <td className="px-4 py-3 tabular-nums">{row.courses}</td>
                  <td className="px-4 py-3 tabular-nums">
                    {row.total ? `${row.done} / ${row.total}` : "—"}
                  </td>
                  <td className="px-4 py-3 tabular-nums">
                    {row.quizPct === null ? "—" : `${row.quizPct}%`}
                  </td>
                  <td className="px-4 py-3 tabular-nums">
                    {row.homeworkPct === null ? "—" : `${row.homeworkPct}%`}
                  </td>
                  <td className="px-4 py-3 font-semibold tabular-nums text-primary">
                    {row.overall === null ? "—" : `${row.overall}%`}
                  </td>
                </tr>
              ))}
              {rows.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-6 text-muted-foreground">
                    No student results yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
