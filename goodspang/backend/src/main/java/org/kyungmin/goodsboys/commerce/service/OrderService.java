package org.kyungmin.goodsboys.commerce.service;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.kyungmin.goodsboys.commerce.dto.OrderDto;
import org.kyungmin.goodsboys.commerce.entity.CustomProduct;
import org.kyungmin.goodsboys.commerce.entity.Member;
import org.kyungmin.goodsboys.commerce.entity.OrderItem;
import org.kyungmin.goodsboys.commerce.entity.OrderStatus;
import org.kyungmin.goodsboys.commerce.entity.Orders;
import org.kyungmin.goodsboys.commerce.entity.Payment;
import org.kyungmin.goodsboys.commerce.entity.PaymentStatus;
import org.kyungmin.goodsboys.commerce.entity.Product;
import org.kyungmin.goodsboys.commerce.repository.CustomProductRepository;
import org.kyungmin.goodsboys.commerce.repository.MemberRepository;
import org.kyungmin.goodsboys.commerce.repository.OrderItemRepository;
import org.kyungmin.goodsboys.commerce.repository.OrdersRepository;
import org.kyungmin.goodsboys.commerce.repository.PaymentRepository;
import org.kyungmin.goodsboys.commerce.repository.ProductRepository;
import org.kyungmin.goodsboys.common.exception.CustomException;
import org.kyungmin.goodsboys.common.exception.ErrorCode;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.client.RestClientException;

import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.LocalDateTime;
import java.util.EnumSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

@Slf4j
@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class OrderService {

    private final OrdersRepository ordersRepository;
    private final OrderItemRepository orderItemRepository;
    private final PaymentRepository paymentRepository;
    private final MemberRepository memberRepository;
    private final ProductRepository productRepository;
    private final CustomProductRepository customProductRepository;
    private final TossPaymentClient tossPaymentClient;

    @Value("${app.order.payment-waiting-timeout-minutes:30}")
    private int paymentWaitingTimeoutMinutes;

    @Value("${app.order.live-checkout-enabled:false}")
    private boolean liveCheckoutEnabled;

    private void requireLiveCheckout() {
        if (!liveCheckoutEnabled) throw new CustomException(ErrorCode.LIVE_CHECKOUT_DISABLED);
    }

    // Admin status transitions: current AND target must both be in this set (and differ). No ordering
    // is enforced beyond that -- admins may need to correct mistakes, so e.g. DELIVERED -> PREPARING
    // is allowed. PAYMENT_WAITING/CANCELED/REFUNDED are deliberately excluded as endpoints admins don't
    // hand-drive.
    private static final Set<OrderStatus> ADMIN_TRANSITIONABLE_STATUSES = EnumSet.of(
            OrderStatus.PAID, OrderStatus.PREPARING, OrderStatus.PRODUCING, OrderStatus.SHIPPED, OrderStatus.DELIVERED);

    public List<OrderDto.OrderResponse> getOrdersByMember(Long memberId) {
        return ordersRepository.findByMemberMemberIdOrderByOrderedAtDesc(memberId)
                .stream()
                .map(this::toOrderResponse)
                .toList();
    }

    public OrderDto.OrderResponse getOrder(Long memberId, Long orderId) {
        Orders order = ordersRepository.findById(orderId)
                .orElseThrow(() -> new CustomException(ErrorCode.CONTENT_NOT_FOUND));
        if (!order.getMember().getMemberId().equals(memberId)) {
            throw new CustomException(ErrorCode.CONTENT_NOT_FOUND);
        }
        return toOrderResponse(order);
    }

    @Transactional
    public OrderDto.OrderResponse createOrder(Long memberId, OrderDto.CreateOrderRequest request) {
        requireLiveCheckout();
        Member member = memberRepository.findById(memberId)
                .orElseThrow(() -> new CustomException(ErrorCode.MEMBER_NOT_FOUND));

        List<ResolvedOrderLine> resolvedLines = request.getItems().stream()
                .map(item -> resolveOrderLine(memberId, item))
                .toList();
        BigDecimal itemSubtotal = BigDecimal.ZERO;
        for (int i = 0; i < request.getItems().size(); i++) {
            itemSubtotal = itemSubtotal.add(resolvedLines.get(i).unitPrice()
                    .multiply(BigDecimal.valueOf(request.getItems().get(i).getQuantity())));
        }
        BigDecimal totalPrice = itemSubtotal.add(shippingFee(itemSubtotal));

        Orders order = Orders.builder()
                .member(member)
                .orderNumber(UUID.randomUUID().toString())
                .totalPrice(totalPrice)
                .orderStatus(OrderStatus.PAYMENT_WAITING)
                .receiverName(request.getReceiverName())
                .receiverPhone(request.getReceiverPhone())
                .postalCode(request.getPostalCode())
                .address1(request.getAddress1())
                .address2(request.getAddress2())
                .requestMessage(request.getRequestMessage())
                .build();

        Orders savedOrder = ordersRepository.save(order);

        for (int i = 0; i < request.getItems().size(); i++) {
            OrderDto.CreateOrderItemRequest itemRequest = request.getItems().get(i);
            ResolvedOrderLine line = resolvedLines.get(i);
            BigDecimal itemTotalPrice = line.unitPrice().multiply(BigDecimal.valueOf(itemRequest.getQuantity()));

            orderItemRepository.save(OrderItem.builder()
                    .order(savedOrder)
                    .product(line.product())
                    .customProduct(line.customProduct())
                    .productNameSnapshot(line.productName())
                    .optionSummaryJson(itemRequest.getOptionSummaryJson())
                    .designSnapshotJson(line.customProduct() != null
                            ? line.customProduct().getDesignSnapshotJson() : null)
                    .designPreviewImageUrl(line.customProduct() != null
                            ? line.customProduct().getFinalImageUrl() : null)
                    .quantity(itemRequest.getQuantity())
                    .unitPrice(line.unitPrice())
                    .totalPrice(itemTotalPrice)
                    .build());
        }

        return getOrder(memberId, savedOrder.getOrderId());
    }

    private ResolvedOrderLine resolveOrderLine(Long memberId, OrderDto.CreateOrderItemRequest request) {
        validateExclusiveTarget(request.getProductId(), request.getCustomProductId());
        if (request.getProductId() != null) {
            Product product = productRepository.findById(request.getProductId())
                    .orElseThrow(() -> new CustomException(ErrorCode.CONTENT_NOT_FOUND));
            PurchaseEligibility.requireSale(product);
            CustomProduct source = customProductRepository.findByPublishedProductId(product.getProductId()).orElse(null);
            return new ResolvedOrderLine(product, source, product.getSalePrice(), product.getName());
        }

        CustomProduct customProduct = customProductRepository.findById(request.getCustomProductId())
                .orElseThrow(() -> new CustomException(ErrorCode.CONTENT_NOT_FOUND));
        if (!customProduct.getMember().getMemberId().equals(memberId)) {
            throw new CustomException(ErrorCode.ACCESS_DENIED);
        }
        PurchaseEligibility.requireApproved(customProduct);
        Product product = customProduct.getProduct();
        BigDecimal price = customProduct.getFinalPrice() != null
                ? customProduct.getFinalPrice()
                : product.getSalePrice();
        return new ResolvedOrderLine(product, customProduct, price, product.getName());
    }

    private BigDecimal shippingFee(BigDecimal itemSubtotal) {
        return itemSubtotal.compareTo(new BigDecimal("30000")) >= 0
                ? BigDecimal.ZERO
                : new BigDecimal("3000");
    }

    private record ResolvedOrderLine(Product product, CustomProduct customProduct, BigDecimal unitPrice, String productName) {}

    private Product printLicenseProduct() {
        return productRepository.findFirstByHashtagsAndStatusOrderByProductIdAsc(CharacterPrints.SKU,
                org.kyungmin.goodsboys.commerce.entity.ProductStatus.HIDDEN)
                .orElseThrow(() -> new CustomException(ErrorCode.CONTENT_NOT_FOUND));
    }

    @Transactional
    public OrderDto.OrderResponse createCharacterOrder(Long memberId, String slug) {
        requireLiveCheckout();
        String title = CharacterPrints.title(slug);
        Member member = memberRepository.findByIdForUpdate(memberId)
                .orElseThrow(() -> new CustomException(ErrorCode.MEMBER_NOT_FOUND));
        Product product = printLicenseProduct();
        String image = CharacterPrints.preview(slug);
        var paid = orderItemRepository.paidPrintOrders(memberId, product, image);
        if (!paid.isEmpty()) return getOrder(memberId, paid.getFirst());
        var waiting = orderItemRepository.findFirstByOrderMemberMemberIdAndProductAndDesignPreviewImageUrlAndOrderOrderStatusOrderByOrderItemIdDesc(
                memberId, product, image, OrderStatus.PAYMENT_WAITING);
        if (waiting.isPresent()) return toOrderResponse(waiting.get().getOrder());
        var order = ordersRepository.save(Orders.builder().member(member).orderNumber(UUID.randomUUID().toString())
                .totalPrice(CharacterPrints.PRICE).orderStatus(OrderStatus.PAYMENT_WAITING)
                .receiverName("디지털 디자인").receiverPhone("").build());
        orderItemRepository.save(OrderItem.builder().order(order).product(product).productNameSnapshot(title)
                .designPreviewImageUrl(image).quantity(1).unitPrice(CharacterPrints.PRICE).totalPrice(CharacterPrints.PRICE).build());
        return toOrderResponse(order);
    }

    public void requireCharacterPurchase(Long memberId, String slug) {
        CharacterPrints.title(slug);
        if (orderItemRepository.paidPrintOrders(memberId, printLicenseProduct(), CharacterPrints.preview(slug)).isEmpty())
            throw new CustomException(ErrorCode.ACCESS_DENIED);
    }

    @Transactional
    public OrderDto.OrderResponse confirmPayment(Long memberId, String orderNumber, String paymentKey, BigDecimal amount) {
        requireLiveCheckout();
        Orders order = ordersRepository.findByOrderNumberForUpdate(orderNumber)
                .orElseThrow(() -> new CustomException(ErrorCode.CONTENT_NOT_FOUND));

        if (!order.getMember().getMemberId().equals(memberId)) {
            throw new CustomException(ErrorCode.CONTENT_NOT_FOUND);
        }

        if (order.getOrderStatus() == OrderStatus.PAID) {
            return getOrder(memberId, order.getOrderId());
        }
        if (order.getOrderStatus() != OrderStatus.PAYMENT_WAITING) {
            throw new CustomException(ErrorCode.PAYMENT_VERIFICATION_FAILED);
        }

        var existingPayment = paymentRepository.findByOrderOrderId(order.getOrderId());
        if (existingPayment.isPresent()) {
            Payment payment = existingPayment.orElseThrow();
            if (order.getOrderStatus() == OrderStatus.PAYMENT_WAITING
                    && payment.getPaymentStatus() == PaymentStatus.READY
                    && paymentKey.equals(payment.getPaymentKey())) {
                return getOrder(memberId, order.getOrderId());
            }
            throw new CustomException(ErrorCode.PAYMENT_VERIFICATION_FAILED);
        }

        if (order.getTotalPrice().compareTo(amount) != 0) {
            throw new CustomException(ErrorCode.PAYMENT_VERIFICATION_FAILED);
        }

        Map<String, Object> confirmed;
        try {
            confirmed = tossPaymentClient.confirmPayment(paymentKey, orderNumber, amount);
        } catch (RestClientException e) {
            log.warn("Toss confirm failed. orderNumber={}, paymentKey={}", orderNumber, paymentKey, e);
            throw new CustomException(ErrorCode.PAYMENT_VERIFICATION_FAILED);
        }

        if (confirmed == null || confirmed.get("totalAmount") == null) {
            throw new CustomException(ErrorCode.PAYMENT_VERIFICATION_FAILED);
        }
        String tossStatus = (String) confirmed.get("status");
        BigDecimal confirmedAmount = new BigDecimal(String.valueOf(confirmed.get("totalAmount")));
        if (confirmedAmount.compareTo(order.getTotalPrice()) != 0
                || !paymentKey.equals(confirmed.get("paymentKey"))) {
            throw new CustomException(ErrorCode.PAYMENT_VERIFICATION_FAILED);
        }
        if (!"DONE".equals(tossStatus)) {
            if ("WAITING_FOR_DEPOSIT".equals(tossStatus)) {
                log.info("Toss confirm is waiting for virtual account deposit. orderNumber={}, paymentKey={}",
                        orderNumber, paymentKey);
                recordPendingDepositPayment(order, confirmed);
                return getOrder(memberId, order.getOrderId());
            }
            log.warn("Toss confirm returned non-DONE status. orderNumber={}, paymentKey={}, status={}",
                    orderNumber, paymentKey, tossStatus);
            throw new CustomException(ErrorCode.PAYMENT_VERIFICATION_FAILED);
        }

        paymentRepository.save(Payment.builder()
                .order(order)
                .paymentKey((String) confirmed.get("paymentKey"))
                .paymentMethod((String) confirmed.get("method"))
                .paymentStatus(PaymentStatus.PAID)
                .paidAmount(confirmedAmount)
                .pgProvider("TOSS")
                .approvedAt(LocalDateTime.now())
                .canceledAt(null)
                .build());

        order.changeStatus(OrderStatus.PAID);

        return getOrder(memberId, order.getOrderId());
    }

    @Transactional
    public void cancelMyOrder(Long memberId, Long orderId) {
        Orders order = ordersRepository.findByIdForUpdate(orderId)
                .orElseThrow(() -> new CustomException(ErrorCode.CONTENT_NOT_FOUND));

        if (!order.getMember().getMemberId().equals(memberId)) {
            throw new CustomException(ErrorCode.ACCESS_DENIED);
        }

        if (order.getOrderStatus() == OrderStatus.PAYMENT_WAITING) {
            // 가상계좌 주문은 입금 대기 Payment(READY, paymentKey 보유)가 이미 있음 —
            // 주문만 취소하면 Toss 쪽 계좌가 열린 채 남아 입금이 미아가 되므로 함께 취소한다.
            paymentRepository.findByOrderOrderId(order.getOrderId()).ifPresent(payment -> {
                if (payment.getPaymentKey() != null) {
                    try {
                        tossPaymentClient.cancelPayment(payment.getPaymentKey(), "구매자 요청 취소");
                    } catch (RestClientException e) {
                        log.warn("Toss cancel failed. orderId={}, paymentKey={}", orderId, payment.getPaymentKey(), e);
                        throw new CustomException(ErrorCode.PAYMENT_VERIFICATION_FAILED);
                    }
                    payment.updateStatus(PaymentStatus.CANCELED, payment.getApprovedAt(), LocalDateTime.now());
                }
            });
            order.changeStatus(OrderStatus.CANCELED);
            return;
        }

        if (order.getOrderStatus() == OrderStatus.PAID) {
            Payment payment = paymentRepository.findByOrderOrderId(order.getOrderId())
                    .orElseThrow(() -> new CustomException(ErrorCode.INVALID_INPUT));
            String paymentKey = payment.getPaymentKey();
            if (paymentKey == null) {
                throw new CustomException(ErrorCode.INVALID_INPUT);
            }

            try {
                tossPaymentClient.cancelPayment(paymentKey, "구매자 요청 취소");
            } catch (RestClientException e) {
                log.warn("Toss cancel failed. orderId={}, paymentKey={}", orderId, paymentKey, e);
                throw new CustomException(ErrorCode.PAYMENT_VERIFICATION_FAILED);
            }

            order.changeStatus(OrderStatus.REFUNDED);
            payment.updateStatus(PaymentStatus.REFUNDED, payment.getApprovedAt(), LocalDateTime.now());
            return;
        }

        throw new CustomException(ErrorCode.INVALID_INPUT);
    }

    public List<OrderDto.OrderResponse> getAllOrdersForAdmin() {
        return ordersRepository.findAllByOrderByOrderedAtDesc()
                .stream()
                .map(this::toOrderResponse)
                .toList();
    }

    @Transactional
    public OrderDto.OrderResponse updateOrderStatusByAdmin(Long orderId, OrderStatus targetStatus) {
        Orders order = ordersRepository.findByIdForUpdate(orderId)
                .orElseThrow(() -> new CustomException(ErrorCode.CONTENT_NOT_FOUND));

        OrderStatus currentStatus = order.getOrderStatus();
        if (currentStatus == targetStatus
                || !ADMIN_TRANSITIONABLE_STATUSES.contains(currentStatus)
                || !ADMIN_TRANSITIONABLE_STATUSES.contains(targetStatus)) {
            throw new CustomException(ErrorCode.INVALID_INPUT);
        }

        order.changeStatus(targetStatus);
        return toOrderResponse(order);
    }

    private void recordPendingDepositPayment(Orders order, Map<String, Object> confirmed) {
        if (paymentRepository.findByOrderOrderId(order.getOrderId()).isPresent()) {
            return;
        }

        String secret = (String) confirmed.get("secret");
        if (secret == null || secret.isBlank()) {
            throw new CustomException(ErrorCode.PAYMENT_VERIFICATION_FAILED);
        }
        Object accountValue = confirmed.get("virtualAccount");
        if (!(accountValue instanceof Map<?, ?> account)) {
            throw new CustomException(ErrorCode.PAYMENT_VERIFICATION_FAILED);
        }
        if (!(account.get("accountNumber") instanceof String accountNumber) || accountNumber.isBlank()) {
            throw new CustomException(ErrorCode.PAYMENT_VERIFICATION_FAILED);
        }
        BigDecimal expectedAmount = new BigDecimal(String.valueOf(confirmed.get("totalAmount")));

        paymentRepository.saveAndFlush(Payment.builder()
                        .order(order)
                        .paymentKey((String) confirmed.get("paymentKey"))
                        .paymentMethod((String) confirmed.get("method"))
                        .virtualAccountSecret(secret)
                        .virtualAccountNumber(accountNumber)
                        .virtualAccountBankCode((String) account.get("bankCode"))
                        .virtualAccountDueDate((String) account.get("dueDate"))
                        .paymentStatus(PaymentStatus.READY)
                        .paidAmount(expectedAmount)
                        .pgProvider("TOSS")
                        .approvedAt(null)
                        .canceledAt(null)
                        .build());
    }

    @Transactional
    public void handleDepositCallback(String orderNumber, String secret, String status) {
        Orders order = ordersRepository.findByOrderNumberForUpdate(orderNumber)
                .orElseThrow(() -> new CustomException(ErrorCode.CONTENT_NOT_FOUND));
        Payment payment = paymentRepository.findByOrderOrderId(order.getOrderId())
                .orElseThrow(() -> new CustomException(ErrorCode.CONTENT_NOT_FOUND));
        String savedSecret = payment.getVirtualAccountSecret();
        if (secret == null || secret.isBlank() || savedSecret == null
                || !MessageDigest.isEqual(secret.getBytes(StandardCharsets.UTF_8),
                        savedSecret.getBytes(StandardCharsets.UTF_8))) {
            throw new CustomException(ErrorCode.ACCESS_DENIED);
        }

        if ("DONE".equals(status)) {
            if (order.getOrderStatus() == OrderStatus.PAID && payment.getPaymentStatus() == PaymentStatus.PAID) {
                return;
            }
            if (order.getOrderStatus() != OrderStatus.PAYMENT_WAITING
                    || payment.getPaymentStatus() != PaymentStatus.READY) {
                throw new CustomException(ErrorCode.INVALID_INPUT);
            }
            payment.updateStatus(PaymentStatus.PAID, LocalDateTime.now(), null);
            order.changeStatus(OrderStatus.PAID);
            return;
        }

        if ("WAITING_FOR_DEPOSIT".equals(status)) {
            if (order.getOrderStatus() == OrderStatus.PAID && payment.getPaymentStatus() == PaymentStatus.PAID) {
                payment.updateStatus(PaymentStatus.READY, null, null);
                order.changeStatus(OrderStatus.PAYMENT_WAITING);
            }
            return;
        }

        if ("CANCELED".equals(status) || "EXPIRED".equals(status)) {
            if (order.getOrderStatus() == OrderStatus.PAYMENT_WAITING
                    && payment.getPaymentStatus() == PaymentStatus.READY) {
                payment.updateStatus(PaymentStatus.CANCELED, null, LocalDateTime.now());
                order.changeStatus(OrderStatus.CANCELED);
            }
            return;
        }
        throw new CustomException(ErrorCode.INVALID_INPUT);
    }

    private OrderDto.OrderResponse toOrderResponse(Orders order) {
        List<OrderDto.OrderItemResponse> items = orderItemRepository.findByOrderOrderIdOrderByCreatedAtAsc(order.getOrderId())
                .stream()
                .map(OrderDto.OrderItemResponse::from)
                .toList();

        Payment payment = paymentRepository.findByOrderOrderId(order.getOrderId()).orElse(null);

        return OrderDto.OrderResponse.from(order, items, OrderDto.PaymentResponse.from(payment));
    }

    private void validateExclusiveTarget(Long productId, Long customProductId) {
        if ((productId == null && customProductId == null) || (productId != null && customProductId != null)) {
            throw new IllegalArgumentException("productId 또는 customProductId 중 하나만 입력해야 합니다.");
        }
    }

    @Transactional
    @Scheduled(fixedRate = 10 * 60 * 1000)
    public void cancelStalePaymentWaitingOrders() {
        LocalDateTime cutoff = LocalDateTime.now().minusMinutes(paymentWaitingTimeoutMinutes);
        int canceled = ordersRepository.cancelStaleOrders(OrderStatus.PAYMENT_WAITING, OrderStatus.CANCELED, cutoff);
        if (canceled > 0) {
            log.info("Canceled {} stale PAYMENT_WAITING order(s) older than {} minutes",
                    canceled, paymentWaitingTimeoutMinutes);
        }
    }
}
