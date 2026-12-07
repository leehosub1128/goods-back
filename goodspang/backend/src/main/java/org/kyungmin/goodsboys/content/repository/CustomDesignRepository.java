package org.kyungmin.goodsboys.content.repository;

import org.kyungmin.goodsboys.content.entity.AiDesignDocument;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

@Repository
public interface CustomDesignRepository extends JpaRepository<AiDesignDocument, String> {
}
