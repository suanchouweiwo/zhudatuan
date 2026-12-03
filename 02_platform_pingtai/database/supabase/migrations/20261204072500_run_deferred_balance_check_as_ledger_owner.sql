-- Deferred balance triggers execute at COMMIT, after finance.post has returned.
-- Use the ledger owner's read rights without granting ledger access to the caller.
alter function finance.assert_posted_journal_balanced() security definer;
alter function finance.assert_posted_journal_balanced() set search_path to pg_catalog, finance, pg_temp;
