CREATE TABLE "StudentChatMessage" (
    "id" TEXT NOT NULL,
    "assignmentId" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "role" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "StudentChatMessage_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "StudentChatMessage_role_check" CHECK ("role" IN ('user', 'assistant'))
);

CREATE INDEX "StudentChatMessage_assignmentId_studentId_createdAt_idx" ON "StudentChatMessage"("assignmentId", "studentId", "createdAt");
ALTER TABLE "StudentChatMessage" ADD CONSTRAINT "StudentChatMessage_assignmentId_fkey" FOREIGN KEY ("assignmentId") REFERENCES "Assignment"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "StudentChatMessage" ADD CONSTRAINT "StudentChatMessage_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "StudentHint" (
    "id" TEXT NOT NULL,
    "assignmentId" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "level" INTEGER NOT NULL,
    "content" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "StudentHint_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "StudentHint_level_check" CHECK ("level" BETWEEN 1 AND 3)
);
CREATE UNIQUE INDEX "StudentHint_assignmentId_studentId_level_key" ON "StudentHint"("assignmentId", "studentId", "level");
CREATE INDEX "StudentHint_studentId_idx" ON "StudentHint"("studentId");
ALTER TABLE "StudentHint" ADD CONSTRAINT "StudentHint_assignmentId_fkey" FOREIGN KEY ("assignmentId") REFERENCES "Assignment"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "StudentHint" ADD CONSTRAINT "StudentHint_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;
