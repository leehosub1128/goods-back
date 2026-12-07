package rema.albaapp.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import rema.albaapp.entity.WorkPlace;

import java.util.List;
import java.util.Optional;

public interface WorkPlaceRepository extends JpaRepository<WorkPlace, Long> {
    Optional<WorkPlace> findById(Long Id);
    boolean existsByname(String name);
    boolean existsBybusinessnumber(String businessnumber);

    Optional<WorkPlace> findByJoinCode(String joinCode);
    boolean existsByJoinCode(String joinCode);

    Optional<WorkPlace> findByQrToken(String qrToken);
    boolean existsByQrToken(String qrToken);
}
