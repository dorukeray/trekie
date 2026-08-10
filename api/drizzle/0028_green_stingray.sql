CREATE TYPE "public"."ai_audit_event_type" AS ENUM('automated_use', 'proposal_presented', 'proposal_accepted', 'proposal_rejected', 'proposal_expired', 'proposal_reversed', 'permission_changed');--> statement-breakpoint
CREATE TYPE "public"."ai_proposal_status" AS ENUM('draft', 'presented', 'accepted', 'rejected', 'expired', 'reversed');--> statement-breakpoint
CREATE TYPE "public"."ai_scope" AS ENUM('planning', 'inbox', 'knowledge', 'focus', 'reviews');--> statement-breakpoint
CREATE TABLE "ai_audit_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"owner_id" text NOT NULL,
	"event_type" "ai_audit_event_type" NOT NULL,
	"scope" "ai_scope",
	"proposal_id" uuid,
	"target_type" text,
	"target_id" text,
	"summary" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "ai_permission_scopes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"owner_id" text NOT NULL,
	"scope" "ai_scope" NOT NULL,
	"enabled" integer DEFAULT 1 NOT NULL,
	"revision" integer DEFAULT 1 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "ai_proposals" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"owner_id" text NOT NULL,
	"visibility" "visibility" DEFAULT 'private' NOT NULL,
	"shared_project_id" uuid,
	"origin" "origin" DEFAULT 'ai_draft' NOT NULL,
	"revision" integer DEFAULT 1 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone,
	"archived_at" timestamp with time zone,
	"scope" "ai_scope" NOT NULL,
	"action_type" text NOT NULL,
	"status" "ai_proposal_status" DEFAULT 'draft' NOT NULL,
	"target_type" text NOT NULL,
	"target_id" text NOT NULL,
	"target_label" text NOT NULL,
	"affected_objects" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"recommendation" text NOT NULL,
	"reason" text NOT NULL,
	"evidence" text NOT NULL,
	"effect" text NOT NULL,
	"reversal" text NOT NULL,
	"diff" jsonb,
	"input_fingerprint" text,
	"expires_at" timestamp with time zone,
	"decided_at" timestamp with time zone,
	"reversed_at" timestamp with time zone,
	"reversal_of_id" uuid
);
--> statement-breakpoint
ALTER TABLE "ai_audit_events" ADD CONSTRAINT "ai_audit_events_owner_id_user_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ai_audit_events" ADD CONSTRAINT "ai_audit_events_proposal_id_ai_proposals_id_fk" FOREIGN KEY ("proposal_id") REFERENCES "public"."ai_proposals"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ai_permission_scopes" ADD CONSTRAINT "ai_permission_scopes_owner_id_user_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ai_proposals" ADD CONSTRAINT "ai_proposals_owner_id_user_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "ai_audit_events_owner_created_idx" ON "ai_audit_events" USING btree ("owner_id","created_at");--> statement-breakpoint
CREATE INDEX "ai_audit_events_owner_scope_idx" ON "ai_audit_events" USING btree ("owner_id","scope");--> statement-breakpoint
CREATE UNIQUE INDEX "ai_permission_scopes_owner_scope_unique" ON "ai_permission_scopes" USING btree ("owner_id","scope");--> statement-breakpoint
CREATE INDEX "ai_permission_scopes_owner_idx" ON "ai_permission_scopes" USING btree ("owner_id");--> statement-breakpoint
CREATE INDEX "ai_proposals_owner_status_idx" ON "ai_proposals" USING btree ("owner_id","status");--> statement-breakpoint
CREATE INDEX "ai_proposals_owner_created_idx" ON "ai_proposals" USING btree ("owner_id","created_at");--> statement-breakpoint
CREATE INDEX "ai_proposals_target_idx" ON "ai_proposals" USING btree ("target_type","target_id");