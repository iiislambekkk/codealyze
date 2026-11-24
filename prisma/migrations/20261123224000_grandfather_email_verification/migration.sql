-- Existing accounts were created before email verification was available.
UPDATE "user" SET "emailVerified" = true WHERE "emailVerified" = false;
