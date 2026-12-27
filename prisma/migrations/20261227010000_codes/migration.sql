CREATE SEQUENCE rh_customer_seq;
CREATE SEQUENCE rh_unit_seq;
ALTER TABLE "Customer" ADD COLUMN "code" TEXT NOT NULL DEFAULT ('C-' || nextval('rh_customer_seq')::text);
CREATE UNIQUE INDEX "Customer_code_key" ON "Customer"("code");
ALTER TABLE "Property" ADD COLUMN "areaPoint" TEXT;
CREATE FUNCTION rh_assign_unit() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF coalesce(trim(NEW.reference),'')='' THEN
   LOOP
     NEW.reference := 'U-' || nextval('rh_unit_seq')::text;
     EXIT WHEN NOT EXISTS (SELECT FROM "Property" WHERE "organizationId"=NEW."organizationId" AND reference=NEW.reference);
   END LOOP;
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER rh_unit_code BEFORE INSERT ON "Property" FOR EACH ROW EXECUTE FUNCTION rh_assign_unit();
