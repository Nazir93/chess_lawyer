CREATE INDEX "applications_user_status_idx" ON "applications" USING btree ("user_id","status");--> statement-breakpoint
CREATE INDEX "applications_decided_idx" ON "applications" USING btree ("decided_at");--> statement-breakpoint
CREATE INDEX "events_status_start_idx" ON "events" USING btree ("status","start_at");--> statement-breakpoint
CREATE INDEX "registrations_event_status_idx" ON "registrations" USING btree ("event_id","status");--> statement-breakpoint
CREATE INDEX "registrations_member_created_idx" ON "registrations" USING btree ("member_id","created_at");--> statement-breakpoint
CREATE INDEX "games_results_tournament_round_idx" ON "games_results" USING btree ("tournament_id","round_no");--> statement-breakpoint
CREATE INDEX "rating_ledger_member_calc_idx" ON "rating_ledger" USING btree ("member_id","calculated_at");--> statement-breakpoint
CREATE INDEX "rating_ledger_run_idx" ON "rating_ledger" USING btree ("calculation_run_id");--> statement-breakpoint
CREATE INDEX "notifications_user_created_idx" ON "notifications" USING btree ("user_id","created_at");--> statement-breakpoint
CREATE INDEX "notifications_unread_idx" ON "notifications" USING btree ("user_id") WHERE "notifications"."read_at" is null;--> statement-breakpoint
CREATE INDEX "leads_status_changed_idx" ON "leads" USING btree ("status","status_changed_at");--> statement-breakpoint
CREATE INDEX "audit_logs_entity_idx" ON "audit_logs" USING btree ("entity_type","entity_id","created_at");--> statement-breakpoint
CREATE INDEX "audit_logs_actor_idx" ON "audit_logs" USING btree ("actor_id","created_at");--> statement-breakpoint
CREATE INDEX "outbox_unpublished_idx" ON "outbox_messages" USING btree ("published_at") WHERE "outbox_messages"."published_at" is null;