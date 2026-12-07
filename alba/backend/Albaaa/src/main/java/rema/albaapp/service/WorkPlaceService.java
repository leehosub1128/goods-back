package rema.albaapp.service;

import lombok.RequiredArgsConstructor;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import rema.albaapp.dto.WorkPlaceDto;
import rema.albaapp.entity.Employment;
import rema.albaapp.entity.Member;
import rema.albaapp.entity.WorkPlace;
import rema.albaapp.repository.EmploymentRepository;
import rema.albaapp.repository.MemberRepository;
import rema.albaapp.repository.WorkPlaceRepository;

import java.security.SecureRandom;
import java.util.List;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class WorkPlaceService {

    private final WorkPlaceRepository workPlaceRepository;
    private final EmploymentRepository employmentRepository;   // ✅ 내 매장 목록, Employment 정리
    private final EmploymentService employmentService;         // ✅ 사장 자동 조인
    private final MemberRepository memberRepository;           // ✅ 멤버의 대표 매장 해제

    private static final String CODE_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
    private static final int CODE_LEN = 8;
    private final SecureRandom random = new SecureRandom();

    private String randomCode() {
        StringBuilder sb = new StringBuilder(CODE_LEN);
        for (int i = 0; i < CODE_LEN; i++) {
            sb.append(CODE_ALPHABET.charAt(random.nextInt(CODE_ALPHABET.length())));
        }
        return sb.toString();
    }

    private String generateUniqueJoinCode() {
        for (int i = 0; i < 20; i++) {
            String c = randomCode();
            if (!workPlaceRepository.existsByJoinCode(c)) return c;
        }
        throw new IllegalArgumentException("매장 코드 생성에 실패 했습니다");
    }

    private String generateUniqueQrToken() {
        for (int i = 0; i < 20; i++) {
            String t = UUID.randomUUID().toString();
            if (!workPlaceRepository.existsByQrToken(t)) return t;
        }
        throw new IllegalArgumentException("QR 토큰 생성에 실패 했습니다");
    }

    /** 매장 등록 + (사장 자동 조인, 대표 매장 설정) + 다중 매장 누적 지원 */
    @Transactional
    public String addWorkPlace(WorkPlaceDto request, Member owner) {
        if (owner == null || owner.getUserId() == null) {
            throw new IllegalArgumentException("로그인 정보가 없습니다.");
        }

        if (workPlaceRepository.existsByname(request.getName())) {
            throw new IllegalArgumentException("이미 존재하는 매장 입니다");
        }
        if (workPlaceRepository.existsBybusinessnumber(request.getBusinessnumber())) {
            throw new IllegalArgumentException("이미 존재하는 사업자 번호입니다");
        }

        WorkPlace workplace = WorkPlace.builder()
                .name(request.getName())
                .address(request.getAddress())
                .businessnumber(request.getBusinessnumber())
                .businesshour(request.getBusinesshour())
                .contactphoneNumber(request.getContactphoneNumber())
                .createdtime(request.getCreatedtime())
                .build();

        workplace.setJoinCode(generateUniqueJoinCode());
        workplace.setQrToken(generateUniqueQrToken());

        workplace = workPlaceRepository.save(workplace);

        // 사장 Employment 자동 생성 + 대표 매장 지정
        employmentService.joinByCode(owner.getUserId(), workplace.getJoinCode());

        return "매장 등록 및 사장 조인 완료";
    }

    /** 매장 ID로 매장 정보 조회 (DTO 반환) */
    @Transactional(readOnly = true)
    public WorkPlaceDto getWorkPlaceById(Long id) {
        WorkPlace workplace = workPlaceRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("해당 매장이 없습니다."));
        return toDto(workplace);
    }

    /** 현재 로그인한 사용자가 속한 모든 매장 목록 */
    @Transactional(readOnly = true)
    public List<WorkPlaceDto> listMyWorkPlaces(Member member) {
        List<Employment> employments = employmentRepository.findByMember(member);
        return employments.stream()
                .map(Employment::getWorkPlace)
                .distinct()
                .map(this::toDto)
                .collect(Collectors.toList());
    }

    private WorkPlaceDto toDto(WorkPlace w) {
        WorkPlaceDto dto = new WorkPlaceDto();
        dto.setId(w.getId()); // 리스트/비교용
        dto.setName(w.getName());
        dto.setAddress(w.getAddress());
        dto.setBusinessnumber(w.getBusinessnumber());
        dto.setBusinesshour(w.getBusinesshour());
        dto.setContactphoneNumber(w.getContactphoneNumber());
        dto.setCreatedtime(w.getCreatedtime());
        return dto;
    }

    @Transactional
    public String updateWorkPlace(Long id, WorkPlaceDto request) {
        WorkPlace workplace = workPlaceRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("해당 매장이 없습니다."));

        workplace.setName(request.getName());
        workplace.setAddress(request.getAddress());
        workplace.setBusinessnumber(request.getBusinessnumber());
        workplace.setBusinesshour(request.getBusinesshour());
        workplace.setContactphoneNumber(request.getContactphoneNumber());

        return "매장 수정 성공";
    }

    /**
     * ✅ 안전 삭제:
     *  1) 이 매장을 대표로 들고 있는 모든 Member의 member.workPlace = null
     *  2) Employment에서 해당 매장 행 전부 삭제
     *  3) 마지막에 WorkPlace 삭제
     *  (Attendance/Task/Announcement 등 다른 FK가 있으면 여기에 이어서 정리)
     */
    @Transactional
    public void deleteWorkPlace(Long id) {
        WorkPlace workplace = workPlaceRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("매장이 존재하지 않습니다"));

        // 1) 멤버 대표 매장 해제
        List<Member> members = memberRepository.findByWorkPlaceId(id);
        for (Member m : members) {
            m.setWorkPlace(null);
        }
        memberRepository.saveAll(members);

        // 2) Employment 제거
        employmentRepository.deleteByWorkPlaceId(id);

        try {
            // 3) 매장 삭제
            workPlaceRepository.delete(workplace);
        } catch (DataIntegrityViolationException ex) {
            // 아직 남은 FK가 있을 때 사용자 친화 에러로 치환
            throw new IllegalStateException("매장에 연결된 데이터가 남아 있어 삭제할 수 없습니다. 관련 데이터를 먼저 정리해 주세요.", ex);
        }
    }
}
