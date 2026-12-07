package org.kyungmin.goodsboys.commerce.repository;

import org.kyungmin.goodsboys.commerce.entity.Product;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

@Repository
public interface ProductRepository extends JpaRepository<Product, Long> {
    // Use the same transaction lock as the retail SQL importer before checking seed identities.
    @org.springframework.data.jpa.repository.Query(value = "SELECT 1 FROM pg_advisory_xact_lock(24611, 301)", nativeQuery = true)
    int lockRetailCatalog();

    boolean existsByThumbnailUrl(String thumbnailUrl);

    @org.springframework.data.jpa.repository.Lock(jakarta.persistence.LockModeType.PESSIMISTIC_WRITE)
    java.util.List<Product> findByStatusAndHashtagsContaining(
            org.kyungmin.goodsboys.commerce.entity.ProductStatus status, String tag);
    java.util.Optional<Product> findFirstByHashtagsAndStatusOrderByProductIdAsc(String hashtags,
            org.kyungmin.goodsboys.commerce.entity.ProductStatus status);
    @org.springframework.data.jpa.repository.Modifying
    @org.springframework.data.jpa.repository.Query("""
        update Product p set p.status = org.kyungmin.goodsboys.commerce.entity.ProductStatus.HIDDEN,
            p.updatedAt = local datetime
        where p.thumbnailUrl in :images and p.hashtags like '%#GP26컬렉션 #gp26-design-%'
          and p.status in (org.kyungmin.goodsboys.commerce.entity.ProductStatus.SALE,
                           org.kyungmin.goodsboys.commerce.entity.ProductStatus.SOLD_OUT)
        """)
    int retirePaperPrints(@org.springframework.data.repository.query.Param("images") java.util.Collection<String> images);

    @org.springframework.data.jpa.repository.EntityGraph(attributePaths = "category")
    @org.springframework.data.jpa.repository.Query("""
        select p from Product p where p.productId in :ids
        and p.status in (org.kyungmin.goodsboys.commerce.entity.ProductStatus.SALE,
                         org.kyungmin.goodsboys.commerce.entity.ProductStatus.SOLD_OUT)
        """)
    java.util.List<Product> findPublicByIds(@org.springframework.data.repository.query.Param("ids") java.util.Collection<Long> ids);

    @org.springframework.data.jpa.repository.EntityGraph(attributePaths = "category")
    @org.springframework.data.jpa.repository.Query(value = """
        select p from Product p left join p.category c
        where p.status in (org.kyungmin.goodsboys.commerce.entity.ProductStatus.SALE, org.kyungmin.goodsboys.commerce.entity.ProductStatus.SOLD_OUT)
          and not (p.name = '디자인 요청 기본 상품' and coalesce(c.name, '') = '디자인 요청' and p.salePrice = 0)
          and (lower(p.name) like lower(concat('%', :keyword, '%')) or lower(coalesce(p.hashtags, '')) like lower(concat('%', :keyword, '%')) or lower(coalesce(p.description, '')) like lower(concat('%', :keyword, '%')) or lower(c.name) like lower(concat('%', :keyword, '%')))
          and (lower(p.name) like lower(concat('%', :category, '%')) or lower(c.name) like lower(concat('%', :category, '%')))
        order by case when :popular = true then (select count(l) from ProductLike l where l.product = p) else 0 end desc, p.productId desc
        """, countQuery = """
        select count(p) from Product p left join p.category c
        where p.status in (org.kyungmin.goodsboys.commerce.entity.ProductStatus.SALE, org.kyungmin.goodsboys.commerce.entity.ProductStatus.SOLD_OUT)
          and not (p.name = '디자인 요청 기본 상품' and coalesce(c.name, '') = '디자인 요청' and p.salePrice = 0)
          and (lower(p.name) like lower(concat('%', :keyword, '%')) or lower(coalesce(p.hashtags, '')) like lower(concat('%', :keyword, '%')) or lower(coalesce(p.description, '')) like lower(concat('%', :keyword, '%')) or lower(c.name) like lower(concat('%', :keyword, '%')))
          and (lower(p.name) like lower(concat('%', :category, '%')) or lower(c.name) like lower(concat('%', :category, '%')))
        """)
    org.springframework.data.domain.Page<Product> search(@org.springframework.data.repository.query.Param("keyword") String keyword,
        @org.springframework.data.repository.query.Param("category") String category,
        @org.springframework.data.repository.query.Param("popular") boolean popular, org.springframework.data.domain.Pageable pageable);
}
