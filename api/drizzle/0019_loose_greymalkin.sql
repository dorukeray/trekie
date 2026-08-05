ALTER TABLE "daily_review_open_loops" ALTER COLUMN "source_id" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "daily_reviews" ADD COLUMN "shared_project_id" uuid;--> statement-breakpoint
ALTER TABLE "daily_reviews" ADD COLUMN "archived_at" timestamp with time zone;