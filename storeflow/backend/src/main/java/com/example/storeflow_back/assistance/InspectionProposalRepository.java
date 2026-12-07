package com.example.storeflow_back.assistance;

import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.*;
import java.util.*;

public interface InspectionProposalRepository extends JpaRepository<InspectionProposal, Long> {
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    Optional<InspectionProposal> findByProposalIdAndStoreId(Long proposalId, Long storeId);
    List<InspectionProposal> findTop20ByStoreIdOrderByCreatedAtDesc(Long storeId);
}
