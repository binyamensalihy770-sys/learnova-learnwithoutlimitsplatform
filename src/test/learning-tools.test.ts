import { describe, expect, it } from "vitest";
import { validateLearningFile } from "@/lib/learning-files";
import { quizImportSchema, quizTemplate } from "@/lib/quiz-import";

describe("Learning uploads", () => {
  it("allows PDF lesson uploads", () => expect(() => validateLearningFile({ type: "application/pdf", size: 100 }, "lesson")).not.toThrow());
  it("allows video lesson uploads", () => expect(() => validateLearningFile({ type: "video/mp4", size: 100 }, "lesson")).not.toThrow());
  it("rejects executable uploads", () => expect(() => validateLearningFile({ type: "application/x-msdownload", size: 100 }, "homework")).toThrow());
  it("rejects files over 50 MB", () => expect(() => validateLearningFile({ type: "application/pdf", size: 50 * 1024 * 1024 + 1 }, "lesson")).toThrow());
});
describe("Quiz import", () => {
  it("accepts a quiz with answer keys for server grading", () => expect(quizImportSchema.parse(quizTemplate).questions[0]?.correct_answer).toBe("Nucleus"));
  it("rejects empty quizzes", () => expect(quizImportSchema.safeParse({ ...quizTemplate, questions: [] }).success).toBe(false));
  it("rejects a correct answer outside the options", () => expect(quizImportSchema.safeParse({ ...quizTemplate, questions: [{ ...quizTemplate.questions[0], correct_answer: "Other" }] }).success).toBe(false));
});