CREATE TYPE "public"."progress_event_type" AS ENUM('meaningful_focus', 'project_advancement', 'project_completion', 'return_after_disruption', 'scope_reduction', 'decision', 'artifact', 'review', 'recovery_progress');--> statement-breakpoint
CREATE TYPE "public"."skill_status" AS ENUM('active', 'archived');--> statement-breakpoint
CREATE TABLE "progress_events" (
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
	"event_type" "progress_event_type" NOT NULL,
	"source_type" text NOT NULL,
	"source_id" text NOT NULL,
	"idempotency_key" text NOT NULL,
	"explanation" text NOT NULL,
	"xp" integer NOT NULL,
	"momentum_before" integer NOT NULL,
	"momentum_after" integer NOT NULL,
	"momentum_change" integer NOT NULL,
	"occurred_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "progress_profiles" (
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
	"xp" integer DEFAULT 0 NOT NULL,
	"momentum" integer DEFAULT 50 NOT NULL,
	"last_meaningful_at" timestamp with time zone,
	CONSTRAINT "progress_profiles_owner_id_unique" UNIQUE("owner_id")
);
--> statement-breakpoint
CREATE TABLE "skill_evidence" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"owner_id" text NOT NULL,
	"skill_id" uuid NOT NULL,
	"evidence_type" text NOT NULL,
	"evidence_id" text NOT NULL,
	"summary" text NOT NULL,
	"strength" text DEFAULT 'observed' NOT NULL,
	"occurred_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "skills" (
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
	"name" text NOT NULL,
	"description" text,
	"evidence_summary" text,
	"status" "skill_status" DEFAULT 'active' NOT NULL
);
--> statement-breakpoint
ALTER TABLE "progress_events" ADD CONSTRAINT "progress_events_owner_id_user_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "progress_profiles" ADD CONSTRAINT "progress_profiles_owner_id_user_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "skill_evidence" ADD CONSTRAINT "skill_evidence_owner_id_user_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "skill_evidence" ADD CONSTRAINT "skill_evidence_skill_id_skills_id_fk" FOREIGN KEY ("skill_id") REFERENCES "public"."skills"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "skills" ADD CONSTRAINT "skills_owner_id_user_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "progress_events_owner_idempotency_unique" ON "progress_events" USING btree ("owner_id","idempotency_key");--> statement-breakpoint
CREATE INDEX "progress_events_owner_occurred_idx" ON "progress_events" USING btree ("owner_id","occurred_at");--> statement-breakpoint
CREATE INDEX "progress_profiles_owner_idx" ON "progress_profiles" USING btree ("owner_id");--> statement-breakpoint
CREATE UNIQUE INDEX "skill_evidence_unique" ON "skill_evidence" USING btree ("owner_id","skill_id","evidence_type","evidence_id");--> statement-breakpoint
CREATE INDEX "skill_evidence_skill_idx" ON "skill_evidence" USING btree ("skill_id");--> statement-breakpoint
CREATE INDEX "skill_evidence_owner_idx" ON "skill_evidence" USING btree ("owner_id");--> statement-breakpoint
CREATE UNIQUE INDEX "skills_owner_name_unique" ON "skills" USING btree ("owner_id","name");--> statement-breakpoint
CREATE INDEX "skills_owner_idx" ON "skills" USING btree ("owner_id");