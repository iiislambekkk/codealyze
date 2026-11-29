ALTER TABLE "StudentChatMessage" ADD COLUMN "attemptId" TEXT;
CREATE INDEX "StudentChatMessage_assignmentId_studentId_attemptId_createdAt_idx" ON "StudentChatMessage"("assignmentId", "studentId", "attemptId", "createdAt");
