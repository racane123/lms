"use server";

import { redirect } from "next/navigation";
import { runAction } from "@/lib/action-runner";
import type { FormState } from "@/lib/action-state";
import { idSchema } from "@/lib/zod-helpers";
import { questionSchema, quizInputSchema } from "./schemas";
import {
  addQuestion, createQuiz, deleteQuestion, deleteQuiz, setQuizPublished, submitQuiz, updateQuestion, updateQuiz,
} from "./service";

const STAFF = ["INSTRUCTOR", "ADMIN"] as const;
const PATHS = [
  "/instructor/courses/[id]/quizzes",
  "/instructor/courses/[id]/quizzes/[quizId]",
  "/instructor/courses/[id]/quizzes/[quizId]/results",
  "/learn/[courseId]/lessons/[lessonId]",
  "/learn/[courseId]/quizzes/[quizId]",
];
const data = (fd: FormData) => Object.fromEntries(fd);

export async function createQuizAction(_: FormState, fd: FormData): Promise<FormState> {
  const out: { to?: string } = {};
  const result = await runAction([...STAFF], async (ctx) => {
    const courseId = idSchema.parse(fd.get("courseId"));
    const quiz = await createQuiz(ctx, courseId, quizInputSchema.parse(data(fd)));
    out.to = `/instructor/courses/${courseId}/quizzes/${quiz.id}`;
  }, { revalidate: PATHS });
  if (out.to) redirect(out.to);
  return result;
}

export const updateQuizAction = async (_: FormState, fd: FormData) =>
  runAction([...STAFF], (ctx) => updateQuiz(ctx, idSchema.parse(fd.get("id")), quizInputSchema.parse(data(fd))),
    { success: "Quiz saved.", revalidate: PATHS });

export const setQuizPublishedAction = async (_: FormState, fd: FormData) =>
  runAction([...STAFF], (ctx) => setQuizPublished(ctx, idSchema.parse(fd.get("id")), fd.get("published") === "true"),
    { revalidate: PATHS });

export async function deleteQuizAction(_: FormState, fd: FormData): Promise<FormState> {
  const out: { to?: string } = {};
  const result = await runAction([...STAFF], async (ctx) => {
    const courseId = await deleteQuiz(ctx, idSchema.parse(fd.get("id")));
    out.to = `/instructor/courses/${courseId}/quizzes`;
  }, { revalidate: PATHS });
  if (out.to) redirect(out.to);
  return result;
}

export const addQuestionAction = async (_: FormState, fd: FormData) =>
  runAction([...STAFF], (ctx) => addQuestion(ctx, idSchema.parse(fd.get("quizId")), questionSchema.parse(data(fd))),
    { success: "Question added.", revalidate: PATHS });

export const updateQuestionAction = async (_: FormState, fd: FormData) =>
  runAction([...STAFF], (ctx) => updateQuestion(ctx, idSchema.parse(fd.get("id")), questionSchema.parse(data(fd))),
    { success: "Question saved.", revalidate: PATHS });

export const deleteQuestionAction = async (_: FormState, fd: FormData) =>
  runAction([...STAFF], (ctx) => deleteQuestion(ctx, idSchema.parse(fd.get("id"))), { revalidate: PATHS });

export async function submitQuizAction(_: FormState, fd: FormData): Promise<FormState> {
  const out: { to?: string } = {};
  const result = await runAction(["STUDENT"], async (ctx) => {
    const courseId = idSchema.parse(fd.get("courseId"));
    const quizId = idSchema.parse(fd.get("quizId"));
    const answers: Record<string, string> = {};
    for (const [key, value] of fd.entries()) {
      if (key.startsWith("q_") && typeof value === "string") answers[key.slice(2)] = value;
    }
    const attempt = await submitQuiz(ctx, courseId, quizId, answers);
    out.to = `/learn/${courseId}/quizzes/${quizId}/attempts/${attempt.id}`;
  }, { revalidate: ["/learn/[courseId]/lessons/[lessonId]", "/learn/[courseId]/quizzes/[quizId]", "/instructor/courses/[id]/quizzes/[quizId]/results"] });
  if (out.to) redirect(out.to);
  return result;
}
