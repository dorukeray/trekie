CREATE TYPE "public"."continuity_conflict_resolution" AS ENUM('keep_server', 'apply_local');--> statement-breakpoint
CREATE TYPE "public"."continuity_conflict_status" AS ENUM('open', 'resolved');--> statement-breakpoint
CREATE TYPE "public"."continuity_entity" AS ENUM('capture', 'note', 'focus_session', 'session_close');--> statement-breakpoint
CREATE TYPE "public"."continuity_mutation_status" AS ENUM('pending', 'synchronized', 'duplicate', 'stale', 'conflict', 'failed');--> statement-breakpoint
CREATE TABLE "continuity_conflicts" (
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
	"mutation_id" uuid NOT NULL,
	"entity_type" "continuity_entity" NOT NULL,
	"entity_id" text NOT NULL,
	"scope" text NOT NULL,
	"base_revision" integer NOT NULL,
	"server_revision" integer NOT NULL,
	"server_updated_at" timestamp with time zone NOT NULL,
	"local_version" jsonb NOT NULL,
	"server_version" jsonb NOT NULL,
	"status" "continuity_conflict_status" DEFAULT 'open' NOT NULL,
	"resolution" "continuity_conflict_resolution",
	"resolved_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "continuity_mutations" (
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
	"idempotency_key" text NOT NULL,
	"entity_type" "continuity_entity" NOT NULL,
	"entity_id" text NOT NULL,
	"operation" text NOT NULL,
	"payload" jsonb NOT NULL,
	"status" "continuity_mutation_status" DEFAULT 'pending' NOT NULL,
	"server_revision" integer,
	"failure_message" text,
	"applied_at" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "continuity_conflicts" ADD CONSTRAINT "continuity_conflicts_owner_id_user_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "continuity_conflicts" ADD CONSTRAINT "continuity_conflicts_mutation_id_continuity_mutations_id_fk" FOREIGN KEY ("mutation_id") REFERENCES "public"."continuity_mutations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "continuity_mutations" ADD CONSTRAINT "continuity_mutations_owner_id_user_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "continuity_conflicts_owner_status_idx" ON "continuity_conflicts" USING btree ("owner_id","status");--> statement-breakpoint
CREATE INDEX "continuity_conflicts_mutation_idx" ON "continuity_conflicts" USING btree ("mutation_id");--> statement-breakpoint
CREATE INDEX "continuity_conflicts_entity_idx" ON "continuity_conflicts" USING btree ("owner_id","entity_type","entity_id");--> statement-breakpoint
CREATE UNIQUE INDEX "continuity_mutations_owner_idempotency_unique" ON "continuity_mutations" USING btree ("owner_id","idempotency_key");--> statement-breakpoint
CREATE INDEX "continuity_mutations_owner_status_idx" ON "continuity_mutations" USING btree ("owner_id","status");--> statement-breakpoint
CREATE INDEX "continuity_mutations_entity_idx" ON "continuity_mutations" USING btree ("owner_id","entity_type","entity_id");