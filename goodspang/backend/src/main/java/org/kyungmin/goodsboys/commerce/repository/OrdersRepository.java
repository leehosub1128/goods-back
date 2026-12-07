package org.kyungmin.goodsboys.commerce.repository;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.Collection;
import java.util.List;
import java.util.Optional;

import jakarta.persistence.LockModeType;

import org.kyungmin.goodsboys.commerce.entity.OrderStatus;
import org.kyungmin.goodsboys.commerce.entity.Orders;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

@Repository
public interface OrdersRepository extends JpaRepository<Orders, Long> {

    List<Orders> findByMemberMemberIdOrderByOrderedAtDesc(Long memberId);

    List<Orders> findAllByOrderByOrderedAtDesc();

    Optional<Orders> findByOrderNumber(String orderNumber);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select o from Orders o where o.orderNumber = :orderNumber")
    Optional<Orders> findByOrderNumberForUpdate(@Param("orderNumber") String orderNumber);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select o from Orders o where o.orderId = :orderId")
    Optional<Orders> findByIdForUpdate(@Param("orderId") Long orderId);

    long countByOrderStatus(OrderStatus orderStatus);

    @Query("select coalesce(sum(o.totalPrice), 0) from Orders o where o.orderStatus in :statuses")
    BigDecimal sumTotalPriceByStatuses(@Param("statuses") Collection<OrderStatus> statuses);

    @Modifying
    @Query("update Orders o set o.orderStatus = :newStatus, o.updatedAt = CURRENT_TIMESTAMP " +
            "where o.orderStatus = :currentStatus and o.orderedAt < :cutoff " +
            "and not exists (select 1 from Payment p where p.order = o)")
    int cancelStaleOrders(
            @Param("currentStatus") OrderStatus currentStatus,
            @Param("newStatus") OrderStatus newStatus,
            @Param("cutoff") LocalDateTime cutoff
    );
}
