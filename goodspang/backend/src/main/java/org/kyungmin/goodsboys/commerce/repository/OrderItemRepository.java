package org.kyungmin.goodsboys.commerce.repository;

import org.kyungmin.goodsboys.commerce.entity.OrderItem;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface OrderItemRepository extends JpaRepository<OrderItem, Long> {

    List<OrderItem> findByOrderOrderIdOrderByCreatedAtAsc(Long orderId);

    @org.springframework.data.jpa.repository.Query("""
        select i.order.orderId from OrderItem i
        where i.order.member.memberId = :member and i.product = :product and i.designPreviewImageUrl = :image
          and i.order.orderStatus in (org.kyungmin.goodsboys.commerce.entity.OrderStatus.PAID,
            org.kyungmin.goodsboys.commerce.entity.OrderStatus.PREPARING, org.kyungmin.goodsboys.commerce.entity.OrderStatus.PRODUCING,
            org.kyungmin.goodsboys.commerce.entity.OrderStatus.SHIPPED, org.kyungmin.goodsboys.commerce.entity.OrderStatus.DELIVERED)
          and exists (select p.paymentId from Payment p where p.order = i.order and p.paymentStatus = org.kyungmin.goodsboys.commerce.entity.PaymentStatus.PAID)
        order by i.order.orderId desc
        """)
    List<Long> paidPrintOrders(Long member, org.kyungmin.goodsboys.commerce.entity.Product product, String image);

    java.util.Optional<OrderItem> findFirstByOrderMemberMemberIdAndProductAndDesignPreviewImageUrlAndOrderOrderStatusOrderByOrderItemIdDesc(
            Long member, org.kyungmin.goodsboys.commerce.entity.Product product, String image,
            org.kyungmin.goodsboys.commerce.entity.OrderStatus status);
}
