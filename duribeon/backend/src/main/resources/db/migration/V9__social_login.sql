create table social_identities (
  provider varchar(10) not null, subject varchar(255) not null,
  member_id uuid not null references members(id) on delete cascade,
  primary key (provider, subject), unique (member_id, provider)
);
create table social_flows (
  state_hash varchar(64) primary key, provider varchar(10) not null,
  verifier_hash varchar(64) not null, return_to varchar(500) not null,
  browser_hash varchar(64), ticket_hash varchar(64) unique,
  registration_hash varchar(64) unique, subject varchar(255),
  expires_at timestamp with time zone not null
);
create index social_flows_expiry on social_flows(expires_at);
