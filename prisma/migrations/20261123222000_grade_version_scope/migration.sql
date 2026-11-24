ALTER TABLE "GradeEntry" ADD COLUMN "overrideVersion" INTEGER;
ALTER TABLE "GradeChange" ADD COLUMN "versionNumber" INTEGER;
-- Existing overrides are associated with the newest completed version at migration time.
UPDATE "GradeEntry" g SET "overrideVersion" = x.number FROM (
 SELECT s."assignmentId",s."studentId",MAX(COALESCE(v.number,0)) AS number
 FROM "Submission" s LEFT JOIN "AssignmentVersion" v ON v.id=s."versionId"
 WHERE s.kind='SUBMISSION' AND s.status='GRADED' AND s.score IS NOT NULL
 GROUP BY s."assignmentId",s."studentId"
) x WHERE x."assignmentId"=g."assignmentId" AND x."studentId"=g."studentId" AND g."overrideScore" IS NOT NULL;
