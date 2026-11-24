CREATE TABLE "ClassInvitation" (
    "id" TEXT NOT NULL,
    "classroomId" TEXT NOT NULL,
    "codeHash" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "acceptedAt" TIMESTAMP(3),
    "acceptedById" TEXT,
    "revokedAt" TIMESTAMP(3),
    CONSTRAINT "ClassInvitation_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "ClassInvitation_codeHash_key" ON "ClassInvitation"("codeHash");
CREATE INDEX "ClassInvitation_classroomId_createdAt_idx" ON "ClassInvitation"("classroomId", "createdAt");
ALTER TABLE "ClassInvitation" ADD CONSTRAINT "ClassInvitation_classroomId_fkey" FOREIGN KEY ("classroomId") REFERENCES "Classroom"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ClassInvitation" ADD CONSTRAINT "ClassInvitation_acceptedById_fkey" FOREIGN KEY ("acceptedById") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;
