CREATE TYPE "SubmissionOrigin" AS ENUM ('ORIGINAL', 'RECHECK', 'REEVALUATION', 'LEGACY_UNKNOWN');

ALTER TABLE "Submission"
  ADD COLUMN "origin" "SubmissionOrigin" NOT NULL DEFAULT 'ORIGINAL',
  ADD COLUMN "sourceSubmissionId" TEXT;

-- Old submissions without a version cannot be assigned historical tests safely.
UPDATE "Submission" SET "origin" = 'LEGACY_UNKNOWN' WHERE "versionId" IS NULL;

CREATE INDEX "Submission_sourceSubmissionId_idx" ON "Submission"("sourceSubmissionId");
ALTER TABLE "Submission" ADD CONSTRAINT "Submission_sourceSubmissionId_fkey"
  FOREIGN KEY ("sourceSubmissionId") REFERENCES "Submission"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
