CREATE TYPE "public"."project_review_decision" AS ENUM('continue', 'pause', 'end');--> statement-breakpoint
CREATE TYPE "public"."project_review_end_outcome" AS ENUM('completed', 'abandoned');--> statement-breakpoint
CREATE TYPE "public"."project_review_status" AS ENUM('in_progress', 'completed');--> statement-breakpoint
CREATE TYPE "public"."project_review_trigger" AS ENUM('scope', 'assumptions', 'deadline', 'health', 'decision', 'next_action');--> statement-breakpoint
CREATE TABLE "project_reviews" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"owner_id" text NOT NULL,
	"visibility" "visibility" DEFAULT 'private' NOT NULL,
	"shared_project_id" uuid,
	"origin" "origin" DEFAULT 'user' NOT NULL,
	"revision" integer DEFAULT 1 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone,
	"archived_at" timestamp with time zone,
	"project_id" uuid NOT NULL,
	"project_revision" integer NOT NULL,
	"trigger" "project_review_trigger" NOT NULL,
	"status" "project_review_status" DEFAULT 'in_progress' NOT NULL,
	"decision" "project_review_decision",
	"revised_result" text,
	"central_blocker" text,
	"removed_scope" text,
	"next_action" text,
	"restart_condition" text,
	"review_date" text,
	"end_outcome" "project_review_end_outcome",
	"completed_at" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "project_reviews" ADD CONSTRAINT "project_reviews_owner_id_user_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "project_reviews" ADD CONSTRAINT "project_reviews_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "project_reviews_project_idx" ON "project_reviews" USING btree ("project_id");--> statement-breakpoint
CREATE INDEX "project_reviews_owner_idx" ON "project_reviews" USING btree ("owner_id");--> statement-breakpoint
CREATE INDEX "project_reviews_status_idx" ON "project_reviews" USING btree ("status");