ALTER TABLE "AssignmentVersion" ADD COLUMN "dueAt" TIMESTAMP(3);
UPDATE "AssignmentVersion" v SET "dueAt" = a."dueAt"
FROM "Assignment" a WHERE a.id = v."assignmentId";
