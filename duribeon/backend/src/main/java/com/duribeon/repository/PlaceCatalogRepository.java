package com.duribeon.repository;

import com.duribeon.dto.CatalogPlace;
import com.duribeon.dto.PlaceSourceResponse;
import com.duribeon.dto.PublicPlace;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.DataClassRowMapper;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.support.GeneratedKeyHolder;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Transactional;

@Repository
@RequiredArgsConstructor
public class PlaceCatalogRepository {
  private final JdbcTemplate db;
  private final ZoneRepository zones;

  // Reviewed pairs of park management numbers and TourAPI content IDs.
  // A large park can have separate entrance/centroid coordinates. Neighbouring facilities stay
  // separate.
  private static final Map<String, String> TOUR_TO_PARK =
      Map.of(
          "128826",
          "41271-00028",
          "130295",
          "41271-00015",
          "1624874",
          "41271-00005",
          "2615489",
          "41273-00059",
          "2757178",
          "41271-00009",
          "2761624",
          "41271-00026",
          "2762697",
          "41273-00023",
          "2863833",
          "41271-00019",
          "2863978",
          "41271-00001",
          "3044331",
          "41273-00012");

  @Transactional
  public void importPlaces(List<CatalogPlace> places, boolean initialOnly) {
    zones.findFirstByOrderByIdAsc().orElseThrow();
    if (initialOnly
        && Boolean.TRUE.equals(
            db.queryForObject("select exists(select 1 from spot_sources)", Boolean.class))) return;
    var routeZones = new HashMap<String, Long>();
    for (var p : places) {
      long zoneId;
      if (p.zoneId() == 0 && p.source().equals("TOUR")) {
        String district = p.districtName();
        if (!CatalogPlace.inKorea(p.latitude(), p.longitude()) || district.isEmpty()) continue;
        zoneId = routeZones.computeIfAbsent(district, this::zoneForDistrict);
      } else {
        if (!p.hasLocalCoordinates()) continue;
        zoneId = p.zoneId();
      }
      Long id = sourceId(p.source(), p.externalId());
      if (id == null && p.source().equals("TOUR") && TOUR_TO_PARK.containsKey(p.externalId()))
        id = sourceId("PARK", TOUR_TO_PARK.get(p.externalId()));
      if (id == null) {
        // Reuse an existing resident pin only when both the name and coordinates agree.
        var resident =
            db.queryForList(
                """
select id from spots where not catalog_managed and name=? and
(latitude-?)*(latitude-?)*111195.0*111195.0+(longitude-?)*(longitude-?)*88700.0*88700.0 <= 900
order by id
""",
                Long.class,
                p.name(),
                p.latitude(),
                p.latitude(),
                p.longitude(),
                p.longitude());
        if (resident.size() == 1) id = resident.getFirst();
      }
      String description = p.kind() + " · " + p.address();
      if (id == null) {
        var keys = new GeneratedKeyHolder();
        db.update(
            connection -> {
              var insert =
                  connection.prepareStatement(
                      "insert into"
                          + " spots(zone_id,name,description,latitude,longitude,catalog_managed)"
                          + " values(?,?,?,?,?,true)",
                      new String[] {"id"});
              insert.setLong(1, zoneId);
              insert.setString(2, p.name());
              insert.setString(3, description);
              insert.setDouble(4, p.latitude());
              insert.setDouble(5, p.longitude());
              return insert;
            },
            keys);
        id = keys.getKey().longValue();
      } else {
        db.update(
            "update spots set zone_id=?,name=?,description=?,latitude=?,longitude=? where id=? and"
                + " catalog_managed",
            zoneId,
            p.name(),
            description,
            p.latitude(),
            p.longitude(),
            id);
      }
      int updated =
          db.update(
              "update spot_sources set"
                  + " source_name=?,address=?,category=?,facilities=?,source_updated=?,image=?,thumbnail=? where"
                  + " source=? and external_id=?",
              p.name(),
              p.address(),
              p.kind(),
              p.facilities(),
              p.updated(),
              p.image(),
              p.thumbnail(),
              p.source(),
              p.externalId());
      if (updated == 0)
        db.update(
            "insert into"
                + " spot_sources(source,external_id,spot_id,source_name,address,category,facilities,source_updated,image,thumbnail)"
                + " values(?,?,?,?,?,?,?,?,?,?)",
            p.source(),
            p.externalId(),
            id,
            p.name(),
            p.address(),
            p.kind(),
            p.facilities(),
            p.updated(),
            p.image(),
            p.thumbnail());
    }
  }

  private long zoneForDistrict(String district) {
    var existing =
        db.queryForList("select id from zones where name=? order by id", Long.class, district);
    if (!existing.isEmpty()) return existing.getFirst();
    // importPlaces holds the same first-zone write lock across all catalog writers.
    long id = db.queryForObject("select max(id)+1 from zones", Long.class);
    db.update("insert into zones(id,name) values(?,?)", id, district);
    return id;
  }

  private Long sourceId(String source, String externalId) {
    return db
        .queryForList(
            "select spot_id from spot_sources where source=? and external_id=?",
            Long.class,
            source,
            externalId)
        .stream()
        .findFirst()
        .orElse(null);
  }

  private static final String PUBLIC_PLACES =
      """
select s.id, s.latitude, s.longitude, x.source, x.external_id, x.source_name, x.address, x.category, x.image, x.thumbnail
from spots s join spot_sources x on x.spot_id=s.id
""";
  private static final String PREFERRED =
      """
 and (x.source='TOUR' or not exists(select 1 from spot_sources t where t.spot_id=s.id and t.source='TOUR'))
""";

  private static PublicPlace place(java.sql.ResultSet row, int index) throws java.sql.SQLException {
    boolean tour = row.getString("source").equals("TOUR");
    String label = row.getString("category");
    String id = row.getString("external_id");
    String type = tour ? ("문화시설".equals(label) ? "14" : "12") : "PARK";
    return new PublicPlace(
        tour ? id : "park-" + id,
        row.getLong("id"),
        type,
        label,
        row.getString("source_name"),
        row.getString("address"),
        row.getDouble("latitude"),
        row.getDouble("longitude"),
        null,
        row.getString("image"),
        row.getString("thumbnail"));
  }

  public List<PublicPlace> inLatitudeRange(double south, double north) {
    return db.query(
        PUBLIC_PLACES + " where s.latitude between ? and ? " + PREFERRED,
        PlaceCatalogRepository::place,
        south,
        north);
  }

  public Optional<PublicPlace> publicPlace(String id) {
    boolean park = id.startsWith("park-");
    return db
        .query(
            PUBLIC_PLACES + " where x.source=? and x.external_id=?",
            PlaceCatalogRepository::place,
            park ? "PARK" : "TOUR",
            park ? id.substring(5) : id)
        .stream()
        .findFirst();
  }

  public Optional<PublicPlace> publicForSpot(long id) {
    return db
        .query(
            PUBLIC_PLACES + " where s.id=? " + PREFERRED + " order by x.external_id",
            PlaceCatalogRepository::place,
            id)
        .stream()
        .findFirst();
  }

  public List<PlaceSourceResponse> sources(long id) {
    return db.query(
        "select source,external_id,source_name,address,category,facilities,source_updated,image from"
            + " spot_sources where spot_id=? order by source",
        DataClassRowMapper.newInstance(PlaceSourceResponse.class),
        id);
  }
}
