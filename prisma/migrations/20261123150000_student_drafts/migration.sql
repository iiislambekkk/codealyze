CREATE TABLE "StudentDraft" (
  "assignmentId" TEXT NOT NULL,
  "studentId" TEXT NOT NULL,
  "code" TEXT NOT NULL,
  "revision" INTEGER NOT NULL DEFAULT 1,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "StudentDraft_pkey" PRIMARY KEY ("assignmentId", "studentId")
);
CREATE INDEX "StudentDraft_studentId_idx" ON "StudentDraft"("studentId");
ALTER TABLE "StudentDraft" ADD CONSTRAINT "StudentDraft_assignmentId_fkey" FOREIGN KEY ("assignmentId") REFERENCES "Assignment"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "StudentDraft" ADD CONSTRAINT "StudentDraft_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;
