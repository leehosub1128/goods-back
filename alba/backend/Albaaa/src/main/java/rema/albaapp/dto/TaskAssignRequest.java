package rema.albaapp.dto;

public class TaskAssignRequest {
    private Long taskId;
    private Long employmentId;

    public Long getTaskId() { return taskId; }
    public void setTaskId(Long taskId) { this.taskId = taskId; }
    public Long getEmploymentId() { return employmentId; }
    public void setEmploymentId(Long employmentId) { this.employmentId = employmentId; }
}
