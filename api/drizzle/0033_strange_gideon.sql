CREATE TYPE "public"."agent_audit_event_type" AS ENUM('pairing_created', 'receipt_accepted', 'receipt_duplicate', 'submission_denied', 'connection_disabled', 'connection_enabled', 'connection_revoked', 'connection_expired');--> statement-breakpoint
CREATE TYPE "public"."agent_client" AS ENUM('codex', 'claude', 'opencode', 'other');--> statement-breakpoint
CREATE TYPE "public"."agent_connection_status" AS ENUM('active', 'disabled', 'revoked', 'expired');--> statement-breakpoint
CREATE TYPE "public"."work_report_status" AS ENUM('accepted', 'pending_interpretation', 'interpreted', 'archived');--> statement-breakpoint
CREATE TABLE "agent_audit_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"owner_id" text,
	"connection_id" uuid,
	"report_id" text,
	"event_type" "agent_audit_event_type" NOT NULL,
	"result" text NOT NULL,
	"reason" text,
	"metadata" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "agent_connections" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"owner_id" text NOT NULL,
	"client" "agent_client" NOT NULL,
	"device" text NOT NULL,
	"allowed_repository_roots" jsonb NOT NULL,
	"credential_hash" text NOT NULL,
	"credential_fingerprint" text NOT NULL,
	"status" "agent_connection_status" DEFAULT 'active' NOT NULL,
	"revision" integer DEFAULT 1 NOT NULL,
	"issued_at" timestamp with time zone DEFAULT now() NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"last_receipt_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "agent_work_reports" (
	"id" text PRIMARY KEY NOT NULL,
	"connection_id" uuid NOT NULL,
	"owner_id" text NOT NULL,
	"visibility" "visibility" DEFAULT 'private' NOT NULL,
	"shared_project_id" uuid,
	"origin" "origin" DEFAULT 'integration' NOT NULL,
	"revision" integer DEFAULT 1 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone,
	"archived_at" timestamp with time zone,
	"format" text NOT NULL,
	"idempotency_key" text NOT NULL,
	"source_metadata" jsonb NOT NULL,
	"body" jsonb NOT NULL,
	"status" "work_report_status" DEFAULT 'pending_interpretation' NOT NULL,
	"submitted_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "agent_audit_events" ADD CONSTRAINT "agent_audit_events_owner_id_user_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "agent_audit_events" ADD CONSTRAINT "agent_audit_events_connection_id_agent_connections_id_fk" FOREIGN KEY ("connection_id") REFERENCES "public"."agent_connections"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "agent_audit_events" ADD CONSTRAINT "agent_audit_events_report_id_agent_work_reports_id_fk" FOREIGN KEY ("report_id") REFERENCES "public"."agent_work_reports"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "agent_connections" ADD CONSTRAINT "agent_connections_owner_id_user_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "agent_work_reports" ADD CONSTRAINT "agent_work_reports_connection_id_agent_connections_id_fk" FOREIGN KEY ("connection_id") REFERENCES "public"."agent_connections"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "agent_work_reports" ADD CONSTRAINT "agent_work_reports_owner_id_user_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "agent_audit_owner_created_idx" ON "agent_audit_events" USING btree ("owner_id","created_at");--> statement-breakpoint
CREATE INDEX "agent_audit_connection_created_idx" ON "agent_audit_events" USING btree ("connection_id","created_at");--> statement-breakpoint
CREATE INDEX "agent_audit_report_idx" ON "agent_audit_events" USING btree ("report_id");--> statement-breakpoint
CREATE INDEX "agent_connections_owner_idx" ON "agent_connections" USING btree ("owner_id");--> statement-breakpoint
CREATE INDEX "agent_connections_status_idx" ON "agent_connections" USING btree ("status");--> statement-breakpoint
CREATE INDEX "agent_connections_expiry_idx" ON "agent_connections" USING btree ("expires_at");--> statement-breakpoint
CREATE UNIQUE INDEX "agent_connections_credential_hash_unique" ON "agent_connections" USING btree ("credential_hash");--> statement-breakpoint
CREATE UNIQUE INDEX "agent_work_reports_connection_idempotency_unique" ON "agent_work_reports" USING btree ("connection_id","idempotency_key");--> statement-breakpoint
CREATE INDEX "agent_work_reports_owner_submitted_idx" ON "agent_work_reports" USING btree ("owner_id","submitted_at");--> statement-breakpoint
CREATE INDEX "agent_work_reports_connection_submitted_idx" ON "agent_work_reports" USING btree ("connection_id","submitted_at");