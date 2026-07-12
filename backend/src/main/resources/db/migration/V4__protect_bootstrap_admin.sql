ALTER TABLE users
    ADD COLUMN bootstrap_admin BOOLEAN NOT NULL DEFAULT FALSE;

ALTER TABLE users
    ADD CONSTRAINT ck_user_bootstrap_admin_boolean CHECK (bootstrap_admin IN (TRUE, FALSE));
