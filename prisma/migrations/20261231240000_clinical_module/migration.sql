CREATE TYPE "VisitStatus" AS ENUM ('DRAFT', 'FINALIZED');
CREATE TYPE "VaccinePlanStatus" AS ENUM ('PROPOSED', 'APPROVED', 'DONE', 'CANCELLED');
CREATE TYPE "PreventiveKind" AS ENUM ('DEWORMING', 'PERIODIC', 'ANTIPARASITIC');
CREATE TYPE "ChargeKind" AS ENUM ('SERVICE', 'PRODUCT');
CREATE TYPE "PrescriptionStatus" AS ENUM ('DRAFT', 'ISSUED');

ALTER TABLE "Visit"
  ADD COLUMN "visitType" TEXT NOT NULL DEFAULT 'Konsultë',
  ADD COLUMN "anamnesis" TEXT NOT NULL DEFAULT '',
  ADD COLUMN "preliminaryDiagnosis" TEXT NOT NULL DEFAULT '',
  ADD COLUMN "recommendations" TEXT NOT NULL DEFAULT '',
  ADD COLUMN "medicationsNote" TEXT NOT NULL DEFAULT '',
  ADD COLUMN "physicalExam" TEXT NOT NULL DEFAULT '',
  ADD COLUMN "clinicalFindings" TEXT NOT NULL DEFAULT '',
  ADD COLUMN "soapSubjective" TEXT NOT NULL DEFAULT '',
  ADD COLUMN "soapObjective" TEXT NOT NULL DEFAULT '',
  ADD COLUMN "soapAssessment" TEXT NOT NULL DEFAULT '',
  ADD COLUMN "soapPlan" TEXT NOT NULL DEFAULT '',
  ADD COLUMN "temperatureC" DECIMAL(4,1),
  ADD COLUMN "heartRate" INTEGER,
  ADD COLUMN "respiratoryRate" INTEGER,
  ADD COLUMN "nextCheckAt" TIMESTAMP(3),
  ADD COLUMN "status" "VisitStatus" NOT NULL DEFAULT 'FINALIZED',
  ADD COLUMN "finalizedAt" TIMESTAMP(3),
  ADD COLUMN "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

UPDATE "Visit" SET "finalizedAt" = "visitedAt" WHERE "status" = 'FINALIZED' AND "finalizedAt" IS NULL;

ALTER TABLE "ClinicalDocument"
  ADD COLUMN "visitId" TEXT,
  ADD COLUMN "vaccinationId" TEXT;

CREATE INDEX "ClinicalDocument_visitId_idx" ON "ClinicalDocument"("visitId");

CREATE TABLE "VisitAddendum" (
  "id" TEXT NOT NULL,
  "clinicId" TEXT NOT NULL,
  "visitId" TEXT NOT NULL,
  "authorId" TEXT NOT NULL,
  "body" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "VisitAddendum_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "VaccineProtocol" (
  "id" TEXT NOT NULL,
  "clinicId" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "species" "Species" NOT NULL,
  "approvedAt" TIMESTAMP(3),
  "approvedById" TEXT,
  "active" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "VaccineProtocol_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "VaccineProtocolDose" (
  "id" TEXT NOT NULL,
  "protocolId" TEXT NOT NULL,
  "vaccineType" TEXT NOT NULL,
  "sequence" INTEGER NOT NULL,
  "ageWeeks" INTEGER,
  "intervalDays" INTEGER,
  CONSTRAINT "VaccineProtocolDose_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "Vaccination" (
  "id" TEXT NOT NULL,
  "clinicId" TEXT NOT NULL,
  "patientId" TEXT NOT NULL,
  "visitId" TEXT,
  "vetId" TEXT NOT NULL,
  "vaccineType" TEXT NOT NULL,
  "manufacturer" TEXT NOT NULL,
  "lotNumber" TEXT NOT NULL,
  "administeredAt" TIMESTAMP(3) NOT NULL,
  "nextDoseAt" TIMESTAMP(3),
  "expiresAt" TIMESTAMP(3),
  "notes" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "Vaccination_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "VaccinePlanItem" (
  "id" TEXT NOT NULL,
  "clinicId" TEXT NOT NULL,
  "patientId" TEXT NOT NULL,
  "protocolId" TEXT,
  "vaccineType" TEXT NOT NULL,
  "dueAt" TIMESTAMP(3) NOT NULL,
  "status" "VaccinePlanStatus" NOT NULL DEFAULT 'PROPOSED',
  "approvedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "VaccinePlanItem_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "Prescription" (
  "id" TEXT NOT NULL,
  "clinicId" TEXT NOT NULL,
  "patientId" TEXT NOT NULL,
  "visitId" TEXT,
  "vetId" TEXT NOT NULL,
  "status" "PrescriptionStatus" NOT NULL DEFAULT 'DRAFT',
  "notes" TEXT,
  "issuedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "Prescription_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "PrescriptionItem" (
  "id" TEXT NOT NULL,
  "prescriptionId" TEXT NOT NULL,
  "medication" TEXT NOT NULL,
  "dose" TEXT NOT NULL,
  "form" TEXT NOT NULL,
  "frequency" TEXT NOT NULL,
  "duration" TEXT NOT NULL,
  "instructions" TEXT NOT NULL,
  CONSTRAINT "PrescriptionItem_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "PreventiveCare" (
  "id" TEXT NOT NULL,
  "clinicId" TEXT NOT NULL,
  "patientId" TEXT NOT NULL,
  "visitId" TEXT,
  "vetId" TEXT NOT NULL,
  "kind" "PreventiveKind" NOT NULL,
  "product" TEXT NOT NULL,
  "dose" TEXT NOT NULL,
  "givenAt" TIMESTAMP(3) NOT NULL,
  "nextDueAt" TIMESTAMP(3),
  "notes" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "PreventiveCare_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "InventoryItem" (
  "id" TEXT NOT NULL,
  "clinicId" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "unit" TEXT NOT NULL DEFAULT 'copë',
  "quantity" DECIMAL(12,2) NOT NULL,
  "priceAll" DECIMAL(12,2) NOT NULL,
  "active" BOOLEAN NOT NULL DEFAULT true,
  CONSTRAINT "InventoryItem_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "VisitCharge" (
  "id" TEXT NOT NULL,
  "clinicId" TEXT NOT NULL,
  "visitId" TEXT NOT NULL,
  "patientId" TEXT NOT NULL,
  "kind" "ChargeKind" NOT NULL,
  "description" TEXT NOT NULL,
  "quantity" DECIMAL(12,2) NOT NULL,
  "unitPrice" DECIMAL(12,2) NOT NULL,
  "serviceId" TEXT,
  "inventoryItemId" TEXT,
  "invoiceId" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "VisitCharge_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "VisitAddendum_visitId_createdAt_idx" ON "VisitAddendum"("visitId", "createdAt");
CREATE INDEX "VaccineProtocol_clinicId_species_idx" ON "VaccineProtocol"("clinicId", "species");
CREATE INDEX "VaccineProtocolDose_protocolId_sequence_idx" ON "VaccineProtocolDose"("protocolId", "sequence");
CREATE INDEX "Vaccination_clinicId_nextDoseAt_idx" ON "Vaccination"("clinicId", "nextDoseAt");
CREATE INDEX "Vaccination_patientId_administeredAt_idx" ON "Vaccination"("patientId", "administeredAt");
CREATE INDEX "VaccinePlanItem_clinicId_status_dueAt_idx" ON "VaccinePlanItem"("clinicId", "status", "dueAt");
CREATE INDEX "VaccinePlanItem_patientId_idx" ON "VaccinePlanItem"("patientId");
CREATE INDEX "Prescription_clinicId_createdAt_idx" ON "Prescription"("clinicId", "createdAt");
CREATE INDEX "Prescription_patientId_idx" ON "Prescription"("patientId");
CREATE INDEX "PrescriptionItem_prescriptionId_idx" ON "PrescriptionItem"("prescriptionId");
CREATE INDEX "PreventiveCare_clinicId_kind_nextDueAt_idx" ON "PreventiveCare"("clinicId", "kind", "nextDueAt");
CREATE INDEX "PreventiveCare_patientId_idx" ON "PreventiveCare"("patientId");
CREATE INDEX "InventoryItem_clinicId_name_idx" ON "InventoryItem"("clinicId", "name");
CREATE INDEX "VisitCharge_visitId_idx" ON "VisitCharge"("visitId");
CREATE INDEX "VisitCharge_clinicId_invoiceId_idx" ON "VisitCharge"("clinicId", "invoiceId");

ALTER TABLE "ClinicalDocument" ADD CONSTRAINT "ClinicalDocument_visitId_fkey" FOREIGN KEY ("visitId") REFERENCES "Visit"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "ClinicalDocument" ADD CONSTRAINT "ClinicalDocument_vaccinationId_fkey" FOREIGN KEY ("vaccinationId") REFERENCES "Vaccination"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "VisitAddendum" ADD CONSTRAINT "VisitAddendum_visitId_fkey" FOREIGN KEY ("visitId") REFERENCES "Visit"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "VaccineProtocol" ADD CONSTRAINT "VaccineProtocol_clinicId_fkey" FOREIGN KEY ("clinicId") REFERENCES "Clinic"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "VaccineProtocol" ADD CONSTRAINT "VaccineProtocol_approvedById_fkey" FOREIGN KEY ("approvedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "VaccineProtocolDose" ADD CONSTRAINT "VaccineProtocolDose_protocolId_fkey" FOREIGN KEY ("protocolId") REFERENCES "VaccineProtocol"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Vaccination" ADD CONSTRAINT "Vaccination_clinicId_fkey" FOREIGN KEY ("clinicId") REFERENCES "Clinic"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Vaccination" ADD CONSTRAINT "Vaccination_patientId_fkey" FOREIGN KEY ("patientId") REFERENCES "Patient"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Vaccination" ADD CONSTRAINT "Vaccination_visitId_fkey" FOREIGN KEY ("visitId") REFERENCES "Visit"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "Vaccination" ADD CONSTRAINT "Vaccination_vetId_fkey" FOREIGN KEY ("vetId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "VaccinePlanItem" ADD CONSTRAINT "VaccinePlanItem_clinicId_fkey" FOREIGN KEY ("clinicId") REFERENCES "Clinic"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "VaccinePlanItem" ADD CONSTRAINT "VaccinePlanItem_patientId_fkey" FOREIGN KEY ("patientId") REFERENCES "Patient"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "VaccinePlanItem" ADD CONSTRAINT "VaccinePlanItem_protocolId_fkey" FOREIGN KEY ("protocolId") REFERENCES "VaccineProtocol"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "Prescription" ADD CONSTRAINT "Prescription_clinicId_fkey" FOREIGN KEY ("clinicId") REFERENCES "Clinic"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Prescription" ADD CONSTRAINT "Prescription_patientId_fkey" FOREIGN KEY ("patientId") REFERENCES "Patient"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Prescription" ADD CONSTRAINT "Prescription_visitId_fkey" FOREIGN KEY ("visitId") REFERENCES "Visit"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "Prescription" ADD CONSTRAINT "Prescription_vetId_fkey" FOREIGN KEY ("vetId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "PrescriptionItem" ADD CONSTRAINT "PrescriptionItem_prescriptionId_fkey" FOREIGN KEY ("prescriptionId") REFERENCES "Prescription"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "PreventiveCare" ADD CONSTRAINT "PreventiveCare_clinicId_fkey" FOREIGN KEY ("clinicId") REFERENCES "Clinic"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "PreventiveCare" ADD CONSTRAINT "PreventiveCare_patientId_fkey" FOREIGN KEY ("patientId") REFERENCES "Patient"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "PreventiveCare" ADD CONSTRAINT "PreventiveCare_visitId_fkey" FOREIGN KEY ("visitId") REFERENCES "Visit"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "PreventiveCare" ADD CONSTRAINT "PreventiveCare_vetId_fkey" FOREIGN KEY ("vetId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "InventoryItem" ADD CONSTRAINT "InventoryItem_clinicId_fkey" FOREIGN KEY ("clinicId") REFERENCES "Clinic"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "VisitCharge" ADD CONSTRAINT "VisitCharge_clinicId_fkey" FOREIGN KEY ("clinicId") REFERENCES "Clinic"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "VisitCharge" ADD CONSTRAINT "VisitCharge_visitId_fkey" FOREIGN KEY ("visitId") REFERENCES "Visit"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "VisitCharge" ADD CONSTRAINT "VisitCharge_patientId_fkey" FOREIGN KEY ("patientId") REFERENCES "Patient"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "VisitCharge" ADD CONSTRAINT "VisitCharge_inventoryItemId_fkey" FOREIGN KEY ("inventoryItemId") REFERENCES "InventoryItem"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "VisitCharge" ADD CONSTRAINT "VisitCharge_invoiceId_fkey" FOREIGN KEY ("invoiceId") REFERENCES "Invoice"("id") ON DELETE SET NULL ON UPDATE CASCADE;
