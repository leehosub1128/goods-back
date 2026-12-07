package rema.albaapp.entity;

import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDateTime; 

@Getter
@Setter
@Entity
@ToString
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ChatMessage {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "chat_room_id")
    private ChatRoom chatRoom;
    private String sender;
    private String message;
    private String content;

    private LocalDateTime sentTime;
}
