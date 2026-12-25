-- Additive changes only. No existing properties are made public automatically.
ALTER TABLE "Property" ADD COLUMN "published" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN "publicDescription" TEXT;
ALTER TABLE "Customer" ADD COLUMN "preferredDistrict" TEXT,
ADD COLUMN "areaMin" DECIMAL(10,2),
ADD COLUMN "bathroomsMin" INTEGER;
CREATE TABLE "WebsiteLead" (
  "id" TEXT NOT NULL, "organizationId" TEXT NOT NULL, "propertyId" TEXT, "customerId" TEXT,
  "kind" TEXT NOT NULL, "status" TEXT NOT NULL DEFAULT 'NEW', "name" TEXT NOT NULL, "phone" TEXT NOT NULL, "email" TEXT,
  "transactionType" "TransactionType", "preferredType" "PropertyType", "city" TEXT, "district" TEXT,
  "budgetMax" DECIMAL(14,2), "bedroomsMin" INTEGER, "areaMin" DECIMAL(10,2), "message" TEXT,
  "whatsappConsent" BOOLEAN NOT NULL DEFAULT false,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "WebsiteLead_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "WebsiteLead_organizationId_status_createdAt_idx" ON "WebsiteLead"("organizationId","status","createdAt");
CREATE INDEX "WebsiteLead_organizationId_phone_idx" ON "WebsiteLead"("organizationId","phone");
ALTER TABLE "WebsiteLead" ADD CONSTRAINT "WebsiteLead_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "WebsiteLead" ADD CONSTRAINT "WebsiteLead_propertyId_fkey" FOREIGN KEY ("propertyId") REFERENCES "Property"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "WebsiteLead" ADD CONSTRAINT "WebsiteLead_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE SET NULL ON UPDATE CASCADE;
CREATE TABLE "CustomerPropertyLink" (
  "id" TEXT NOT NULL, "organizationId" TEXT NOT NULL, "customerId" TEXT NOT NULL, "propertyId" TEXT NOT NULL,
  "stage" TEXT NOT NULL DEFAULT 'INTERESTED', "source" TEXT NOT NULL DEFAULT 'CRM',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "CustomerPropertyLink_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "CustomerPropertyLink_organizationId_customerId_propertyId_key" ON "CustomerPropertyLink"("organizationId","customerId","propertyId");
CREATE INDEX "CustomerPropertyLink_organizationId_stage_idx" ON "CustomerPropertyLink"("organizationId","stage");
ALTER TABLE "CustomerPropertyLink" ADD CONSTRAINT "CustomerPropertyLink_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "CustomerPropertyLink" ADD CONSTRAINT "CustomerPropertyLink_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "CustomerPropertyLink" ADD CONSTRAINT "CustomerPropertyLink_propertyId_fkey" FOREIGN KEY ("propertyId") REFERENCES "Property"("id") ON DELETE CASCADE ON UPDATE CASCADE;
