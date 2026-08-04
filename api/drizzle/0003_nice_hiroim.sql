CREATE TYPE "public"."plan_capacity" AS ENUM('high', 'normal', 'reduced');--> statement-breakpoint
CREATE TYPE "public"."plan_status" AS ENUM('proposed', 'accepted', 'superseded', 'closed');--> statement-breakpoint
CREATE TABLE "plans" (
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
	"date" text NOT NULL,
	"capacity" "plan_capacity" NOT NULL,
	"status" "plan_status" DEFAULT 'proposed' NOT NULL,
	"main_project_id" uuid NOT NULL,
	"current_task_text" text NOT NULL,
	"reasoning" text NOT NULL
);
--> statement-breakpoint
ALTER TABLE "plans" ADD CONSTRAINT "plans_owner_id_user_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "plans" ADD CONSTRAINT "plans_main_project_id_projects_id_fk" FOREIGN KEY ("main_project_id") REFERENCES "public"."projects"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "plans_owner_date_idx" ON "plans" USING btree ("owner_id","date");