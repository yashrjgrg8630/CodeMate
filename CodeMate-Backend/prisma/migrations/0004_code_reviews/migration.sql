ALTER TYPE "ActivityKind" ADD VALUE IF NOT EXISTS 'CODE_REVIEW';

CREATE TABLE "CodeReview" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "language" TEXT NOT NULL,
  "code" TEXT NOT NULL,
  "verdict" TEXT NOT NULL,
  "overall" INTEGER NOT NULL,
  "result" JSONB NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "CodeReview_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "CodeReview_userId_createdAt_idx" ON "CodeReview"("userId", "createdAt");

ALTER TABLE "CodeReview"
ADD CONSTRAINT "CodeReview_userId_fkey"
FOREIGN KEY ("userId") REFERENCES "User"("id")
ON DELETE CASCADE ON UPDATE CASCADE;
