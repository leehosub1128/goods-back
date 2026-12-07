package org.kyungmin.goodsboys.commerce.service;

import lombok.RequiredArgsConstructor;
import org.kyungmin.goodsboys.commerce.dto.ProductQnaDto;
import org.kyungmin.goodsboys.commerce.entity.Member;
import org.kyungmin.goodsboys.commerce.entity.Product;
import org.kyungmin.goodsboys.commerce.entity.ProductQna;
import org.kyungmin.goodsboys.commerce.repository.MemberRepository;
import org.kyungmin.goodsboys.commerce.repository.ProductQnaRepository;
import org.kyungmin.goodsboys.commerce.repository.ProductRepository;
import org.kyungmin.goodsboys.common.exception.CustomException;
import org.kyungmin.goodsboys.common.exception.ErrorCode;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class ProductQnaService {

    private final ProductQnaRepository productQnaRepository;
    private final ProductRepository productRepository;
    private final MemberRepository memberRepository;

    public List<ProductQnaDto.QnaResponse> getQnas(Long productId) {
        if (!productRepository.existsById(productId)) {
            throw new CustomException(ErrorCode.CONTENT_NOT_FOUND);
        }

        return productQnaRepository.findByProductProductIdOrderByCreatedAtDesc(productId)
                .stream()
                .map(ProductQnaDto.QnaResponse::from)
                .toList();
    }

    public List<ProductQnaDto.QnaResponse> getAllQnas() {
        return productQnaRepository.findAllByOrderByCreatedAtDesc().stream()
                .map(ProductQnaDto.QnaResponse::from)
                .toList();
    }

    @Transactional
    public ProductQnaDto.QnaResponse createQna(Long productId, ProductQnaDto.CreateQuestionRequest request, Long memberId) {
        Product product = productRepository.findById(productId)
                .orElseThrow(() -> new CustomException(ErrorCode.CONTENT_NOT_FOUND));
        Member member = memberRepository.findById(memberId)
                .orElseThrow(() -> new CustomException(ErrorCode.MEMBER_NOT_FOUND));

        ProductQna qna = productQnaRepository.save(ProductQna.builder()
                .product(product)
                .member(member)
                .question(request.getQuestion())
                .build());

        return ProductQnaDto.QnaResponse.from(qna);
    }

    @Transactional
    public ProductQnaDto.QnaResponse answerQna(Long qnaId, ProductQnaDto.AnswerRequest request) {
        ProductQna qna = productQnaRepository.findById(qnaId)
                .orElseThrow(() -> new CustomException(ErrorCode.CONTENT_NOT_FOUND));

        qna.answer(request.getAnswer());

        return ProductQnaDto.QnaResponse.from(qna);
    }
}
