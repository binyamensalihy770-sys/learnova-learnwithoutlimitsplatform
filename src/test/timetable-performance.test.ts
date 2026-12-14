import { describe, expect, it } from "vitest";
import {
  parseTimetable,
  serializeTimetable,
  slotProblem,
  validateTimetableFile,
} from "@/lib/timetable";
import { average, overallFor, summariseCourse, type PerformanceCourse } from "@/lib/performance";

describe("Course timetables", () => {
  it("round-trips weekly sessions in day and time order", () => {
    const slots = [
      { day: 2, start: "14:00", end: "15:30", room: "Lab 2" },
      { day: 0, start: "09:00", end: "10:00", link: "https://meet.example.com/bio" },
    ];
    const parsed = parseTimetable(serializeTimetable(slots));
    expect(parsed.map((slot) => slot.day)).toEqual([0, 2]);
    expect(parsed[0]?.link).toBe("https://meet.example.com/bio");
    expect(parsed[1]?.room).toBe("Lab 2");
  });

  it("ignores broken data instead of throwing", () => {
    expect(parseTimetable(null)).toEqual([]);
    expect(parseTimetable("not json")).toEqual([]);
    expect(parseTimetable('{"slots":[{"day":9,"start":"09:00","end":"10:00"}]}')).toEqual([]);
  });

  it("rejects a session that ends before it starts", () => {
    expect(slotProblem([{ day: 0, start: "10:00", end: "09:00" }])).not.toBeNull();
    expect(slotProblem([{ day: 0, start: "09:00", end: "10:00" }])).toBeNull();
  });

  it("only accepts the PDFs the private bucket supports", () => {
    expect(() => validateTimetableFile({ type: "application/pdf", size: 100 })).not.toThrow();
    expect(() => validateTimetableFile({ type: "image/png", size: 100 })).toThrow();
    expect(() =>
      validateTimetableFile({ type: "application/pdf", size: 50 * 1024 * 1024 + 1 }),
    ).toThrow();
  });
});

const course: PerformanceCourse = {
  id: "course-1",
  code: "BIO",
  title: "Biology",
  slug: "biology",
  units: [
    {
      topics: [
        {
          lessons: [
            { id: "lesson-1", status: "published" },
            { id: "lesson-2", status: "published" },
            { id: "lesson-3", status: "draft" },
          ],
        },
      ],
    },
  ],
};

describe("Performance tracker", () => {
  it("averages best quiz attempts, grades and completion", () => {
    const summary = summariseCourse(
      course,
      new Set(["lesson-1"]),
      [
        { quiz_id: "quiz-1", score: 5, max_score: 10, quizzes: { course_id: "course-1" } },
        { quiz_id: "quiz-1", score: 8, max_score: 10, quizzes: { course_id: "course-1" } },
        { quiz_id: "quiz-2", score: 3, max_score: 3, quizzes: { course_id: "course-1" } },
        { quiz_id: "quiz-9", score: 1, max_score: 1, quizzes: { course_id: "other-course" } },
      ],
      [
        { grade: 70, assignments: { course_id: "course-1" } },
        { grade: 90, assignments: { course_id: "course-1" } },
        { grade: 100, assignments: { course_id: "other-course" } },
      ],
    );
    expect(summary.total).toBe(2);
    expect(summary.done).toBe(1);
    expect(summary.progressPct).toBe(50);
    expect(summary.quizPct).toBe(90);
    expect(summary.quizzesTaken).toBe(2);
    expect(summary.homeworkPct).toBe(80);
    expect(summary.overall).toBe(73);
  });

  it("reports no overall score when there is nothing to measure", () => {
    const summary = summariseCourse({ ...course, units: [] }, new Set(), [], []);
    expect(summary.overall).toBeNull();
    expect(overallFor([summary])).toBeNull();
    expect(average([])).toBeNull();
  });
});
