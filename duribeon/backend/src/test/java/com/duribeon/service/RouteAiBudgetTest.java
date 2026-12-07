package com.duribeon.service;

import static org.junit.jupiter.api.Assertions.*;

import java.util.UUID;
import java.util.concurrent.TimeUnit;
import org.junit.jupiter.api.Test;

class RouteAiBudgetTest {
  @Test
  void limitsEachMemberToOneInFlightAndThreeStartsInARollingMinute() {
    var budget = new RouteAiBudget();
    var member = UUID.randomUUID();
    var other = UUID.randomUUID();
    long second = TimeUnit.SECONDS.toNanos(1);
    assertTrue(budget.tryStart(member, 0));
    assertFalse(budget.tryStart(member, second));
    assertTrue(budget.tryStart(other, second));
    budget.finish(member);
    assertTrue(budget.tryStart(member, 2 * second));
    budget.finish(member);
    assertTrue(budget.tryStart(member, 3 * second));
    budget.finish(member);
    assertFalse(budget.tryStart(member, 59 * second));
    assertTrue(budget.tryStart(member, 60 * second));
    budget.finish(member);
    assertFalse(budget.tryStart(member, 61 * second));
    assertTrue(budget.tryStart(member, 62 * second));
  }
}
