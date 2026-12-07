package rema.albaapp.service;

import jakarta.transaction.Transactional;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import rema.albaapp.entity.Employment;
import rema.albaapp.entity.Member;
import rema.albaapp.entity.WorkPlace;
import rema.albaapp.repository.EmploymentRepository;
import rema.albaapp.repository.MemberRepository;
import rema.albaapp.repository.WorkPlaceRepository;

import java.util.List;

@Service
@RequiredArgsConstructor
public class EmploymentService {

    private final EmploymentRepository employmentRepository;
    private final MemberRepository memberRepository;
    private final WorkPlaceRepository workplaceRepository;

    /**
     * 매장 코드로 근무지 조인 (알바가 사장 매장에 합류)
     */
    @Transactional
    public Employment joinByCode(String userId, String code) {

        // 회원 조회
        Member member = memberRepository.findByUserId(userId)
                .orElseThrow(() -> new IllegalArgumentException("회원 정보를 찾을 수 없습니다."));

        // 매장 조회
        WorkPlace workPlace = workplaceRepository.findByJoinCode(code)
                .orElseThrow(() -> new IllegalArgumentException("유효하지 않은 코드입니다."));

        // 중복 등록 방지
        boolean duplicate = employmentRepository
                .existsByMember_IdAndWorkPlace_Id(member.getId(), workPlace.getId());
        if (duplicate) {
            throw new IllegalArgumentException("이미 이 매장에 등록되어 있습니다.");
        }

        // 고용관계 생성
        Employment emp = new Employment();
        emp.setMember(member);
        emp.setWorkPlace(workPlace);

        return employmentRepository.save(emp);
    }

    /**
     * 매장별 고용관계 전체 조회
     */
    public List<Employment> getEmploymentsByWorkPlace(Long workPlaceId) {
        return employmentRepository.findByWorkPlaceId(workPlaceId);
    }
}
