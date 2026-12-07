package com.example.storeflow_back.service;
import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;
class AttendanceLocationRulesTests {
    @Test void validatesRadiusAndMissingOrUnreliableLocations() {
        assertDoesNotThrow(() -> AttendanceLocationRules.requireNearby(0.,0.,0.00089,0.,10.));
        assertThrows(IllegalArgumentException.class, () -> AttendanceLocationRules.requireNearby(0.,0.,0.00091,0.,10.));
        assertThrows(IllegalArgumentException.class, () -> AttendanceLocationRules.requireNearby(null,null,0.,0.,10.));
        assertThrows(IllegalArgumentException.class, () -> AttendanceLocationRules.requireNearby(0.,0.,null,null,10.));
        assertThrows(IllegalArgumentException.class, () -> AttendanceLocationRules.requireNearby(0.,0.,0.,0.,51.));
        assertThrows(IllegalArgumentException.class, () -> AttendanceLocationRules.requireNearby(0.,0.,Double.NaN,0.,10.));
    }
}
