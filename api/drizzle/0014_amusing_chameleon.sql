ALTER TABLE "decisions" ADD COLUMN "source_note_id" uuid;--> statement-breakpoint
ALTER TABLE "notes" ADD COLUMN "source_note_id" uuid;--> statement-breakpoint
ALTER TABLE "notes" ADD COLUMN "content_blocks" jsonb DEFAULT '[]'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "projects" ADD COLUMN "source_note_id" uuid;--> statement-breakpoint
ALTER TABLE "source_records" ADD COLUMN "note_id" uuid;--> statement-breakpoint
ALTER TABLE "source_records" ADD COLUMN "integrity_type" "note_source_integrity";--> statement-breakpoint
ALTER TABLE "source_records" ADD COLUMN "author" text;--> statement-breakpoint
ALTER TABLE "source_records" ADD COLUMN "publication_date" text;--> statement-breakpoint
ALTER TABLE "source_records" ADD COLUMN "access_date" text;--> statement-breakpoint
ALTER TABLE "source_records" ADD COLUMN "locator" text;--> statement-breakpoint
ALTER TABLE "source_records" ADD COLUMN "excerpt" text;--> statement-breakpoint
ALTER TABLE "tasks" ADD COLUMN "source_note_id" uuid;--> statement-breakpoint
CREATE INDEX "source_records_note_idx" ON "source_records" USING btree ("note_id");