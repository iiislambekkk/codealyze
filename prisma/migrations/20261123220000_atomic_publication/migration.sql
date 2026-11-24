ALTER TABLE "Assignment" ADD COLUMN "publishedVersionId" TEXT;
ALTER TABLE "Assignment" ADD COLUMN "draftRevision" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "Assignment" ADD COLUMN "referenceCode" TEXT NOT NULL DEFAULT '';
ALTER TABLE "AssignmentVersion" ADD COLUMN "publishedAt" TIMESTAMP(3);

-- Keep legacy version numbers and every submission link. The latest snapshot of an
-- already published assignment remains its visible version until republished.
UPDATE "Assignment" a SET "publishedVersionId" = v.id
FROM (SELECT DISTINCT ON ("assignmentId") id, "assignmentId"
      FROM "AssignmentVersion" ORDER BY "assignmentId", number DESC) v
WHERE a.id = v."assignmentId" AND a.published = true;
UPDATE "AssignmentVersion" v SET "publishedAt" = v."createdAt"
FROM "Assignment" a WHERE a."publishedVersionId" = v.id;
CREATE INDEX "Assignment_publishedVersionId_idx" ON "Assignment"("publishedVersionId");
