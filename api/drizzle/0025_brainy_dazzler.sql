CREATE TYPE "public"."onboarding_status" AS ENUM('in_progress', 'deferred', 'complete');--> statement-breakpoint
CREATE TYPE "public"."onboarding_step" AS ENUM('result', 'definition', 'commitments', 'direction', 'reality', 'import', 'plan', 'complete');--> statement-breakpoint
CREATE TABLE "onboarding_states" (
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
	"status" "onboarding_status" DEFAULT 'in_progress' NOT NULL,
	"step" "onboarding_step" DEFAULT 'result' NOT NULL,
	"answers" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"project_id" uuid,
	"plan_id" uuid
);
--> statement-breakpoint
ALTER TABLE "onboarding_states" ADD CONSTRAINT "onboarding_states_owner_id_user_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "onboarding_states" ADD CONSTRAINT "onboarding_states_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "onboarding_states" ADD CONSTRAINT "onboarding_states_plan_id_plans_id_fk" FOREIGN KEY ("plan_id") REFERENCES "public"."plans"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "onboarding_states_owner_unique" ON "onboarding_states" USING btree ("owner_id");--> statement-breakpoint
CREATE INDEX "onboarding_states_owner_idx" ON "onboarding_states" USING btree ("owner_id");