-- Adds only recovery challenges; existing members and password hashes are preserved.
-- Rollback: drop password_reset_challenge (outstanding codes become invalid).
CREATE TABLE password_reset_challenge (
    id VARCHAR(36) PRIMARY KEY,
    member_id BIGINT NOT NULL REFERENCES member(member_id),
    email VARCHAR(255) NOT NULL,
    code_hash VARCHAR(255) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL,
    expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
    attempts INTEGER NOT NULL DEFAULT 0,
    consumed BOOLEAN NOT NULL DEFAULT FALSE
);
CREATE INDEX password_reset_member_created ON password_reset_challenge(member_id, created_at);
