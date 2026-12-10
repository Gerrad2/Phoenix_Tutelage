# Security verification

Run `phoenix_security.test.sql` with `supabase test db` against a disposable local Supabase project after applying the migration. It checks the important privilege, deadline-policy, storage, permission-map, and composite-foreign-key contracts. It is a structural contract test; it does not replace signed-in API tests.

Then use separate local Auth accounts (never production accounts) and sign in as each role:

| Account | Verify |
|---|---|
| Student A and Student B | A cannot read or modify B’s profile, learning records, attempts, notifications, academic preferences, or consent history. A cannot update exam score/status or submit a response after the attempt deadline. |
| Pending tutor | Cannot submit/publish content before approval. Cannot change verification or approval fields. |
| Approved tutor | Can submit owned resource/question drafts; cannot approve own submission or read another tutor’s drafts. |
| Moderator | Can review community reports and tutor submissions; cannot grant roles or approve tutor accounts. |
| Administrator | Can approve tutors, review content, assign moderator/support, and administer battles; cannot grant admin/security-admin roles. |
| Security admin | Can review audit events and issue/revoke timed suspensions; cannot approve admin-role requests. |
| Main admin | Can approve another person’s admin/security-admin request; cannot approve their own request. |

Also verify that a suspended student cannot post, comment, react, join a group, or enter a battle; consent revocation retains the original grant record; battle scores can be written only by the trusted results process; and a pre-expiry answer transaction that commits after expiry is rejected.
