package org.kyungmin.goodsboys.integration;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.EnumSource;
import org.kyungmin.goodsboys.commerce.entity.*;
import org.kyungmin.goodsboys.commerce.repository.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@Transactional(transactionManager = "commerceTransactionManager")
class PurchaseEligibilityTest extends AbstractIntegrationTest {
    @Autowired private ProductRepository products;
    @Autowired private CustomProductRepository customProducts;
    @Autowired private DesignDraftRepository drafts;

    private Product product(ProductStatus status) {
        return products.saveAndFlush(Product.builder().name("Purchase test")
                .basePrice(new BigDecimal("10000")).salePrice(new BigDecimal("10000"))
                .status(status).build());
    }

    private String orderBody(String target, Long id) {
        return objectMapper.writeValueAsString(Map.of("receiverName", "Test", "receiverPhone", "01012345678",
                "items", List.of(Map.of(target, id, "quantity", 1,
                        "productNameSnapshot", "forged title", "unitPrice", 1))));
    }

    @ParameterizedTest
    @EnumSource(value = ProductStatus.class, names = {"HIDDEN", "SOLD_OUT", "REVIEW_WAITING"})
    void unavailableProductsCannotEnterCartOrOrder(ProductStatus status) throws Exception {
        TestAccount owner = signUpAndLogin();
        Long id = product(status).getProductId();
        mockMvc.perform(post("/cart").cookie(owner.authCookie()).contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of("productId", id, "quantity", 1, "unitPrice", 1))))
                .andExpect(status().isConflict());
        mockMvc.perform(post("/orders").cookie(owner.authCookie()).contentType(MediaType.APPLICATION_JSON)
                .content(orderBody("productId", id))).andExpect(status().isConflict());
    }

    @Test
    void statusIsCheckedAgainAfterAddingToCart() throws Exception {
        TestAccount owner = signUpAndLogin();
        Product item = product(ProductStatus.SALE);
        mockMvc.perform(post("/cart").cookie(owner.authCookie()).contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of("productId", item.getProductId(), "quantity", 1, "unitPrice", 1))))
                .andExpect(status().isOk());
        ReflectionTestUtils.setField(item, "status", ProductStatus.HIDDEN);
        products.flush();
        mockMvc.perform(post("/orders").cookie(owner.authCookie()).contentType(MediaType.APPLICATION_JSON)
                .content(orderBody("productId", item.getProductId()))).andExpect(status().isConflict());
    }

    @Test
    void normalOrderUsesServerPriceInsteadOfClientPrice() throws Exception {
        TestAccount owner = signUpAndLogin();
        Product item = product(ProductStatus.SALE);
        mockMvc.perform(post("/orders").cookie(owner.authCookie()).contentType(MediaType.APPLICATION_JSON)
                .content(orderBody("productId", item.getProductId())))
                .andExpect(status().isCreated()).andExpect(jsonPath("$.data.totalPrice").value(13000));
    }

    @ParameterizedTest
    @EnumSource(CustomProductStatus.class)
    void onlyApprovedCustomProductsCanBePurchased(CustomProductStatus state) throws Exception {
        TestAccount owner = signUpAndLogin();
        Member member = memberRepository.findById(owner.memberId()).orElseThrow();
        Product item = product(ProductStatus.SALE);
        DesignDraft draft = drafts.saveAndFlush(DesignDraft.builder().member(member).product(item)
                .aiDesignId("purchase-" + uniqueSuffix()).title("Custom test").build());
        CustomProduct custom = customProducts.saveAndFlush(CustomProduct.builder().member(member)
                .product(item).designDraft(draft).status(state).build());
        boolean eligible = state == CustomProductStatus.APPROVED || state == CustomProductStatus.ORDERABLE;
        mockMvc.perform(post("/cart").cookie(owner.authCookie()).contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of("customProductId", custom.getCustomProductId(), "quantity", 1, "unitPrice", 1))))
                .andExpect(status().is(eligible ? 200 : 409));
        mockMvc.perform(post("/orders").cookie(owner.authCookie()).contentType(MediaType.APPLICATION_JSON)
                .content(orderBody("customProductId", custom.getCustomProductId())))
                .andExpect(status().is(eligible ? 201 : 409));
    }
}
