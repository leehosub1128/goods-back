package com.example.storeflow_back.service;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.FileSystemResource;
import org.springframework.core.io.Resource;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MaxUploadSizeExceededException;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.nio.file.*;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

@Service
public class IssueFileService {
    static final long MAX_SIZE = 5L * 1024 * 1024;
    private final Path root;

    public IssueFileService(@Value("${STORE_FILE_ROOT:./data/issues}") String root) {
        this.root = Path.of(root).toAbsolutePath().normalize();
    }

    public List<StoredFile> save(List<MultipartFile> files) {
        if (files == null || files.isEmpty() || files.size() > 5) {
            throw new IllegalArgumentException("Attachments must contain 1 to 5 files.");
        }
        List<StoredFile> stored = new ArrayList<>();
        try {
            Files.createDirectories(root);
            for (MultipartFile file : files) {
                stored.add(saveOne(file));
            }
            if (org.springframework.transaction.support.TransactionSynchronizationManager.isSynchronizationActive()) {
                org.springframework.transaction.support.TransactionSynchronizationManager.registerSynchronization(
                        new org.springframework.transaction.support.TransactionSynchronization() {
                            @Override public void afterCompletion(int status) {
                                if (status != STATUS_COMMITTED) stored.forEach(file -> delete(file.storageKey()));
                            }
                        });
            }
            return List.copyOf(stored);
        } catch (RuntimeException exception) {
            stored.forEach(file -> delete(file.storageKey()));
            throw exception;
        } catch (IOException exception) {
            throw new IllegalStateException("Unable to create the issue file directory.", exception);
        }
    }

    public Resource load(String storageKey) {
        Path path = resolve(storageKey);
        if (!Files.isRegularFile(path)) {
            throw new jakarta.persistence.EntityNotFoundException("Attachment file not found.");
        }
        return new FileSystemResource(path);
    }

    public void delete(String storageKey) {
        try {
            Files.deleteIfExists(resolve(storageKey));
        } catch (IOException exception) {
            throw new IllegalStateException("Unable to delete the issue attachment.", exception);
        }
    }

    public void deleteAfterCommit(String storageKey) {
        if (!org.springframework.transaction.support.TransactionSynchronizationManager.isSynchronizationActive()) {
            delete(storageKey);
            return;
        }
        org.springframework.transaction.support.TransactionSynchronizationManager.registerSynchronization(
                new org.springframework.transaction.support.TransactionSynchronization() {
                    @Override public void afterCommit() { delete(storageKey); }
                });
    }

    private StoredFile saveOne(MultipartFile file) {
        String originalName = file.getOriginalFilename();
        if (originalName == null || originalName.isBlank()
                || !Path.of(originalName).getFileName().toString().equals(originalName)) {
            throw new IllegalArgumentException("Invalid attachment file name.");
        }
        if (file.getSize() > MAX_SIZE) {
            throw new MaxUploadSizeExceededException(MAX_SIZE);
        }
        try {
            byte[] bytes = file.getBytes();
            String contentType = detectContentType(bytes);
            if (!contentType.equals(file.getContentType())) {
                throw new IllegalArgumentException("Attachment content does not match its MIME type.");
            }
            String extension = contentType.equals("image/png") ? ".png" : ".jpg";
            String storageKey = UUID.randomUUID() + extension;
            Files.write(resolve(storageKey), bytes, StandardOpenOption.CREATE_NEW);
            return new StoredFile(storageKey, originalName, contentType, bytes.length);
        } catch (IOException exception) {
            throw new IllegalStateException("Unable to store the issue attachment.", exception);
        }
    }

    static String detectContentType(byte[] bytes) {
        if (bytes.length >= 8
                && bytes[0] == (byte) 0x89 && bytes[1] == 0x50 && bytes[2] == 0x4e && bytes[3] == 0x47
                && bytes[4] == 0x0d && bytes[5] == 0x0a && bytes[6] == 0x1a && bytes[7] == 0x0a) {
            return "image/png";
        }
        if (bytes.length >= 3
                && bytes[0] == (byte) 0xff && bytes[1] == (byte) 0xd8 && bytes[2] == (byte) 0xff) {
            return "image/jpeg";
        }
        throw new IllegalArgumentException("Only JPG and PNG attachments are supported.");
    }

    private Path resolve(String storageKey) {
        if (storageKey == null || !storageKey.matches("[0-9a-fA-F-]{36}\\.(png|jpg)")) {
            throw new IllegalArgumentException("Invalid attachment storage key.");
        }
        Path path = root.resolve(storageKey).normalize();
        if (!path.startsWith(root)) {
            throw new IllegalArgumentException("Invalid attachment path.");
        }
        return path;
    }

    public record StoredFile(String storageKey, String originalName, String contentType, long size) {
    }
}
