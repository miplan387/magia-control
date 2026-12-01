-- Migración controlada: Roles institution y guardian + tabla verificada GuardianStudentLink
ALTER TYPE "Role" ADD VALUE IF NOT EXISTS 'institution';
ALTER TYPE "Role" ADD VALUE IF NOT EXISTS 'guardian';

CREATE TABLE IF NOT EXISTS "GuardianStudentLink" (
    "id" TEXT NOT NULL,
    "guardianId" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "relationship" TEXT NOT NULL DEFAULT 'Representante',
    "verified" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "GuardianStudentLink_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "GuardianStudentLink_guardianId_studentId_key" ON "GuardianStudentLink"("guardianId", "studentId");
CREATE INDEX IF NOT EXISTS "GuardianStudentLink_guardianId_idx" ON "GuardianStudentLink"("guardianId");
CREATE INDEX IF NOT EXISTS "GuardianStudentLink_studentId_idx" ON "GuardianStudentLink"("studentId");

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'GuardianStudentLink_guardianId_fkey') THEN
        ALTER TABLE "GuardianStudentLink"
        ADD CONSTRAINT "GuardianStudentLink_guardianId_fkey"
        FOREIGN KEY ("guardianId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'GuardianStudentLink_studentId_fkey') THEN
        ALTER TABLE "GuardianStudentLink"
        ADD CONSTRAINT "GuardianStudentLink_studentId_fkey"
        FOREIGN KEY ("studentId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;
END $$;
