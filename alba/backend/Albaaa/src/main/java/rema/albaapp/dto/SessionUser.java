package rema.albaapp.dto;

import lombok.Getter;
import rema.albaapp.entity.Member;

import java.io.Serializable;

@Getter
public class SessionUser implements Serializable {
    private String userId;
    private String email;
    private String role;
    private String name;

    public SessionUser(Member member){
        this.userId = member.getUserId();
        this.email = member.getEmail();
        this.role = member.getRole().name();
        this.name = member.getName();
    }
}
