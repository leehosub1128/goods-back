create table member_quest_stamps (
  member_id uuid not null references members(id) on delete cascade,
  quest_id varchar(60) not null,
  claimed_at timestamp with time zone not null,
  primary key (member_id, quest_id)
);
