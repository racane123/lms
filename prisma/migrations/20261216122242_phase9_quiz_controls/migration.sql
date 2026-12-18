-- CreateEnum
CREATE TYPE "RevealPolicy" AS ENUM ('NEVER', 'AFTER_SUBMIT', 'AFTER_CLOSE');

-- AlterTable
ALTER TABLE "Quiz" ADD COLUMN     "closesAt" TIMESTAMP(3),
ADD COLUMN     "opensAt" TIMESTAMP(3),
ADD COLUMN     "revealAnswers" "RevealPolicy" NOT NULL DEFAULT 'AFTER_SUBMIT',
ADD COLUMN     "shuffleOptions" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "shuffleQuestions" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "timeLimitMinutes" INTEGER;

-- AlterTable
ALTER TABLE "QuizAttempt" ADD COLUMN     "seed" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "timedOut" BOOLEAN NOT NULL DEFAULT false;
