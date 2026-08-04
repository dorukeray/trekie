CREATE TYPE "public"."artifact_status" AS ENUM('draft', 'complete', 'published', 'archived');--> statement-breakpoint
CREATE TYPE "public"."project_completion_check" AS ENUM('yes', 'partially');--> statement-breakpoint
CREATE TYPE "public"."task_completion_disposition" AS ENUM('moved', 'cancelled', 'follow_on');--> statement-breakpoint
ALTER TYPE "public"."activity_entry_type" ADD VALUE 'project_completed';--> statement-breakpoint
CREATE TABLE "artifacts" (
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
	"title" text NOT NULL,
	"type" text NOT NULL,
	"completion_date" timestamp with time zone DEFAULT now() NOT NULL,
	"description" text,
	"version" text,
	"link" text,
	"file" text,
	"lessons" text,
	"status" "artifact_status" DEFAULT 'complete' NOT NULL
);
--> statement-breakpoint
CREATE TABLE "project_task_dispositions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"project_id" uuid NOT NULL,
	"task_id" uuid NOT NULL,
	"disposition" "task_completion_disposition" NOT NULL,
	"follow_on_work" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "projects" ADD COLUMN "completion_check" "project_completion_check";--> statement-breakpoint
ALTER TABLE "projects" ADD COLUMN "completion_result" text;--> statement-breakpoint
ALTER TABLE "projects" ADD COLUMN "final_summary" text;--> statement-breakpoint
ALTER TABLE "projects" ADD COLUMN "lessons" text;--> statement-breakpoint
ALTER TABLE "projects" ADD COLUMN "completed_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "artifacts" ADD CONSTRAINT "artifacts_owner_id_user_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "artifacts" ADD CONSTRAINT "artifacts_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "project_task_dispositions" ADD CONSTRAINT "project_task_dispositions_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "project_task_dispositions" ADD CONSTRAINT "project_task_dispositions_task_id_tasks_id_fk" FOREIGN KEY ("task_id") REFERENCES "public"."tasks"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "artifacts_project_unique" ON "artifacts" USING btree ("project_id");--> statement-breakpoint
CREATE INDEX "artifacts_owner_idx" ON "artifacts" USING btree ("owner_id");--> statement-breakpoint
CREATE UNIQUE INDEX "project_task_dispositions_project_task_unique" ON "project_task_dispositions" USING btree ("project_id","task_id");--> statement-breakpoint
CREATE INDEX "project_task_dispositions_project_idx" ON "project_task_dispositions" USING btree ("project_id");--> statement-breakpoint
CREATE INDEX "project_task_dispositions_task_idx" ON "project_task_dispositions" USING btree ("task_id");