package org.kyungmin.goodsboys.commerce.repository;

import org.kyungmin.goodsboys.commerce.entity.CartItem;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface CartItemRepository extends JpaRepository<CartItem, Long> {

    List<CartItem> findByCartCartIdOrderByUpdatedAtDesc(Long cartId);

    Optional<CartItem> findByCartCartIdAndCartItemId(Long cartId, Long cartItemId);
}
