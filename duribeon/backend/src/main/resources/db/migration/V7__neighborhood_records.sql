alter table discoveries add column observed_kind varchar(6);
alter table discoveries add column with_whom varchar(80);
alter table discoveries add column why varchar(120);
alter table discoveries add constraint discovery_media check (
  (photo is null or cloud_id is null) and
  (photo is not null or cloud_id is not null or (observed_kind is not null and observed_kind='memory'))
);
create table discovery_likes (
  discovery_id uuid not null references discoveries on delete cascade,
  member_id uuid not null references members on delete cascade,
  primary key(discovery_id, member_id)
);
create index spots_latitude on spots(latitude);
