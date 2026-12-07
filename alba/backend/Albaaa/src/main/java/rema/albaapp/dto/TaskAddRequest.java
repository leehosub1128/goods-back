package rema.albaapp.dto;

public class TaskAddRequest {
    private Long workplaceId;
    private String name;

    public Long getWorkplaceId() { return workplaceId; }
    public void setWorkplaceId(Long workplaceId) { this.workplaceId = workplaceId; }
    public String getName() { return name; }
    public void setName(String name) { this.name = name; }
}
