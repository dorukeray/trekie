CREATE TYPE "public"."dependency_affected_status" AS ENUM('blocked', 'waiting');--> statement-breakpoint
CREATE TYPE "public"."dependency_status" AS ENUM('open', 'resolved', 'cancelled');--> statement-breakpoint
CREATE TYPE "public"."unblock_proposal_status" AS ENUM('proposed', 'accepted', 'rejected');--> statement-breakpoint
CREATE TABLE "dependencies" (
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
	"what_is_required" text NOT NULL,
	"owner_or_source" text,
	"follow_up" text,
	"alternative_work" text,
	"affected_task_status" "dependency_affected_status" NOT NULL,
	"status" "dependency_status" DEFAULT 'open' NOT NULL
);
--> statement-breakpoint
CREATE TABLE "dependency_affected_tasks" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"dependency_id" uuid NOT NULL,
	"task_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "dependency_unblock_proposals" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"dependency_id" uuid NOT NULL,
	"task_id" uuid NOT NULL,
	"from_status" "dependency_affected_status" NOT NULL,
	"to_status" "task_status" NOT NULL,
	"reason" text NOT NULL,
	"effect" text NOT NULL,
	"reversal" text NOT NULL,
	"status" "unblock_proposal_status" DEFAULT 'proposed' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"decided_at" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "dependencies" ADD CONSTRAINT "dependencies_owner_id_user_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "dependencies" ADD CONSTRAINT "dependencies_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "dependency_affected_tasks" ADD CONSTRAINT "dependency_affected_tasks_dependency_id_dependencies_id_fk" FOREIGN KEY ("dependency_id") REFERENCES "public"."dependencies"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "dependency_affected_tasks" ADD CONSTRAINT "dependency_affected_tasks_task_id_tasks_id_fk" FOREIGN KEY ("task_id") REFERENCES "public"."tasks"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "dependency_unblock_proposals" ADD CONSTRAINT "dependency_unblock_proposals_dependency_id_dependencies_id_fk" FOREIGN KEY ("dependency_id") REFERENCES "public"."dependencies"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "dependency_unblock_proposals" ADD CONSTRAINT "dependency_unblock_proposals_task_id_tasks_id_fk" FOREIGN KEY ("task_id") REFERENCES "public"."tasks"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "dependencies_project_idx" ON "dependencies" USING btree ("project_id");--> statement-breakpoint
CREATE INDEX "dependencies_owner_idx" ON "dependencies" USING btree ("owner_id");--> statement-breakpoint
CREATE INDEX "dependency_affected_tasks_dependency_idx" ON "dependency_affected_tasks" USING btree ("dependency_id");--> statement-breakpoint
CREATE INDEX "dependency_affected_tasks_task_idx" ON "dependency_affected_tasks" USING btree ("task_id");--> statement-breakpoint
CREATE INDEX "dependency_unblock_proposals_dependency_idx" ON "dependency_unblock_proposals" USING btree ("dependency_id");--> statement-breakpoint
CREATE INDEX "dependency_unblock_proposals_task_idx" ON "dependency_unblock_proposals" USING btree ("task_id");