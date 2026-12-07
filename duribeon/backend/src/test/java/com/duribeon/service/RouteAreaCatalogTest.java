package com.duribeon.service;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

import com.duribeon.repository.PlaceCatalogRepository;
import java.io.IOException;
import java.time.Duration;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.ObjectMapper;

@SpringBootTest
@Transactional
class RouteAreaCatalogTest {
  @Autowired PlaceCatalogRepository catalog;
  @Autowired ObjectMapper json;
  @Autowired JdbcTemplate db;

  @Test
  void curatedCatalogSurvivesRestartRefreshAndRouteRequests() throws Exception {
    var repository = mock(PlaceCatalogRepository.class);
    var service = spy(new PlaceCatalogService(repository, json, "fixture", false));
    service.run(null);
    service.syncTourism();
    service.ensureRouteArea(37.32, 126.83);
    assertEquals("IMPORT_DISABLED", service.status().get("state"));
    verifyNoInteractions(repository);
    verify(service, never()).tourBody(anyString(), anyString(), any());
  }

  @Test
  void firstVisitFetchesRoundedAreaAndOverlappingCellsReuseDistrictAndSpot() throws Exception {
    var service = spy(new PlaceCatalogService(catalog, json, "fixture", true));
    var body =
        json.readTree(
            """
            {"totalCount":2,"items":{"item":[
              {"contentid":"route-seoul-museum","title":"동네미술관","contenttypeid":"14",
               "addr1":"서울특별시 중구 동네길 1","mapy":"37.561","mapx":"126.981"},
              {"contentid":"route-too-far","title":"다른 지역","contenttypeid":"14",
               "addr1":"제주특별자치도 제주시 제주로 2","mapy":"33.5","mapx":"126.59"}
            ]}}
            """);
    doReturn(body).when(service).tourBody(eq("locationBasedList2"), endsWith("=14"), any());
    doThrow(new IOException("fixture"))
        .when(service)
        .tourBody(eq("locationBasedList2"), endsWith("=12"), any());

    service.ensureRouteArea(37.56212, 126.98234);
    long spot = catalog.publicPlace("route-seoul-museum").orElseThrow().spotId();
    assertTrue(catalog.publicPlace("route-too-far").isEmpty());
    assertEquals(
        "서울특별시 중구",
        db.queryForObject(
            "select z.name from zones z join spots s on z.id=s.zone_id where s.id=?",
            String.class,
            spot));
    service.ensureRouteArea(37.56213, 126.98239);
    var params = ArgumentCaptor.forClass(String.class);
    verify(service, times(2))
        .tourBody(eq("locationBasedList2"), params.capture(), eq(Duration.ofMillis(2500)));
    assertTrue(
        params.getAllValues().stream().allMatch(q -> q.contains("&mapX=126.98&mapY=37.56&")));

    service.ensureRouteArea(37.566, 126.982);
    assertEquals(spot, catalog.publicPlace("route-seoul-museum").orElseThrow().spotId());
    assertEquals(
        1, db.queryForObject("select count(*) from zones where name='서울특별시 중구'", Integer.class));
    assertEquals(List.of("TOUR"), catalog.sources(spot).stream().map(s -> s.source()).toList());
  }
}
