About schema.sql: don't paste into it

I'm changing my earlier advice. Several database changes were made after schema.sql was written, and pasting only this one into it would leave the file half-updated. Instead, treat the patches folder as the record. For a fresh Supabase project, run in this order:

schema.sql
seed.sql
the files in supabase/patches/ in number order

Create supabase/patches/README.md containing just that list, so future you remembers.

The other patch files

The database has had other changes, and each one needs its own file. They are all in my earlier messages, so copy from there:

001_admin_scope_privilege_fix.sql: the long "Step 2" SQL block.
002_perf_rls_policies_and_indexes.sql: the item 18 SQL.
004_harden_create_order_and_cleanup.sql: the Step 3 create_order function plus the Step 4 pg_cron job.