alter table members add column phone_number varchar(15);
create table account_mail (
 email varchar(254) not null, purpose varchar(12) not null,
 member_id uuid references members(id) on delete cascade,
 sent_at timestamp with time zone not null, window_start timestamp with time zone not null,
 sends integer not null, attempts integer not null, expires_at timestamp with time zone not null,
 code_hash varchar(64), proof_hash varchar(64), primary key(email,purpose)
);
create index account_mail_cleanup on account_mail(expires_at);
