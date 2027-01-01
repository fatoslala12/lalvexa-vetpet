ALTER TABLE "Clinic" ADD COLUMN "active" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "Clinic" ADD COLUMN "modules" JSONB;

CREATE TABLE "PlanDefinition" (
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "maxUsers" INTEGER NOT NULL,
    "maxBranches" INTEGER NOT NULL,
    "storageMb" INTEGER NOT NULL,
    "modules" JSONB NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PlanDefinition_pkey" PRIMARY KEY ("code")
);

INSERT INTO "PlanDefinition" ("code", "name", "maxUsers", "maxBranches", "storageMb", "modules", "updatedAt") VALUES
('basic', 'Basic', 8, 1, 1024, '["appointments","patients","clients","invoices"]', CURRENT_TIMESTAMP),
('professional', 'Professional', 25, 3, 5120, '["appointments","patients","clients","clinical","lab","pharmacy","invoices","reports"]', CURRENT_TIMESTAMP),
('enterprise', 'Enterprise', 80, 12, 20480, '["appointments","patients","clients","clinical","lab","pharmacy","invoices","reports","petshop","portal"]', CURRENT_TIMESTAMP);

UPDATE "Clinic" SET "modules" = '["appointments","patients","clients","clinical","lab","pharmacy","invoices","reports","petshop","portal"]';
