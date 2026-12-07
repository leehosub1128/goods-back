package rema.albaapp.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import rema.albaapp.entity.Announcement;

import java.util.List;

public interface AnnouncementRepository extends JpaRepository<Announcement, Long> {

    List<Announcement> findAllByWorkPlaceId(Long workPlaceId);

    @Query("select a from Announcement a where a.workPlace.id = :workplaceId")
    List<Announcement> findByWorkPlaceId(@Param("workplaceId") Long workplaceId);
}
