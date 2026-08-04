CREATE TYPE "public"."capture_extraction_status" AS ENUM('not_attempted', 'available', 'failed', 'unavailable');--> statement-breakpoint
ALTER TYPE "public"."capture_type" ADD VALUE 'shared';--> statement-breakpoint
ALTER TABLE "captures" ADD COLUMN "attachment" jsonb;--> statement-breakpoint
ALTER TABLE "captures" ADD COLUMN "extraction_status" "capture_extraction_status" DEFAULT 'not_attempted' NOT NULL;