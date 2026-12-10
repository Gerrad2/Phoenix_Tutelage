# Phoenix Database Schema

**Status:** Superseded design draft. The current schema is the review migration in [`supabase/migrations/20261129000000_initial_schema.sql`](../supabase/migrations/20261129000000_initial_schema.sql), with its relationship and access summary in [`supabase/README.md`](../supabase/README.md). This document is not SQL or a migration.

## 1. Scope and decisions

- Proposed database: PostgreSQL. The project does not yet specify a database engine.
- Covers the student portal, learning content, practice and exams, study plans, missions, achievements, tutors, community, Ask Pheo, notifications, and administration.
- No guardian accounts or guardian-linked profiles.
- No guardian accounts or guardian-linked profiles. The current migration adds explicit, auditable consent for cross-platform data sharing.
- AI messages, transcripts, and user-linked AI session history are not persisted. Only provider/model-level aggregate usage may be stored.
- Supported AI providers are OpenAI/ChatGPT, Anthropic/Claude, Google Gemini, DeepSeek, and Ollama. The active provider and model are controlled by configuration.

## 2. Shared conventions

- Use UUID primary keys, UTC timestamps, foreign keys, and explicit status values.
- Add `created_at` and `updated_at` to mutable records. Use `deleted_at` only where recovery or audit needs justify soft deletion.
- Use unique constraints for natural relationships (for example, one progress row per user and lesson).
- Store uploaded files in private object storage. Store only metadata and a private storage key in the database.
- Do not store passwords, raw session tokens, or provider secrets in user/profile tables. Use a managed identity provider where possible.
- Exact birth date and other sensitive student details are out of scope unless a feature proves they are needed.

## 3. Identity and roles

| Table | Main fields and purpose |
|---|---|
| `users` | `id`, `auth_subject` (unique), `email_normalized` (nullable, unique), `status`, `created_at`, `deleted_at`. Identity and account state only. |
| `user_profiles` | `user_id` (unique FK), `display_name`, `avatar_asset_id`, `timezone`, `locale`. Keep private profile data separate from public display data. |
| `roles` | Current roles: `student`, `tutor`, `moderator`, `administrator`, `security_admin`, `main_admin`, `support`, mapped to explicit permissions. |
| `user_role_grants` | `user_id`, `role_id`, `granted_by`, `expires_at`. Role grants are controlled by authorized staff, never by self-service requests. |

Public names are display names only. Use internal UUIDs for database relationships; never expose account email or identity-provider IDs in student-facing views.

The current migration also adds JAMB/WAEC onboarding, subject preferences, theme/dashboard preferences, consent grant/revocation history, distinct admin permissions, tutor content review, deadline-enforced exam finalization, community battles and safety events. Use the migration and its README as the current design; the rest of this older draft may not include those later decisions.

## 4. Curriculum and learning

| Table | Main fields and purpose |
|---|---|
| `subjects` | `id`, `name`, `exam_board`, `status`, `published_at`. Supports JAMB/WAEC and other curricula. |
| `topics` | `id`, `subject_id`, `name`, `position`, `status`. |
| `lessons` | `id`, `topic_id`, `title`, `content`, `version`, `status`, `published_at`. Published lesson versions should be immutable once used by attempts. |
| `lesson_sections` | `id`, `lesson_id`, `section_type`, `content`, `position`. |
| `lesson_progress` | `user_id`, `lesson_id`, `status`, `progress_percent`, `last_position`, `started_at`, `completed_at`. Unique by user and lesson. |
| `topic_mastery` | `user_id`, `topic_id`, `mastery_score`, `updated_at`. Unique by user and topic; derived from server-graded work. |

## 5. Question bank, practice, and exams

| Table | Main fields and purpose |
|---|---|
| `questions` | `id`, `subject_id`, `topic_id`, `exam_board`, `difficulty`, `question_type`, `body`, `version`, `status`. Only approved questions may be published. |
| `question_options` | `id`, `question_id`, `label`, `body`, `position`. |
| `question_answer_keys` | `question_id`, protected correct-answer data, `explanation`, `released_at`. Separate from student-readable question content. |
| `practice_sessions` | `id`, `user_id`, optional `subject_id`, `mode`, `status`, `started_at`, `ended_at`. |
| `practice_responses` | `id`, `session_id`, `question_id`, `question_version`, `selected_option_id`, `answered_at`, `is_correct`. |
| `exams` | `id`, `title`, `exam_board`, `duration_seconds`, `status`, `published_at`. |
| `exam_items` | `exam_id`, `question_id`, `question_version`, `position`, `points`. Preserve the selected question version. |
| `exam_attempts` | `id`, `exam_id`, `user_id`, `status`, `started_at`, `expires_at`, `submitted_at`, `score`. |
| `exam_responses` | `attempt_id`, `question_id`, `selected_option_id`, `marked_for_review`, `answered_at`. Unique by attempt and question. |

Both practice and exam modes provide the correct answer and explanation. Practice can show feedback after a response; exam mode shows feedback after the attempt is submitted and reviewed. The server scores attempts, and answer keys are never sent before the permitted feedback point.

## 6. Plans, daily missions, progress, and achievements

| Table | Main fields and purpose |
|---|---|
| `study_plans` | `id`, `user_id`, `title`, `start_date`, `end_date`, `status`. |
| `study_plan_items` | `id`, `plan_id`, optional `subject_id`, `topic_id`, or `lesson_id`, `due_at`, `position`, `status`. Add a constraint requiring exactly one learning target. |
| `missions` | `id`, `title`, `start_at`, `end_at`, `status`. Admin-authored mission definitions. |
| `mission_tasks` | `id`, `mission_id`, `title`, optional learning target, `position`, `completion_rule`. |
| `user_missions` | `user_id`, `mission_id`, `status`, `started_at`, `completed_at`. Unique by user and mission. |
| `user_mission_tasks` | `user_mission_id`, `mission_task_id`, `status`, `completed_at`. |
| `achievement_definitions` | `id`, `name`, `description`, `criteria`, `status`. |
| `user_achievements` | `user_id`, `achievement_id`, `awarded_at`. Unique by user and achievement. |
| `learning_streaks` | `user_id`, `current_days`, `longest_days`, `last_activity_date`. |

## 7. Tutor tools

| Table | Main fields and purpose |
|---|---|
| `tutor_profiles` | `user_id`, `bio`, `verification_status`, `approved_by`, `approved_at`, `profile_status`. Store a verification status/provider reference, not copies of identity documents. |
| `tutor_subjects` | `tutor_user_id`, `subject_id`, `level`. Unique by tutor and subject. |
| `tutor_availability` | `id`, `tutor_user_id`, `starts_at`, `ends_at`, `status`. Prevent overlapping active slots for the same tutor. |

Tutor approval is required before a tutor profile is made available. The schema covers tutor profiles, subject areas, and availability only; it contains no student-tutor session records.

## 8. Community and moderation

| Table | Main fields and purpose |
|---|---|
| `study_groups` | `id`, `name`, `visibility`, `status`. |
| `group_memberships` | `group_id`, `user_id`, `role`, `status`, `joined_at`. Unique by group and user. |
| `posts` | `id`, `group_id`, `author_user_id`, `body`, `status`, `created_at`, `edited_at`. |
| `comments` | `id`, `post_id`, `author_user_id`, `body`, `status`, timestamps. |
| `reactions` | `user_id`, target, `reaction_type`. Unique per user/target/reaction. |
| `content_reports` | `id`, `reporter_user_id`, target, `reason`, `status`, `created_at`. |
| `moderation_actions` | `id`, `report_id`, `moderator_user_id`, `action`, `reason`, `created_at`. |

Public views use display names or pseudonyms. Do not expose a student's email, grades, or exact age in community content.

## 9. Ask Pheo, notifications, and media

| Table | Main fields and purpose |
|---|---|
| `ai_provider_configs` | `id`, `provider`, `model`, `enabled`, `deployment_type`, `secret_reference`, optional `endpoint_reference`, `data_handling_profile`. Supported providers: `openai`, `anthropic`, `google_gemini`, `deepseek`, `ollama`. Store secret references only, never API keys. |
| `ai_usage_daily` | provider, `model`, date, `request_count`, `input_tokens`, `output_tokens`, `error_count`. Aggregated provider/model usage only; no user ID or prompt content. |
| `notification_preferences` | `user_id`, notification type, `enabled`, delivery channel. |
| `notifications` | `id`, `user_id`, `type`, minimal `payload`, `read_at`, `created_at`. |
| `push_devices` | `id`, `user_id`, encrypted push token, `created_at`, `revoked_at`. |
| `media_assets` | `id`, optional `owner_user_id` for user-owned files, private `storage_key`, `mime_type`, `size_bytes`, `status`, `created_at`. Never treat an object path as authorization. |

Process AI messages transiently and discard them after the response. Do not save prompts, responses, or user-linked session history. Only send the minimum lesson/question context needed. Do not send account names, email addresses, grades, or full profiles to an AI provider.

## 10. Audit and security policies

**`audit_events`** — `id`, `actor_user_id`, `action`, `resource_type`, `resource_id`, `outcome`, `created_at`, minimal metadata. Append-only. Never log passwords, tokens, AI messages, or unnecessary student details.

| Principal | Access policy |
|---|---|
| Anonymous | Published public catalog only. |
| Student | Own profile, lessons/progress, plans, attempts, achievements, and notifications; published learning content; approved tutor profiles and availability. |
| Tutor | Own approved profile, subject areas, and availability only. |
| Moderator | Reported community content and moderation records only. |
| Support | No default access to student records; temporary, approved, logged access only. |
| Platform admin | Exceptional access with MFA, time limits, and audit logging. |
| Worker | Only the tables and operations required for its specific job. |

Enforce authorization in the API on every request and use PostgreSQL row-level security (RLS) as a second boundary for user-scoped tables. PostgreSQL defaults to deny when RLS is enabled without a matching policy; table owners and privileged roles require special handling. The normal API role must not be a superuser or have `BYPASSRLS`. [PostgreSQL RLS documentation](https://www.postgresql.org/docs/current/ddl-rowsecurity.html) · [OWASP authorization guidance](https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html)

Derive `user_id` from verified server-side identity, never from a client-supplied owner ID. With pooled database connections, set identity context transaction-locally and re-establish it for each transaction. [OWASP authorization guidance](https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html)

## 11. Important constraints and indexes

- Unique identity: `users.auth_subject`; normalized email where present.
- Unique user-owned records: lesson progress, topic mastery, user/mission, user/achievement, exam attempt/question response, and group membership.
- Index all foreign keys used for access checks and joins, especially `user_id`, `group_id`, `session_id`, and timestamps used for recent history.
- Add check constraints for status values, positive durations, valid progress ranges, and session start/end ordering.
- Preserve content versions referenced by exam and practice attempts so later edits do not change past scoring.
- Use explicit transactions for booking a tutor slot and creating an appointment to prevent double booking.

## 12. Fixed defaults for this draft

- No school-tenancy tables, guardian accounts, guardian links, consent ledger, tutor-student session records, or stored AI transcripts.
- Tutor features are limited to approved public profiles, subject areas, and availability.
- Practice feedback includes the answer and explanation after each response. Exam feedback includes the answer and explanation after submission and review.
- Supported AI providers are OpenAI/ChatGPT, Anthropic/Claude, Google Gemini, DeepSeek, and Ollama. Provider/model selection is server-controlled; the client cannot choose arbitrary endpoints.
- Provider credentials live in a secret manager. The database stores only a secret reference and provider configuration; API keys never go in the database or browser.
- Enable an external provider only when its approved data-handling profile meets Phoenix's privacy requirements. Prefer a private Ollama deployment for requests that must not leave Phoenix-controlled infrastructure.
- Keep AI prompts and responses out of persistent storage and logs. Apply request limits and aggregate usage by provider/model/day without user identifiers.
