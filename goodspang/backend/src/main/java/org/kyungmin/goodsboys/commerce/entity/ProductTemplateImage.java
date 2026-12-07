package org.kyungmin.goodsboys.commerce.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;
import lombok.AccessLevel;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

@Entity
@Getter
@Table(name = "product_template_image")
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class ProductTemplateImage {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "template_image_id")
    private Long templateImageId;

    @ManyToOne
    @JoinColumn(name = "product_id", nullable = false)
    private Product product;

    @Column(name = "template_name", nullable = false, length = 255)
    private String templateName;

    @Column(name = "image_url", nullable = false, columnDefinition = "TEXT")
    private String imageUrl;

    @Column(name = "printable_area_json", columnDefinition = "TEXT")
    private String printableAreaJson;

    @Column
    private Integer width;

    @Column
    private Integer height;

    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @Builder
    public ProductTemplateImage(Product product,
                                String templateName,
                                String imageUrl,
                                String printableAreaJson,
                                Integer width,
                                Integer height) {
        this.product = product;
        this.templateName = templateName;
        this.imageUrl = imageUrl;
        this.printableAreaJson = printableAreaJson;
        this.width = width;
        this.height = height;
    }

    @PrePersist
    protected void onCreate() {
        this.createdAt = LocalDateTime.now();
    }
}
