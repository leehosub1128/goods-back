create table reset_tokens (
 member_id uuid primary key references members on delete cascade, token_hash varchar(64) not null unique,
 issued_at timestamp with time zone not null, expires_at timestamp with time zone not null
);
