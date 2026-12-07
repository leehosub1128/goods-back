package com.duribeon.repository;

import com.duribeon.entity.Zone;
import jakarta.persistence.LockModeType;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;

public interface ZoneRepository extends JpaRepository<Zone, Long> {
  // Serialize resident submissions, including ones on opposite sides of a zone boundary.
  @Lock(LockModeType.PESSIMISTIC_WRITE)
  Optional<Zone> findFirstByOrderByIdAsc();

  List<Zone> findAllByOrderById();
}
