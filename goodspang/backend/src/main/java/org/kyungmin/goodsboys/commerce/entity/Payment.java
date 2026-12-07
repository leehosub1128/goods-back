package org.kyungmin.goodsboys.commerce.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.OneToOne;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;
import lombok.AccessLevel;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.time.LocalDateTime;

@Entity
@Getter
@Table(name = "payment")
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class Payment {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "payment_id")
    private Long paymentId;

    @OneToOne
    @JoinColumn(name = "order_id", nullable = false, unique = true)
    private Orders order;

    @Column(name = "payment_key", length = 255)
    private String paymentKey;

    @Column(name = "payment_method", length = 100)
    private String paymentMethod;

    @Column(name = "virtual_account_secret", length = 100)
    private String virtualAccountSecret;

    @Column(name = "virtual_account_number", length = 30)
    private String virtualAccountNumber;

    @Column(name = "virtual_account_bank_code", length = 10)
    private String virtualAccountBankCode;

    @Column(name = "virtual_account_due_date", length = 50)
    private String virtualAccountDueDate;

    @Enumerated(EnumType.STRING)
    @Column(name = "payment_status", nullable = false, length = 30)
    private PaymentStatus paymentStatus;

    @Column(name = "paid_amount", nullable = false, precision = 10, scale = 2)
    private BigDecimal paidAmount;

    @Column(name = "pg_provider", length = 100)
    private String pgProvider;

    @Column(name = "approved_at")
    private LocalDateTime approvedAt;

    @Column(name = "canceled_at")
    private LocalDateTime canceledAt;

    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @Column(name = "updated_at", nullable = false)
    private LocalDateTime updatedAt;

    @Builder
    public Payment(Orders order,
                   String paymentKey,
                   String paymentMethod,
                   String virtualAccountSecret,
                   String virtualAccountNumber,
                   String virtualAccountBankCode,
                   String virtualAccountDueDate,
                   PaymentStatus paymentStatus,
                   BigDecimal paidAmount,
                   String pgProvider,
                   LocalDateTime approvedAt,
                   LocalDateTime canceledAt) {
        this.order = order;
        this.paymentKey = paymentKey;
        this.paymentMethod = paymentMethod;
        this.virtualAccountSecret = virtualAccountSecret;
        this.virtualAccountNumber = virtualAccountNumber;
        this.virtualAccountBankCode = virtualAccountBankCode;
        this.virtualAccountDueDate = virtualAccountDueDate;
        this.paymentStatus = paymentStatus;
        this.paidAmount = paidAmount;
        this.pgProvider = pgProvider;
        this.approvedAt = approvedAt;
        this.canceledAt = canceledAt;
    }

    @PrePersist
    protected void onCreate() {
        LocalDateTime now = LocalDateTime.now();
        this.createdAt = now;
        this.updatedAt = now;
        if (this.paymentStatus == null) {
            this.paymentStatus = PaymentStatus.READY;
        }
        if (this.paidAmount == null) {
            this.paidAmount = BigDecimal.ZERO;
        }
    }

    @PreUpdate
    protected void onUpdate() {
        this.updatedAt = LocalDateTime.now();
    }

    public void updateStatus(PaymentStatus paymentStatus, LocalDateTime approvedAt, LocalDateTime canceledAt) {
        this.paymentStatus = paymentStatus;
        this.approvedAt = approvedAt;
        this.canceledAt = canceledAt;
    }
}
