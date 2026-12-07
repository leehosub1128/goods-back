package com.duribeon.repository;

import com.duribeon.entity.Mission;
import jakarta.persistence.LockModeType;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;

public interface MissionRepository extends JpaRepository<Mission, Long> {
  @Lock(LockModeType.PESSIMISTIC_WRITE)
  @Query("select item from Mission item where item.id=:id")
  Optional<Mission> lockById(long id);

  List<Mission> findAllByOrderById();

  List<Mission> findByZoneIdOrderById(long zoneId);
}
