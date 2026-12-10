# Phoenix Supabase schema (current)

Source of truth: migrations `20261201000001` to `20261202000006`.

Status: review draft. Not applied. Tests not run.

## Migrations
| File | Covers |
|---|---|
| 01 foundation_identity | enums, helpers, roles, permissions, profiles, role-change requests, audit |
| 02 academic_content_files | syllabus versions, subjects, topics, lessons, resources, private file storage |
| 03 questions_exams | versioned questions, private answer keys, QC, import, practice, exams |
| 04 learning | progress, plans, streaks, flashcards, mistakes (server-written) |
| 05 community_arena_consent_ai_ops | community, moderation, competition, XP ledger, consent, AI, notifications, ops |
| 06 gap_fixes | AI retention purge, student conversation delete, table comments |

## Access model
Clients read through RLS-protected SELECT and write only through SECURITY DEFINER functions. Exam attempts are scored by the server. `expire_exam_attempts()` closes overdue attempts and is not callable by clients; schedule it with pg_cron.

## AI data
- `ai_conversations`: owner can read; `retention_until` enforced by `purge_expired_ai_conversations()` (scheduled).
- `ai_messages`: ciphertext only, server-only (no client grant or policy).
- `ai_learning_memory`: separate from conversations; the student can inspect and soft-delete.
- `ai_usage_daily`: per-user usage counts. No prompt text.

## XP
`xp_ledger` is a backend record. No student-facing XP or level pages (handover STD-32).

## Open items
1. Run `supabase/tests/phoenix_security_v2.test.sql` on a disposable local project.
2. Schedule the pg_cron jobs in 06.
3. Provision the first main admin through a trusted operator process.
4. Monthly community battles are not modelled yet.
5. Decide how the NestJS API and Supabase fit together (below).