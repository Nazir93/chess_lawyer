ALTER TABLE "memberships" ADD COLUMN "status_changed_at" timestamp with time zone DEFAULT now() NOT NULL;--> statement-breakpoint
UPDATE "memberships" SET "status_changed_at" = "created_at";
