ALTER TYPE "ExecutionStatus" ADD VALUE IF NOT EXISTS 'QUEUED';
ALTER TABLE "Submission" ADD COLUMN "requestKey" TEXT, ADD COLUMN "leaseToken" TEXT, ADD COLUMN "leaseExpiresAt" TIMESTAMP(3), ADD COLUMN "failureKind" TEXT;
CREATE UNIQUE INDEX "Submission_requestKey_key" ON "Submission"("requestKey");
CREATE INDEX "Submission_status_leaseExpiresAt_idx" ON "Submission"("status", "leaseExpiresAt");
CREATE UNIQUE INDEX "Submission_one_active_student_idx" ON "Submission"("studentId") WHERE "status" IN ('QUEUED', 'RUNNING');
