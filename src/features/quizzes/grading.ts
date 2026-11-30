export type GradingQuestion = { id: string; points: number; options: { id: string; isCorrect: boolean }[] };

export function gradeQuiz(
  questions: GradingQuestion[],
  answers: Record<string, string | undefined>,
  passingScore: number,
) {
  let earned = 0;
  let total = 0;
  const graded = questions.map((q) => {
    total += q.points;
    // Only an option that really belongs to this question counts; anything else is "unanswered".
    const chosen = q.options.find((o) => o.id === answers[q.id]);
    const isCorrect = Boolean(chosen?.isCorrect);
    if (isCorrect) earned += q.points;
    return { questionId: q.id, selectedOptionId: chosen?.id ?? null, isCorrect };
  });
  const score = total ? Math.round((earned / total) * 100) : 0;
  return { score, passed: score >= passingScore, answers: graded, earned, total };
}
