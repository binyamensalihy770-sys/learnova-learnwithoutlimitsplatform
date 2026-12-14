import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { isStaffRole, useRoles } from "@/lib/auth";
import { TimetableGrid } from "@/components/learnova/timetable-grid";
import { LessonFile } from "@/components/learnova/lesson-file";
import { TIMETABLE_DAYS, fetchTimetableRows, parseTimetable } from "@/lib/timetable";

export const Route = createFileRoute("/_authenticated/timetables")({
  head: () => ({
    meta: [
      { title: "My timetable — Learnova" },
      { name: "description", content: "Your weekly course timetable at a glance." },
      { property: "og:title", content: "My timetable — Learnova" },
      { property: "og:description", content: "Your weekly course timetable at a glance." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Timetables,
});

type TimetableCourse = {
  id: string;
  code: string;
  title: string;
  slug: string;
  units: { topics: { lessons: { id: string; status: string }[] }[] }[];
};

function Timetables() {
  const { userId } = Route.useRouteContext();
  const roles = useRoles(userId).data ?? [];
  const staff = isStaffRole(roles);

  const q = useQuery({
    queryKey: ["timetables", userId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("course_enrollments")
        .select(
          "course_id, status, courses(id, code, title, slug, units(topics(lessons(id, status))))",
        )
        .eq("student_user_id", userId);
      if (error) throw error;
      const courses = (data ?? [])
        .map((enrollment) => enrollment.courses)
        .filter((course) => course !== null) as TimetableCourse[];
      const courseByLesson = new Map<string, TimetableCourse>();
      for (const course of courses) {
        for (const unit of course.units) {
          for (const topic of unit.topics) {
            for (const lesson of topic.lessons) courseByLesson.set(lesson.id, course);
          }
        }
      }
      const rows = await fetchTimetableRows([...courseByLesson.keys()]);
      return { courses, rows, courseByLesson };
    },
  });

  const today = (new Date().getDay() + 6) % 7;
  const d = q.data;
  const timetableFor = (courseId: string) =>
    d?.rows.find((row) => d.courseByLesson.get(row.lesson_id)?.id === courseId);
  const todaysSessions =
    d?.courses
      .flatMap((course) =>
        parseTimetable(timetableFor(course.id)?.description ?? null)
          .filter((slot) => slot.day === today)
          .map((slot) => ({ course, slot })),
      )
      .sort((a, b) => a.slot.start.localeCompare(b.slot.start)) ?? [];

  return (
    <div className="wrap py-14">
      <div className="eyebrow">My learning</div>
      <h1 className="mt-3 text-6xl">
        Your <em className="text-accent">timetable.</em>
      </h1>
      <p className="mt-3 max-w-xl text-sm text-muted-foreground">
        Every course you are enrolled in, with its weekly sessions and official timetable.
      </p>

      {q.isLoading && <p className="mt-8 text-sm text-muted-foreground">Loading your timetable…</p>}
      {q.isError && (
        <p role="alert" className="mt-8 text-sm text-destructive">
          Your timetable could not be loaded. Please try again later.
        </p>
      )}

      {d && (
        <>
          <section
            aria-labelledby="today"
            className="mt-10 rounded-xl border border-border bg-card p-6"
          >
            <h2 id="today" className="text-2xl">
              Today · {TIMETABLE_DAYS[today]}
            </h2>
            {todaysSessions.length === 0 ? (
              <p className="mt-2 text-sm text-muted-foreground">
                No sessions are scheduled for today.
              </p>
            ) : (
              <ul className="mt-4 space-y-3">
                {todaysSessions.map(({ course, slot }, index) => (
                  <li
                    key={`${course.id}-${index}`}
                    className="flex flex-wrap items-baseline gap-x-3 gap-y-1 text-sm"
                  >
                    <span className="font-semibold tabular-nums text-primary">
                      {slot.start}–{slot.end}
                    </span>
                    <Link
                      to="/course/$slug"
                      params={{ slug: course.slug }}
                      className="font-semibold text-primary hover:text-accent"
                    >
                      {course.code} · {course.title}
                    </Link>
                    {slot.room && <span className="text-muted-foreground">{slot.room}</span>}
                    {slot.link && (
                      <a
                        href={slot.link}
                        target="_blank"
                        rel="noreferrer"
                        className="font-semibold text-accent underline underline-offset-2"
                      >
                        Join ↗
                      </a>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>

          {d.courses.length === 0 && (
            <p className="mt-10 text-sm text-muted-foreground">
              You are not enrolled in a course yet.{" "}
              <Link to="/catalog" className="font-semibold text-accent">
                Browse the catalog ↗
              </Link>
              {staff && (
                <>
                  {" "}
                  Staff can publish timetables in the{" "}
                  <Link to="/manage/timetables" className="font-semibold text-accent">
                    timetable uploader ↗
                  </Link>
                </>
              )}
            </p>
          )}

          <div className="mt-12 space-y-12">
            {d.courses.map((course) => {
              const row = timetableFor(course.id);
              const slots = parseTimetable(row?.description ?? null);
              return (
                <section key={course.id} aria-labelledby={`course-${course.id}`}>
                  <div className="flex flex-wrap items-baseline justify-between gap-3">
                    <div>
                      <span className="eyebrow">{course.code}</span>
                      <h2 id={`course-${course.id}`} className="text-3xl">
                        <Link
                          to="/course/$slug"
                          params={{ slug: course.slug }}
                          className="hover:text-accent"
                        >
                          {course.title}
                        </Link>
                      </h2>
                    </div>
                    <Link
                      to="/course/$slug"
                      params={{ slug: course.slug }}
                      className="text-xs font-semibold text-primary hover:text-accent"
                    >
                      Open course ↗
                    </Link>
                  </div>
                  <div className="mt-4">
                    <TimetableGrid slots={slots} label={`${course.title} weekly timetable`} />
                  </div>
                  {row?.storage_key && (
                    <div className="mt-4">
                      <div className="eyebrow">Official timetable</div>
                      <LessonFile
                        path={row.storage_key}
                        title="Open the official timetable (PDF)"
                        type="pdf"
                      />
                    </div>
                  )}
                </section>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
