-- Apply once to an existing Bloom database, before starting the updated backend.
-- Legacy organizations retain their original data; contact email falls back to account email.
USE bloom;
ALTER TABLE organization_profiles
  ADD COLUMN industry VARCHAR(100) NULL,
  ADD COLUMN contact_email VARCHAR(255) NULL;
