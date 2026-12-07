package com.duribeon.media;

import static org.springframework.http.HttpStatus.*;

import java.awt.Color;
import java.awt.image.BufferedImage;
import java.io.*;
import javax.imageio.ImageIO;
import org.springframework.stereotype.Component;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

@Component
public class Photos {
  public byte[] jpeg(MultipartFile file) {
    if (file.getSize() > 5 * 1024 * 1024) throw new ResponseStatusException(CONTENT_TOO_LARGE);
    if (file.isEmpty())
      throw new ResponseStatusException(BAD_REQUEST, "사진은 최대 5 MiB입니다.");
    try (var stream = ImageIO.createImageInputStream(file.getInputStream())) {
      var readers = ImageIO.getImageReaders(stream);
      if (!readers.hasNext()) throw new IOException();
      var reader = readers.next();
      try {
        reader.setInput(stream, true, true);
        String fmt = reader.getFormatName();
        int w = reader.getWidth(0), h = reader.getHeight(0);
        if (!(fmt.equalsIgnoreCase("jpeg") || fmt.equalsIgnoreCase("png"))
            || (long) w * h > 24_000_000) throw new IOException();
        var param = reader.getDefaultReadParam();
        int sample = Math.max(1, (Math.max(w, h) + 2047) / 2048);
        param.setSourceSubsampling(sample, sample, 0, 0);
        var src = reader.read(0, param);
        var rgb = new BufferedImage(src.getWidth(), src.getHeight(), BufferedImage.TYPE_INT_RGB);
        var g = rgb.createGraphics();
        try {
          g.drawImage(src, 0, 0, Color.WHITE, null);
        } finally {
          g.dispose();
        }
        var out = new ByteArrayOutputStream();
        ImageIO.write(rgb, "jpeg", out);
        return out.toByteArray();
      } finally {
        reader.dispose();
      }
    } catch (IOException | IllegalArgumentException e) {
      throw new ResponseStatusException(UNSUPPORTED_MEDIA_TYPE, "JPEG 또는 PNG 사진을 확인해 주세요.");
    }
  }
}
