insert into zones (id,name) values (2,'안산시 상록구'),(3,'안산시 단원구');
alter table spots add column catalog_managed boolean default false not null;
create table spot_sources (
  source varchar(10) not null,
  external_id varchar(50) not null,
  spot_id bigint not null references spots(id),
  source_name varchar(200) not null,
  address varchar(500) not null,
  category varchar(100) not null,
  facilities text not null,
  source_updated varchar(20) not null,
  primary key (source,external_id)
);
create index spot_sources_spot on spot_sources(spot_id);
