/**
 * Performance is derived from the records the school already keeps:
 * lesson completions, quiz attempts and graded homework submissions.
 * Nothing new is stored — these helpers turn those records into the
 * percentages shown on the performance pages.
 */

export type PerformanceCourse = {
  id: string;
  code: string;
  title: string;
  slug: string;
  units: { topics: { lessons: { id: string; status: string }[] }[] }[];
};

export type PerformanceAttempt = {
  quiz_id: string;
  score: number;
  max_score: number;
  quizzes?: { course_id: string; title?: string } | null;
};

export type PerformanceSubmission = {
  grade: number | null;
  assignments?: { course_id: string; title?: string } | null;
};

export type CourseSummary = {
  id: string;
  code: string;
  title: string;
  slug: string;
  total: number;
  done: number;
  progressPct: number;
  quizPct: number | null;
  quizzesTaken: number;
  homeworkPct: number | null;
  graded: number;
  overall: number | null;
};

export function average(values: number[]): number | null {
  if (values.length === 0) return null;
  return Math.round(values.reduce((sum, value) => sum + value, 0) / values.length);
}

export function summariseCourse(
  course: PerformanceCourse,
  completed: Set<string>,
  attempts: PerformanceAttempt[],
  submissions: PerformanceSubmission[],
): CourseSummary {
  const lessons = course.units
    .flatMap((unit) => unit.topics.flatMap((topic) => topic.lessons))
    .filter((lesson) => lesson.status === "published");
  const done = lessons.filter((lesson) => completed.has(lesson.id)).length;
  const progressPct = lessons.length ? Math.round((done / lessons.length) * 100) : 0;

  const bestByQuiz = new Map<string, number>();
  for (const attempt of attempts) {
    if (attempt.quizzes?.course_id !== course.id || attempt.max_score <= 0) continue;
    const value = (attempt.score / attempt.max_score) * 100;
    const current = bestByQuiz.get(attempt.quiz_id);
    if (current === undefined || value > current) bestByQuiz.set(attempt.quiz_id, value);
  }
  const quizPct = average([...bestByQuiz.values()]);

  const grades = submissions
    .filter(
      (submission) =>
        submission.assignments?.course_id === course.id && typeof submission.grade === "number",
    )
    .map((submission) => Number(submission.grade));
  const homeworkPct = average(grades);

  const overall = average([
    ...(lessons.length ? [progressPct] : []),
    ...(quizPct === null ? [] : [quizPct]),
    ...(homeworkPct === null ? [] : [homeworkPct]),
  ]);

  return {
    id: course.id,
    code: course.code,
    title: course.title,
    slug: course.slug,
    total: lessons.length,
    done,
    progressPct,
    quizPct,
    quizzesTaken: bestByQuiz.size,
    homeworkPct,
    graded: grades.length,
    overall,
  };
}

export function overallFor(summaries: CourseSummary[]): number | null {
  return average(
    summaries.flatMap((summary) => (summary.overall === null ? [] : [summary.overall])),
  );
}
