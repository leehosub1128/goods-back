package com.duribeon.repository;

import com.duribeon.common.Access;
import com.duribeon.dto.SpotResponse;
import com.duribeon.dto.ZoneResponse.CategoryCount;
import java.util.List;
import java.util.UUID;
import org.springframework.jdbc.core.DataClassRowMapper;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

@Repository
public class ExplorationRepository {
  private final JdbcTemplate db;

  ExplorationRepository(JdbcTemplate db) {
    this.db = db;
  }

  private static final String SPOTS =
      """
select s.*, case when exists(select 1 from discoveries d where d.member_id=? and d.spot_id=s.id and d.confirmed)
    then 'RECORDED' when exists(select 1 from visits v where v.member_id=? and v.spot_id=s.id)
    then 'VISITED' else 'UNVISITED' end as status,
    (select count(*) from discoveries d where d.spot_id=s.id and d.confirmed and d.is_public and not d.hidden) as public_count
from spots s
""";

  private static final DataClassRowMapper<SpotResponse> SPOT =
      DataClassRowMapper.newInstance(SpotResponse.class);

  public List<SpotResponse> spots(UUID memberId) {
    return db.query(SPOTS + " order by s.id", SPOT, memberId, memberId);
  }

  public SpotResponse spot(UUID memberId, long id) {
    return db.query(SPOTS + " where s.id=?", SPOT, memberId, memberId, id).stream()
        .findFirst()
        .orElseThrow(Access::missing);
  }

  public List<CategoryCount> counts(long zoneId) {
    return db.query(
        "select d.category,count(*) as records from discoveries d join spots s on s.id=d.spot_id"
            + " where s.zone_id=? and confirmed and is_public and not hidden group by d.category"
            + " order by d.category",
        (rs, i) -> new CategoryCount(rs.getString("category"), rs.getLong("records")),
        zoneId);
  }
}
