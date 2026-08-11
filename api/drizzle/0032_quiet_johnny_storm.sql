CREATE TYPE "public"."shared_commitment_audit_event_type" AS ENUM('proposal_created', 'proposal_approved', 'proposal_rejected', 'proposal_withdrawn', 'proposal_conflict', 'conflict_resolved_current', 'conflict_resolved_proposed');--> statement-breakpoint
CREATE TYPE "public"."shared_commitment_conflict_resolution" AS ENUM('keep_current', 'apply_proposed');--> statement-breakpoint
CREATE TYPE "public"."shared_commitment_kind" AS ENUM('assignment', 'commitment', 'deadline', 'priority', 'protected');--> statement-breakpoint
CREATE TYPE "public"."shared_commitment_proposal_status" AS ENUM('proposed', 'approved', 'rejected', 'withdrawn', 'conflict');--> statement-breakpoint
ALTER TYPE "public"."activity_entry_type" ADD VALUE 'shared_proposal_created';--> statement-breakpoint
ALTER TYPE "public"."activity_entry_type" ADD VALUE 'shared_proposal_approved';--> statement-breakpoint
ALTER TYPE "public"."activity_entry_type" ADD VALUE 'shared_proposal_rejected';--> statement-breakpoint
ALTER TYPE "public"."activity_entry_type" ADD VALUE 'shared_proposal_withdrawn';--> statement-breakpoint
ALTER TYPE "public"."activity_entry_type" ADD VALUE 'shared_proposal_conflict';--> statement-breakpoint
ALTER TYPE "public"."activity_entry_type" ADD VALUE 'shared_conflict_resolved';--> statement-breakpoint
CREATE TABLE "shared_commitment_audit_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"owner_id" text NOT NULL,
	"project_id" uuid NOT NULL,
	"proposal_id" uuid,
	"event_type" "shared_commitment_audit_event_type" NOT NULL,
	"target_type" text DEFAULT 'task' NOT NULL,
	"target_id" uuid NOT NULL,
	"from_state" jsonb,
	"to_state" jsonb,
	"summary" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "shared_commitment_proposals" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"owner_id" text NOT NULL,
	"visibility" "visibility" DEFAULT 'shared' NOT NULL,
	"shared_project_id" uuid NOT NULL,
	"origin" "origin" DEFAULT 'user' NOT NULL,
	"revision" integer DEFAULT 1 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone,
	"archived_at" timestamp with time zone,
	"project_id" uuid NOT NULL,
	"target_type" text DEFAULT 'task' NOT NULL,
	"target_id" uuid NOT NULL,
	"kind" "shared_commitment_kind" NOT NULL,
	"proposer_id" text NOT NULL,
	"affected_member_id" text NOT NULL,
	"approver_id" text,
	"base_project_revision" integer NOT NULL,
	"base_target_revision" integer NOT NULL,
	"current_state" jsonb NOT NULL,
	"proposed_state" jsonb NOT NULL,
	"conflict_state" jsonb,
	"conflict_revision" integer,
	"status" "shared_commitment_proposal_status" DEFAULT 'proposed' NOT NULL,
	"conflict_resolution" "shared_commitment_conflict_resolution",
	"recommendation" text NOT NULL,
	"reason" text NOT NULL,
	"effect" text NOT NULL,
	"reversal" text NOT NULL,
	"decided_at" timestamp with time zone,
	"resolved_at" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "tasks" ADD COLUMN "assignee_id" text;--> statement-breakpoint
ALTER TABLE "tasks" ADD COLUMN "commitment" text;--> statement-breakpoint
ALTER TABLE "tasks" ADD COLUMN "deadline" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "tasks" ADD COLUMN "priority" integer;--> statement-breakpoint
ALTER TABLE "tasks" ADD COLUMN "is_protected" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "shared_commitment_audit_events" ADD CONSTRAINT "shared_commitment_audit_events_owner_id_user_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "shared_commitment_audit_events" ADD CONSTRAINT "shared_commitment_audit_events_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "shared_commitment_audit_events" ADD CONSTRAINT "shared_commitment_audit_events_proposal_id_shared_commitment_proposals_id_fk" FOREIGN KEY ("proposal_id") REFERENCES "public"."shared_commitment_proposals"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "shared_commitment_audit_events" ADD CONSTRAINT "shared_commitment_audit_events_target_id_tasks_id_fk" FOREIGN KEY ("target_id") REFERENCES "public"."tasks"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "shared_commitment_proposals" ADD CONSTRAINT "shared_commitment_proposals_owner_id_user_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "shared_commitment_proposals" ADD CONSTRAINT "shared_commitment_proposals_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "shared_commitment_proposals" ADD CONSTRAINT "shared_commitment_proposals_target_id_tasks_id_fk" FOREIGN KEY ("target_id") REFERENCES "public"."tasks"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "shared_commitment_proposals" ADD CONSTRAINT "shared_commitment_proposals_proposer_id_user_id_fk" FOREIGN KEY ("proposer_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "shared_commitment_proposals" ADD CONSTRAINT "shared_commitment_proposals_affected_member_id_user_id_fk" FOREIGN KEY ("affected_member_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "shared_commitment_proposals" ADD CONSTRAINT "shared_commitment_proposals_approver_id_user_id_fk" FOREIGN KEY ("approver_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "shared_commitment_audit_project_idx" ON "shared_commitment_audit_events" USING btree ("project_id","created_at");--> statement-breakpoint
CREATE INDEX "shared_commitment_audit_proposal_idx" ON "shared_commitment_audit_events" USING btree ("proposal_id");--> statement-breakpoint
CREATE INDEX "shared_commitment_proposals_project_idx" ON "shared_commitment_proposals" USING btree ("project_id");--> statement-breakpoint
CREATE INDEX "shared_commitment_proposals_target_idx" ON "shared_commitment_proposals" USING btree ("target_id");--> statement-breakpoint
CREATE INDEX "shared_commitment_proposals_status_idx" ON "shared_commitment_proposals" USING btree ("project_id","status");--> statement-breakpoint
ALTER TABLE "tasks" ADD CONSTRAINT "tasks_assignee_id_user_id_fk" FOREIGN KEY ("assignee_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;