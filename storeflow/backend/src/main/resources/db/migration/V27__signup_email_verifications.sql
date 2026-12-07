-- Adds signup verification only; existing accounts remain usable without re-verifying.
-- Rollback: drop signup_email_verification and roll back the matching application change.
CREATE TABLE signup_email_verification (
    email VARCHAR(255) PRIMARY KEY,
    verification_id VARCHAR(36) NOT NULL UNIQUE,
    code_hash VARCHAR(255) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL,
    expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
    attempts INTEGER NOT NULL DEFAULT 0,
    verified BOOLEAN NOT NULL DEFAULT FALSE,
    consumed BOOLEAN NOT NULL DEFAULT FALSE
);
