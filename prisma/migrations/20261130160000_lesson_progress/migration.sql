CREATE TABLE "LessonProgress" (
 "lessonId" TEXT NOT NULL REFERENCES "ClassroomLesson"("id") ON DELETE CASCADE,
 "studentId" TEXT NOT NULL REFERENCES "user"("id") ON DELETE CASCADE,
 "completedAt" TIMESTAMP(3), "updatedAt" TIMESTAMP(3) NOT NULL,
 PRIMARY KEY ("lessonId", "studentId")
);
CREATE INDEX "LessonProgress_studentId_idx" ON "LessonProgress"("studentId");
CREATE TABLE "LessonAnswer" (
 "lessonId" TEXT NOT NULL REFERENCES "ClassroomLesson"("id") ON DELETE CASCADE,
 "studentId" TEXT NOT NULL REFERENCES "user"("id") ON DELETE CASCADE,
 "blockId" TEXT NOT NULL, "selected" TEXT[] NOT NULL, "correct" BOOLEAN NOT NULL,
 "updatedAt" TIMESTAMP(3) NOT NULL,
 PRIMARY KEY ("lessonId", "studentId", "blockId")
);
CREATE INDEX "LessonAnswer_studentId_idx" ON "LessonAnswer"("studentId");
ALTER TABLE "LessonAnswer" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "LessonProgress" ENABLE ROW LEVEL SECURITY;
