-- Fictional demo points; replace with field-verified coordinates before public use.
insert into zones values (1,'두리번 시연 동네');
insert into spots(zone_id,name,description,latitude,longitude) values
(1,'시연 공원','녹지와 공공시설을 함께 관찰하는 시연 지점',37.3071,126.8521),
(1,'시연 골목','거리 풍경 관찰 지점',37.3078,126.8530),
(1,'시연 광장','공공시설 관찰 지점',37.3082,126.8536),
(1,'시연 벽화길','벽화와 공공미술 관찰 지점',37.3087,126.8542);
insert into missions(zone_id,title) values(1,'공원 구역에서 녹지와 공공시설 각각 발견하기');
insert into mission_requirements values(1,'GREENERY',1),(1,'FACILITY',1);
