package com.duribeon.media;

import static org.springframework.http.HttpStatus.*;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.concurrent.Semaphore;
import java.util.concurrent.TimeUnit;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

@Component
public class Videos {
  public record Clip(byte[] mp4, byte[] poster) {}
  private static final long LIMIT = 32L * 1024 * 1024;
  private final Semaphore slots = new Semaphore(2);
  private final String ffmpeg;

  Videos(@Value("${FFMPEG_PATH:ffmpeg}") String ffmpeg) {
    this.ffmpeg = ffmpeg;
  }

  public Clip prepare(MultipartFile upload) {
    if (upload.isEmpty()) throw invalid();
    if (upload.getSize() > LIMIT) throw new ResponseStatusException(CONTENT_TOO_LARGE);
    if (!slots.tryAcquire()) throw new ResponseStatusException(TOO_MANY_REQUESTS);
    try {
      return convert(upload);
    } catch (InterruptedException e) {
      Thread.currentThread().interrupt();
      throw new ResponseStatusException(SERVICE_UNAVAILABLE);
    } catch (IOException e) {
      throw new ResponseStatusException(SERVICE_UNAVAILABLE, "영상 처리를 사용할 수 없습니다.", e);
    } finally {
      slots.release();
    }
  }

  private Clip convert(MultipartFile upload) throws IOException, InterruptedException {
    Path dir = Files.createTempDirectory("duribeon-clip-");
    Path input = dir.resolve("input"), output = dir.resolve("clip.mp4"), poster = dir.resolve("first.jpg");
    try {
      upload.transferTo(input);
      // Restrict the demuxers to uploaded movie files. Keep the first video and optional audio track.
      var process = new ProcessBuilder(ffmpeg, "-nostdin", "-v", "error", "-xerror",
          "-protocol_whitelist", "file", "-format_whitelist", "mov,matroska,webm",
          "-max_pixels", "33554432", "-threads", "2", "-i", input.toString(), "-filter_threads", "1",
          "-map", "0:V:0", "-map", "0:a:0?", "-map_metadata", "-1", "-map_chapters", "-1",
          "-vf", "scale=w='min(1280,iw)':h='min(1280,ih)':force_original_aspect_ratio=decrease:force_divisible_by=2",
          "-c:v", "libx264", "-threads", "2", "-preset", "veryfast", "-crf", "25",
          "-pix_fmt", "yuv420p", "-c:a", "aac", "-ac", "2", "-b:a", "128k",
          "-fs", Long.toString(2 * LIMIT), "-movflags", "+faststart", output.toString(),
          "-map", "0:V:0", "-frames:v", "1", "-vf", "scale=640:640:force_original_aspect_ratio=decrease", "-threads", "1", poster.toString())
          .redirectOutput(ProcessBuilder.Redirect.DISCARD)
          .redirectError(ProcessBuilder.Redirect.DISCARD).start();
      try {
        if (!process.waitFor(90, TimeUnit.SECONDS) || process.exitValue() != 0) throw invalid();
      } finally {
        if (process.isAlive()) process.destroyForcibly().waitFor();
      }
      if (!Files.exists(poster) || Files.size(poster) == 0 || Files.size(output) == 0) throw invalid();
      if (Files.size(output) >= LIMIT) throw new ResponseStatusException(CONTENT_TOO_LARGE);
      return new Clip(Files.readAllBytes(output), Files.readAllBytes(poster));
    } finally {
      Files.deleteIfExists(input);
      Files.deleteIfExists(output);
      Files.deleteIfExists(poster);
      Files.deleteIfExists(dir);
    }
  }

  private static ResponseStatusException invalid() {
    return new ResponseStatusException(UNSUPPORTED_MEDIA_TYPE, "이 영상을 읽을 수 없습니다.");
  }
}
