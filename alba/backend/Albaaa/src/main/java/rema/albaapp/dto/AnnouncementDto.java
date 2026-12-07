package rema.albaapp.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import lombok.*;
import rema.albaapp.entity.Announcement;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class AnnouncementDto {

    /** 식별자 (수정/삭제 & 실시간 이벤트 동기화에 필요) */
    private Long id;

    @NotBlank(message = "제목 입력 안함")
    private String title;

    @NotBlank(message = "내용 입력 안함")
    private String content;

    /** 엔티티는 String createdtime 사용(yyyy-MM-dd HH:mm:ss) */
    private String createdtime;

    /** 서비스 addAnnouncement(request)에서 사용할 매장 ID */
    @NotNull(message = "workplaceId 필수")
    private Long workplaceId;

    /** 실시간 이벤트 타입 (created/updated/deleted) */
    private String event;

    public static AnnouncementDto fromEntity(Announcement a) {
        return AnnouncementDto.builder()
                .id(a.getId())
                .title(a.getTitle())
                .content(a.getContent())
                .createdtime(a.getCreatedtime())
                .workplaceId(a.getWorkPlace() != null ? a.getWorkPlace().getId() : null)
                .build();
    }
}
