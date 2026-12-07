package com.duribeon.media;

import com.duribeon.repository.PhotoRepository;
import java.util.UUID;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.EnableScheduling;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionTemplate;

@Component
@EnableScheduling
public class PhotoJobs {
  private final PhotoRepository repository;
  private final CloudPhotos cloud;
  private final TransactionTemplate tx;

  PhotoJobs(PhotoRepository repository, CloudPhotos cloud, TransactionTemplate tx) {
    this.repository = repository;
    this.cloud = cloud;
    this.tx = tx;
  }

  @Scheduled(fixedDelay = 10000)
  void sync() {
    if (!cloud.enabled()) return;
    try {
      for (UUID id : repository.pendingUploads()) {
        tx.executeWithoutResult(
            t -> {
              var rows = repository.lockPhoto(id);
              if (rows.isEmpty()) return;
              String cloudId = "duribeon/" + id;
              cloud.upload(cloudId, (byte[]) rows.getFirst().get("photo"));
              repository.markUploaded(cloudId, id);
            });
      }
      for (String id : repository.pendingDeletes()) {
        cloud.remove(id);
        repository.markDeleted(id);
      }
    } catch (Exception e) {
      LoggerFactory.getLogger(PhotoJobs.class)
          .warn("사진 동기화 재시도 예정 ({})", e.getClass().getSimpleName());
    }
  }
}
