package com.duribeon.service;

import java.util.ArrayDeque;
import java.util.HashMap;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.TimeUnit;

final class RouteAiBudget {
  private static final long WINDOW = TimeUnit.MINUTES.toNanos(1);
  private static final int MAX_ACCOUNTS = 1024;
  private final Map<UUID, Account> accounts = new HashMap<>();

  private static class Account {
    final ArrayDeque<Long> starts = new ArrayDeque<>(3);
    boolean running;
  }

  synchronized boolean tryStart(UUID member, long now) {
    Account account = accounts.get(member);
    if (account == null) {
      if (accounts.size() >= MAX_ACCOUNTS) {
        accounts.values().removeIf(a -> !a.running && now - a.starts.getLast() >= WINDOW);
        if (accounts.size() >= MAX_ACCOUNTS) return false;
      }
      account = new Account();
      accounts.put(member, account);
    }
    if (account.running) return false;
    while (!account.starts.isEmpty() && now - account.starts.getFirst() >= WINDOW)
      account.starts.removeFirst();
    if (account.starts.size() >= 3) return false;
    account.starts.addLast(now);
    account.running = true;
    return true;
  }

  synchronized void finish(UUID member) {
    accounts.get(member).running = false;
  }
}
