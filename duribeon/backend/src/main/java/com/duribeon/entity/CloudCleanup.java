package com.duribeon.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

@Entity
@Table(name = "cloud_cleanup")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class CloudCleanup {
  @Id
  @Column(length = 150)
  private String cloudId;

  public CloudCleanup(String cloudId) {
    this.cloudId = cloudId;
  }
}
