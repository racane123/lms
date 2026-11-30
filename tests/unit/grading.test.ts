import { describe, expect, it } from "vitest";
import { gradeQuiz } from "./src/features/quizzes/grading";
import { questionSchema } from "./src/features/quizzes/schemas";

const questions = [
  { id: "q1", points: 1, options: [{ id: "a", isCorrect: true }, { id: "b", isCorrect: false }] },
  { id: "q2", points: 3, options: [{ id: "c", isCorrect: false }, { id: "d", isCorrect: true }] },
];

describe("gradeQuiz", () => {
  it("weights by points and applies the passing score", () => {
    const r = gradeQuiz(questions, { q1: "a", q2: "c" }, 25);
    expect(r.score).toBe(25); // 1 of 4 points
    expect(r.passed).toBe(true);
    expect(gradeQuiz(questions, { q1: "a", q2: "c" }, 26).passed).toBe(false);
  });

  it("gives full marks for all-correct answers", () => {
    expect(gradeQuiz(questions, { q1: "a", q2: "d" }, 100)).toMatchObject({ score: 100, passed: true });
  });

  it("treats missing answers and foreign option ids as incorrect", () => {
    const r = gradeQuiz(questions, { q1: "d" /* belongs to q2 */ }, 50);
    expect(r.score).toBe(0);
    expect(r.answers[0].selectedOptionId).toBeNull();
    expect(r.answers.every((a) => !a.isCorrect)).toBe(true);
  });

  it("handles a quiz with no questions", () => {
    expect(gradeQuiz([], {}, 70)).toMatchObject({ score: 0, passed: false });
  });
});

describe("questionSchema", () => {
  const base = { prompt: "What is 2 + 2?", points: "1", option1: "3", option2: "4", option3: "", option4: "", correct: "2" };

  it("builds the options array from the form fields", () => {
    const r = questionSchema.parse(base);
    expect(r.options).toEqual([{ text: "3", isCorrect: false }, { text: "4", isCorrect: true }]);
  });

  it("requires at least two options", () => {
    expect(questionSchema.safeParse({ ...base, option2: "" }).success).toBe(false);
  });

  it("rejects a correct answer pointing at an empty option", () => {
    expect(questionSchema.safeParse({ ...base, correct: "3" }).success).toBe(false);
  });
});
