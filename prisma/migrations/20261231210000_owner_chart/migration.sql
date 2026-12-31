ALTER TYPE "Species" ADD VALUE IF NOT EXISTS 'HORSE';
ALTER TYPE "Species" ADD VALUE IF NOT EXISTS 'EXOTIC';

CREATE TYPE "Sterilization" AS ENUM ('INTACT', 'STERILIZED', 'UNKNOWN');
CREATE TYPE "RecordKind" AS ENUM ('VISIT', 'VACCINE', 'TREATMENT', 'PRESCRIPTION', 'LAB', 'SURGERY', 'NOTE');

ALTER TABLE "Client"
  ADD COLUMN "firstName" TEXT NOT NULL DEFAULT '',
  ADD COLUMN "lastName" TEXT NOT NULL DEFAULT '',
  ADD COLUMN "altContactName" TEXT,
  ADD COLUMN "altContactPhone" TEXT,
  ADD COLUMN "preferEmail" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN "preferSms" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "preferCall" BOOLEAN NOT NULL DEFAULT true;

UPDATE "Client"
SET
  "firstName" = split_part("fullName", ' ', 1),
  "lastName" = NULLIF(substr("fullName", length(split_part("fullName", ' ', 1)) + 2), '');

UPDATE "Client" SET "lastName" = '' WHERE "lastName" IS NULL;

ALTER TABLE "Patient"
  ADD COLUMN "primaryVetId" TEXT,
  ADD COLUMN "patientCode" TEXT,
  ADD COLUMN "qrToken" TEXT,
  ADD COLUMN "speciesName" TEXT,
  ADD COLUMN "approximateAge" TEXT,
  ADD COLUMN "passportNumber" TEXT,
  ADD COLUMN "sterilization" "Sterilization" NOT NULL DEFAULT 'UNKNOWN',
  ADD COLUMN "chronicConditions" TEXT,
  ADD COLUMN "photoPath" TEXT,
  ADD COLUMN "sharePublicName" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN "sharePublicSpecies" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN "sharePublicVaccines" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "sharePublicContact" BOOLEAN NOT NULL DEFAULT false;

UPDATE "Patient"
SET
  "patientCode" = 'VP-' || upper("id"),
  "qrToken" = md5("id" || clock_timestamp()::text || random()::text);

ALTER TABLE "Patient" ALTER COLUMN "patientCode" SET NOT NULL;
ALTER TABLE "Patient" ALTER COLUMN "qrToken" SET NOT NULL;

CREATE UNIQUE INDEX "Patient_patientCode_key" ON "Patient"("patientCode");
CREATE UNIQUE INDEX "Patient_qrToken_key" ON "Patient"("qrToken");
CREATE INDEX "Patient_clinicId_microchip_idx" ON "Patient"("clinicId", "microchip");
CREATE INDEX "Client_clinicId_phone_idx" ON "Client"("clinicId", "phone");

ALTER TABLE "Patient" ADD CONSTRAINT "Patient_primaryVetId_fkey" FOREIGN KEY ("primaryVetId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE TABLE "ClinicSpecies" (
  "id" TEXT NOT NULL,
  "clinicId" TEXT NOT NULL,
  "code" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "active" BOOLEAN NOT NULL DEFAULT true,
  CONSTRAINT "ClinicSpecies_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "WeightEntry" (
  "id" TEXT NOT NULL,
  "clinicId" TEXT NOT NULL,
  "patientId" TEXT NOT NULL,
  "authorId" TEXT,
  "weightKg" DECIMAL(6,2) NOT NULL,
  "measuredAt" TIMESTAMP(3) NOT NULL,
  "note" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "WeightEntry_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "MedicalRecord" (
  "id" TEXT NOT NULL,
  "clinicId" TEXT NOT NULL,
  "patientId" TEXT NOT NULL,
  "authorId" TEXT NOT NULL,
  "kind" "RecordKind" NOT NULL,
  "title" TEXT NOT NULL,
  "body" TEXT NOT NULL,
  "occurredAt" TIMESTAMP(3) NOT NULL,
  "version" INTEGER NOT NULL DEFAULT 1,
  "deletedAt" TIMESTAMP(3),
  "deletedById" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "MedicalRecord_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "MedicalRecordVersion" (
  "id" TEXT NOT NULL,
  "recordId" TEXT NOT NULL,
  "version" INTEGER NOT NULL,
  "authorId" TEXT NOT NULL,
  "snapshot" JSONB NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "MedicalRecordVersion_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "ClinicalDocument" (
  "id" TEXT NOT NULL,
  "clinicId" TEXT NOT NULL,
  "clientId" TEXT,
  "patientId" TEXT,
  "uploadedBy" TEXT,
  "kind" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "fileName" TEXT NOT NULL,
  "mimeType" TEXT NOT NULL,
  "deletedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ClinicalDocument_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "Consent" (
  "id" TEXT NOT NULL,
  "clinicId" TEXT NOT NULL,
  "clientId" TEXT NOT NULL,
  "kind" TEXT NOT NULL,
  "granted" BOOLEAN NOT NULL,
  "signedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "notes" TEXT,
  CONSTRAINT "Consent_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "ClinicSpecies_clinicId_code_key" ON "ClinicSpecies"("clinicId", "code");
CREATE INDEX "WeightEntry_patientId_measuredAt_idx" ON "WeightEntry"("patientId", "measuredAt");
CREATE INDEX "MedicalRecord_clinicId_patientId_occurredAt_idx" ON "MedicalRecord"("clinicId", "patientId", "occurredAt");
CREATE INDEX "MedicalRecord_patientId_kind_idx" ON "MedicalRecord"("patientId", "kind");
CREATE UNIQUE INDEX "MedicalRecordVersion_recordId_version_key" ON "MedicalRecordVersion"("recordId", "version");
CREATE INDEX "ClinicalDocument_clinicId_patientId_idx" ON "ClinicalDocument"("clinicId", "patientId");
CREATE INDEX "ClinicalDocument_clientId_idx" ON "ClinicalDocument"("clientId");
CREATE INDEX "Consent_clientId_idx" ON "Consent"("clientId");

ALTER TABLE "ClinicSpecies" ADD CONSTRAINT "ClinicSpecies_clinicId_fkey" FOREIGN KEY ("clinicId") REFERENCES "Clinic"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "WeightEntry" ADD CONSTRAINT "WeightEntry_patientId_fkey" FOREIGN KEY ("patientId") REFERENCES "Patient"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "MedicalRecord" ADD CONSTRAINT "MedicalRecord_clinicId_fkey" FOREIGN KEY ("clinicId") REFERENCES "Clinic"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "MedicalRecord" ADD CONSTRAINT "MedicalRecord_patientId_fkey" FOREIGN KEY ("patientId") REFERENCES "Patient"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "MedicalRecordVersion" ADD CONSTRAINT "MedicalRecordVersion_recordId_fkey" FOREIGN KEY ("recordId") REFERENCES "MedicalRecord"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ClinicalDocument" ADD CONSTRAINT "ClinicalDocument_clinicId_fkey" FOREIGN KEY ("clinicId") REFERENCES "Clinic"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ClinicalDocument" ADD CONSTRAINT "ClinicalDocument_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "Client"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ClinicalDocument" ADD CONSTRAINT "ClinicalDocument_patientId_fkey" FOREIGN KEY ("patientId") REFERENCES "Patient"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Consent" ADD CONSTRAINT "Consent_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "Client"("id") ON DELETE CASCADE ON UPDATE CASCADE;

INSERT INTO "WeightEntry" ("id", "clinicId", "patientId", "weightKg", "measuredAt")
SELECT 'w_' || "id", "clinicId", "id", "weightKg", COALESCE("updatedAt", CURRENT_TIMESTAMP)
FROM "Patient"
WHERE "weightKg" IS NOT NULL;
