CREATE TYPE "public"."project_membership_role" AS ENUM('owner', 'member');--> statement-breakpoint
CREATE TYPE "public"."project_membership_status" AS ENUM('invited', 'active', 'removed');--> statement-breakpoint
ALTER TYPE "public"."activity_entry_type" ADD VALUE 'membership_invited';--> statement-breakpoint
ALTER TYPE "public"."activity_entry_type" ADD VALUE 'membership_accepted';--> statement-breakpoint
ALTER TYPE "public"."activity_entry_type" ADD VALUE 'membership_removed';--> statement-breakpoint
CREATE TABLE "project_memberships" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"project_id" uuid NOT NULL,
	"member_id" text NOT NULL,
	"role" "project_membership_role" DEFAULT 'member' NOT NULL,
	"status" "project_membership_status" DEFAULT 'invited' NOT NULL,
	"invited_by" text NOT NULL,
	"invitation_source" text DEFAULT 'project_owner' NOT NULL,
	"revision" integer DEFAULT 1 NOT NULL,
	"invited_at" timestamp with time zone DEFAULT now() NOT NULL,
	"joined_at" timestamp with time zone,
	"removed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "project_memberships" ADD CONSTRAINT "project_memberships_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "project_memberships" ADD CONSTRAINT "project_memberships_member_id_user_id_fk" FOREIGN KEY ("member_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "project_memberships" ADD CONSTRAINT "project_memberships_invited_by_user_id_fk" FOREIGN KEY ("invited_by") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "project_memberships_project_member_unique" ON "project_memberships" USING btree ("project_id","member_id");--> statement-breakpoint
CREATE INDEX "project_memberships_project_status_idx" ON "project_memberships" USING btree ("project_id","status");--> statement-breakpoint
CREATE INDEX "project_memberships_member_status_idx" ON "project_memberships" USING btree ("member_id","status");