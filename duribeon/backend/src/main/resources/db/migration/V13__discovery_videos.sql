create table discovery_videos (
    discovery_id uuid primary key references discoveries(id) on delete cascade,
    content bytea not null
);
