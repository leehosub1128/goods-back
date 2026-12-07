-- Existing accounts retain email login and have no user-supplied login ID or real name.
alter table members add column login_id varchar(40);
alter table members add column real_name varchar(80);
alter table members add constraint uq_members_login_id unique (login_id);
alter table members add constraint ck_members_login_id_normalized check (login_id = lower(login_id));
