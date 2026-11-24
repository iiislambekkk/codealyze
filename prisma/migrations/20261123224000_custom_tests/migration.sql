CREATE TABLE "CustomTest" (
  "id" TEXT NOT NULL,
  "assignmentId" TEXT NOT NULL,
  "studentId" TEXT NOT NULL,
  "input" TEXT NOT NULL,
  "expected" TEXT NOT NULL,
  "position" INTEGER NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "CustomTest_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "CustomTest_assignmentId_studentId_position_key" ON "CustomTest"("assignmentId", "studentId", "position");
CREATE INDEX "CustomTest_studentId_idx" ON "CustomTest"("studentId");
ALTER TABLE "CustomTest" ADD CONSTRAINT "CustomTest_assignmentId_fkey" FOREIGN KEY ("assignmentId") REFERENCES "Assignment"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "CustomTest" ADD CONSTRAINT "CustomTest_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "CustomTestRun" (
  "id" TEXT NOT NULL,
  "studentId" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "CustomTestRun_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "CustomTestRun_studentId_createdAt_idx" ON "CustomTestRun"("studentId", "createdAt");
ALTER TABLE "CustomTestRun" ADD CONSTRAINT "CustomTestRun_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "CustomTest" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "CustomTestRun" ENABLE ROW LEVEL SECURITY;
