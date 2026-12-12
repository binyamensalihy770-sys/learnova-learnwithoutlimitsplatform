import { z } from "zod";

export const questionSchema = z.object({
  prompt: z.string().trim().min(1),
  question_type: z.enum(["multiple_choice", "short_answer"]),
  options: z.array(z.string().trim().min(1)).default([]),
  correct_answer: z.string().trim().min(1),
  points: z.number().positive().max(9999).default(1),
}).superRefine((q, ctx) => {
  if (q.question_type === "multiple_choice" && (q.options.length < 2 || !q.options.includes(q.correct_answer))) {
    ctx.addIssue({ code: "custom", message: "Multiple-choice answers must match one of at least two options." });
  }
});
export const quizImportSchema = z.object({
  title: z.string().trim().min(1),
  max_attempts: z.number().int().positive().default(1),
  time_limit_minutes: z.number().int().positive().nullable().default(null),
  questions: z.array(questionSchema).min(1).max(200),
});
export const quizTemplate = {
  title: "Cells check-in",
  max_attempts: 1,
  time_limit_minutes: 15,
  questions: [{ question_type: "multiple_choice", prompt: "Which organelle contains DNA?", options: ["Nucleus", "Cell membrane"], correct_answer: "Nucleus", points: 1 }],
};