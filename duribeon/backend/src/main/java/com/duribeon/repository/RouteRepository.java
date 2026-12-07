package com.duribeon.repository;

import java.util.List;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

@Repository
@RequiredArgsConstructor
public class RouteRepository {
  private final JdbcTemplate db;

  public record Observation(String category, String story) {}

  public record Place(
      long id,
      String name,
      double lat,
      double lng,
      String description,
      String sourceTerms,
      String publicCategories) {}

  public List<Observation> observations(UUID member) {
    return db.query(
        """
        select category,story from discoveries where member_id=? and confirmed and not hidden
        """,
        (rs, i) -> new Observation(rs.getString("category"), rs.getString("story")),
        member);
  }

  public List<Place> nearby(double south, double north, double west, double east) {
    return db.query(
        """
select s.id,s.name,s.latitude,s.longitude,
  case when s.catalog_managed then '' else s.description end as description,
  (select string_agg(concat(x.category,' ',x.facilities),' ') from spot_sources x
   where x.spot_id=s.id) as source_terms,
  (select string_agg(distinct d.category,',') from discoveries d
   where d.spot_id=s.id and d.confirmed and d.is_public and not d.hidden) as public_categories
from spots s where s.latitude between ? and ? and s.longitude between ? and ?
  and not (s.id between 1 and 4 and s.zone_id=1 and s.name in
    ('시연 공원','시연 골목','시연 광장','시연 벽화길'))
""",
        (rs, i) ->
            new Place(
                rs.getLong("id"),
                rs.getString("name"),
                rs.getDouble("latitude"),
                rs.getDouble("longitude"),
                rs.getString("description"),
                rs.getString("source_terms"),
                rs.getString("public_categories")),
        south,
        north,
        west,
        east);
  }
}
