-- CreateEnums safely
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'SalaryPayer') THEN
    CREATE TYPE "SalaryPayer" AS ENUM ('DIGITALGHURU', 'FRANCHISE');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'SalaryType') THEN
    CREATE TYPE "SalaryType" AS ENUM ('MONTHLY');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'PayrollStatus') THEN
    CREATE TYPE "PayrollStatus" AS ENUM ('DRAFT', 'PENDING_APPROVAL', 'APPROVED', 'PARTIALLY_PAID', 'PAID', 'CANCELLED');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'PayrollPaymentStatus') THEN
    CREATE TYPE "PayrollPaymentStatus" AS ENUM ('UNPAID', 'PARTIALLY_PAID', 'PAID');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'PayrollAdjustmentType') THEN
    CREATE TYPE "PayrollAdjustmentType" AS ENUM ('ADDITION', 'DEDUCTION');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'PayrollAdjustmentCategory') THEN
    CREATE TYPE "PayrollAdjustmentCategory" AS ENUM ('BONUS', 'INCENTIVE', 'OVERTIME', 'ATTENDANCE_ADJUSTMENT', 'UNPAID_LEAVE', 'ADVANCE_RECOVERY', 'OTHER');
  END IF;
END $$;

-- CreateTable
CREATE TABLE IF NOT EXISTS "TrainerSalaryAssignment" (
    "id" TEXT NOT NULL,
    "staffProfileId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "employeeCode" TEXT,
    "franchiseId" TEXT,
    "instituteId" TEXT NOT NULL,
    "salaryPayer" "SalaryPayer" NOT NULL DEFAULT 'FRANCHISE',
    "salaryType" "SalaryType" NOT NULL DEFAULT 'MONTHLY',
    "basicSalary" DECIMAL(12,2) NOT NULL,
    "allowances" DECIMAL(12,2) NOT NULL DEFAULT 0.00,
    "fixedDeductions" DECIMAL(12,2) NOT NULL DEFAULT 0.00,
    "effectiveFrom" DATE NOT NULL,
    "effectiveUntil" DATE,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "remarks" TEXT,
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TrainerSalaryAssignment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "PayrollRecord" (
    "id" TEXT NOT NULL,
    "payslipNumber" TEXT NOT NULL,
    "staffProfileId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "salaryAssignmentId" TEXT NOT NULL,
    "franchiseId" TEXT,
    "instituteId" TEXT NOT NULL,
    "salaryMonth" INTEGER NOT NULL,
    "salaryYear" INTEGER NOT NULL,
    "salaryPayer" "SalaryPayer" NOT NULL,
    "salaryType" "SalaryType" NOT NULL DEFAULT 'MONTHLY',
    "basicSalary" DECIMAL(12,2) NOT NULL,
    "allowances" DECIMAL(12,2) NOT NULL DEFAULT 0.00,
    "bonusAdditions" DECIMAL(12,2) NOT NULL DEFAULT 0.00,
    "fixedDeductions" DECIMAL(12,2) NOT NULL DEFAULT 0.00,
    "manualDeductions" DECIMAL(12,2) NOT NULL DEFAULT 0.00,
    "grossSalary" DECIMAL(12,2) NOT NULL,
    "totalDeductions" DECIMAL(12,2) NOT NULL,
    "netPayable" DECIMAL(12,2) NOT NULL,
    "amountPaid" DECIMAL(12,2) NOT NULL DEFAULT 0.00,
    "remainingBalance" DECIMAL(12,2) NOT NULL,
    "status" "PayrollStatus" NOT NULL DEFAULT 'DRAFT',
    "paymentStatus" "PayrollPaymentStatus" NOT NULL DEFAULT 'UNPAID',
    "remarks" TEXT,
    "createdById" TEXT,
    "approvedById" TEXT,
    "approvedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PayrollRecord_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "PayrollAdjustment" (
    "id" TEXT NOT NULL,
    "payrollRecordId" TEXT NOT NULL,
    "type" "PayrollAdjustmentType" NOT NULL,
    "category" "PayrollAdjustmentCategory" NOT NULL,
    "amount" DECIMAL(12,2) NOT NULL,
    "remarks" TEXT NOT NULL,
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PayrollAdjustment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "SalaryPayment" (
    "id" TEXT NOT NULL,
    "paymentNumber" TEXT NOT NULL,
    "payrollRecordId" TEXT NOT NULL,
    "amount" DECIMAL(12,2) NOT NULL,
    "paymentDate" TIMESTAMP(3) NOT NULL,
    "paymentMethod" "PaymentMethod" NOT NULL,
    "referenceNumber" TEXT,
    "notes" TEXT,
    "recordedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SalaryPayment_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX IF NOT EXISTS "TrainerSalaryAssignment_staffProfileId_isActive_idx" ON "TrainerSalaryAssignment"("staffProfileId", "isActive");
CREATE INDEX IF NOT EXISTS "TrainerSalaryAssignment_franchiseId_idx" ON "TrainerSalaryAssignment"("franchiseId");
CREATE INDEX IF NOT EXISTS "TrainerSalaryAssignment_instituteId_idx" ON "TrainerSalaryAssignment"("instituteId");
CREATE INDEX IF NOT EXISTS "TrainerSalaryAssignment_salaryPayer_idx" ON "TrainerSalaryAssignment"("salaryPayer");

CREATE UNIQUE INDEX IF NOT EXISTS "PayrollRecord_payslipNumber_key" ON "PayrollRecord"("payslipNumber");
CREATE INDEX IF NOT EXISTS "PayrollRecord_franchiseId_salaryYear_salaryMonth_idx" ON "PayrollRecord"("franchiseId", "salaryYear", "salaryMonth");
CREATE INDEX IF NOT EXISTS "PayrollRecord_instituteId_salaryYear_salaryMonth_idx" ON "PayrollRecord"("instituteId", "salaryYear", "salaryMonth");
CREATE INDEX IF NOT EXISTS "PayrollRecord_status_idx" ON "PayrollRecord"("status");
CREATE INDEX IF NOT EXISTS "PayrollRecord_paymentStatus_idx" ON "PayrollRecord"("paymentStatus");
CREATE INDEX IF NOT EXISTS "PayrollRecord_salaryPayer_idx" ON "PayrollRecord"("salaryPayer");
CREATE UNIQUE INDEX IF NOT EXISTS "PayrollRecord_staffProfileId_salaryMonth_salaryYear_salaryA_key" ON "PayrollRecord"("staffProfileId", "salaryMonth", "salaryYear", "salaryAssignmentId");

CREATE INDEX IF NOT EXISTS "PayrollAdjustment_payrollRecordId_idx" ON "PayrollAdjustment"("payrollRecordId");

CREATE UNIQUE INDEX IF NOT EXISTS "SalaryPayment_paymentNumber_key" ON "SalaryPayment"("paymentNumber");
CREATE INDEX IF NOT EXISTS "SalaryPayment_payrollRecordId_idx" ON "SalaryPayment"("payrollRecordId");
CREATE INDEX IF NOT EXISTS "SalaryPayment_paymentDate_idx" ON "SalaryPayment"("paymentDate");

-- AddForeignKey
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'TrainerSalaryAssignment_staffProfileId_fkey') THEN
    ALTER TABLE "TrainerSalaryAssignment" ADD CONSTRAINT "TrainerSalaryAssignment_staffProfileId_fkey" FOREIGN KEY ("staffProfileId") REFERENCES "StaffProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'TrainerSalaryAssignment_userId_fkey') THEN
    ALTER TABLE "TrainerSalaryAssignment" ADD CONSTRAINT "TrainerSalaryAssignment_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'TrainerSalaryAssignment_franchiseId_fkey') THEN
    ALTER TABLE "TrainerSalaryAssignment" ADD CONSTRAINT "TrainerSalaryAssignment_franchiseId_fkey" FOREIGN KEY ("franchiseId") REFERENCES "Franchise"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'TrainerSalaryAssignment_instituteId_fkey') THEN
    ALTER TABLE "TrainerSalaryAssignment" ADD CONSTRAINT "TrainerSalaryAssignment_instituteId_fkey" FOREIGN KEY ("instituteId") REFERENCES "Institute"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'TrainerSalaryAssignment_createdById_fkey') THEN
    ALTER TABLE "TrainerSalaryAssignment" ADD CONSTRAINT "TrainerSalaryAssignment_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'PayrollRecord_staffProfileId_fkey') THEN
    ALTER TABLE "PayrollRecord" ADD CONSTRAINT "PayrollRecord_staffProfileId_fkey" FOREIGN KEY ("staffProfileId") REFERENCES "StaffProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'PayrollRecord_userId_fkey') THEN
    ALTER TABLE "PayrollRecord" ADD CONSTRAINT "PayrollRecord_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'PayrollRecord_salaryAssignmentId_fkey') THEN
    ALTER TABLE "PayrollRecord" ADD CONSTRAINT "PayrollRecord_salaryAssignmentId_fkey" FOREIGN KEY ("salaryAssignmentId") REFERENCES "TrainerSalaryAssignment"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'PayrollRecord_franchiseId_fkey') THEN
    ALTER TABLE "PayrollRecord" ADD CONSTRAINT "PayrollRecord_franchiseId_fkey" FOREIGN KEY ("franchiseId") REFERENCES "Franchise"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'PayrollRecord_instituteId_fkey') THEN
    ALTER TABLE "PayrollRecord" ADD CONSTRAINT "PayrollRecord_instituteId_fkey" FOREIGN KEY ("instituteId") REFERENCES "Institute"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'PayrollRecord_createdById_fkey') THEN
    ALTER TABLE "PayrollRecord" ADD CONSTRAINT "PayrollRecord_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'PayrollRecord_approvedById_fkey') THEN
    ALTER TABLE "PayrollRecord" ADD CONSTRAINT "PayrollRecord_approvedById_fkey" FOREIGN KEY ("approvedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'PayrollAdjustment_payrollRecordId_fkey') THEN
    ALTER TABLE "PayrollAdjustment" ADD CONSTRAINT "PayrollAdjustment_payrollRecordId_fkey" FOREIGN KEY ("payrollRecordId") REFERENCES "PayrollRecord"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'PayrollAdjustment_createdById_fkey') THEN
    ALTER TABLE "PayrollAdjustment" ADD CONSTRAINT "PayrollAdjustment_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'SalaryPayment_payrollRecordId_fkey') THEN
    ALTER TABLE "SalaryPayment" ADD CONSTRAINT "SalaryPayment_payrollRecordId_fkey" FOREIGN KEY ("payrollRecordId") REFERENCES "PayrollRecord"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'SalaryPayment_recordedById_fkey') THEN
    ALTER TABLE "SalaryPayment" ADD CONSTRAINT "SalaryPayment_recordedById_fkey" FOREIGN KEY ("recordedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;
