BEGIN;
ALTER TABLE "LearningProgram" ADD COLUMN "description" TEXT NOT NULL DEFAULT '';
ALTER TABLE "LearningModule" ADD COLUMN "programId" TEXT, ADD COLUMN "position" INTEGER NOT NULL DEFAULT 0;
CREATE TEMP TABLE module_transfer ON COMMIT DROP AS
 SELECT p.id AS program_id, m.id AS old_id, (u.ordinality-1)::integer AS position,
 CASE WHEN row_number() OVER (PARTITION BY m.id ORDER BY p."createdAt",p.id)=1 THEN m.id ELSE 'module_'||md5(p.id||':'||m.id) END AS new_id
 FROM "LearningProgram" p CROSS JOIN LATERAL unnest(p."moduleIds") WITH ORDINALITY AS u(id,ordinality)
 JOIN "LearningModule" m ON m.id=u.id AND m."teacherId"=p."teacherId";
INSERT INTO "LearningModule" (id,"teacherId",title,"createdAt","programId",position)
 SELECT t.new_id,m."teacherId",m.title,m."createdAt",t.program_id,t.position FROM module_transfer t JOIN "LearningModule" m ON m.id=t.old_id WHERE t.new_id<>t.old_id;
INSERT INTO "LearningLesson" (id,"moduleId",title,theory,position,blocks,revision,chat,"chatRevision")
 SELECT 'lesson_'||md5(l.id||':'||t.new_id),t.new_id,l.title,l.theory,l.position,l.blocks,l.revision,l.chat,l."chatRevision"
 FROM module_transfer t JOIN "LearningLesson" l ON l."moduleId"=t.old_id WHERE t.new_id<>t.old_id;
UPDATE "LearningModule" m SET "programId"=t.program_id,position=t.position FROM module_transfer t WHERE m.id=t.old_id AND t.new_id=t.old_id;
INSERT INTO "LearningProgram" (id,"teacherId",title,"moduleIds")
 SELECT 'import_'||md5("teacherId"),"teacherId",'Перенесённые материалы',ARRAY[]::TEXT[] FROM "LearningModule" WHERE "programId" IS NULL GROUP BY "teacherId";
UPDATE "LearningModule" SET "programId"='import_'||md5("teacherId") WHERE "programId" IS NULL;
ALTER TABLE "LearningModule" ALTER COLUMN "programId" SET NOT NULL;
ALTER TABLE "LearningModule" ADD FOREIGN KEY ("programId") REFERENCES "LearningProgram"(id) ON DELETE CASCADE;
CREATE INDEX "LearningModule_programId_position_idx" ON "LearningModule"("programId",position);
ALTER TABLE "LearningProgram" DROP COLUMN "moduleIds";
CREATE TABLE "ClassroomProgram" (id TEXT PRIMARY KEY,"classroomId" TEXT NOT NULL REFERENCES "Classroom"(id) ON DELETE CASCADE,"sourceProgramId" TEXT REFERENCES "LearningProgram"(id) ON DELETE SET NULL,title TEXT NOT NULL,description TEXT NOT NULL DEFAULT '',"createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP);
CREATE INDEX "ClassroomProgram_classroomId_createdAt_idx" ON "ClassroomProgram"("classroomId","createdAt");
CREATE INDEX "ClassroomProgram_sourceProgramId_idx" ON "ClassroomProgram"("sourceProgramId");
CREATE UNIQUE INDEX "ClassroomProgram_classroomId_sourceProgramId_key" ON "ClassroomProgram"("classroomId","sourceProgramId");
ALTER TABLE "ClassroomProgram" ENABLE ROW LEVEL SECURITY;
INSERT INTO "ClassroomProgram" (id,"classroomId",title)
 SELECT 'legacy_'||md5("classroomId"||':'||"programTitle"),"classroomId","programTitle" FROM "ClassroomLesson" GROUP BY "classroomId","programTitle";
ALTER TABLE "ClassroomLesson" ADD COLUMN "assignedProgramId" TEXT, ADD COLUMN "moduleKey" TEXT;
UPDATE "ClassroomLesson" SET "assignedProgramId"='legacy_'||md5("classroomId"||':'||"programTitle"),"moduleKey"=md5("moduleTitle");
ALTER TABLE "ClassroomLesson" ALTER COLUMN "assignedProgramId" SET NOT NULL, ALTER COLUMN "moduleKey" SET NOT NULL;
ALTER TABLE "ClassroomLesson" ADD FOREIGN KEY ("assignedProgramId") REFERENCES "ClassroomProgram"(id) ON DELETE CASCADE;
CREATE INDEX "ClassroomLesson_assignedProgramId_position_idx" ON "ClassroomLesson"("assignedProgramId",position);
COMMIT;
