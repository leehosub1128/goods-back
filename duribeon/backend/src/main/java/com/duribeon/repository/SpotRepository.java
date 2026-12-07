package com.duribeon.repository;

import com.duribeon.entity.Spot;
import jakarta.persistence.LockModeType;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;

public interface SpotRepository extends JpaRepository<Spot, Long> {
  List<Spot> findByLatitudeBetweenOrderById(double south, double north);

  @Lock(LockModeType.PESSIMISTIC_WRITE)
  @Query("select item from Spot item where item.id=:id")
  Optional<Spot> lockById(long id);
}
