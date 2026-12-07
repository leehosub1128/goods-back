import {z} from 'zod';
import {attendanceResponseSchema, type AttendanceType} from '../features/workforce/model';
import type {Attendance} from '../types/models';
import {authenticatedRequest} from './core';
import {attendanceSchema} from './schemas';

export const attendancesApi = {
  setLocation(token: string, storeId: number, location: {latitude: number; longitude: number}) {
    return authenticatedRequest(`stores/${storeId}/attendances/location`, z.null(), {token, options: {method: 'put', json: location}});
  },
  getAttendanceRecords(token: string, storeId: number) {
    return authenticatedRequest(
      `stores/${storeId}/attendances`, z.array(attendanceResponseSchema), {token},
    );
  },
  getAttendanceRecord(token: string, storeId: number, attendanceId: number) {
    return authenticatedRequest(
      `stores/${storeId}/attendances/${attendanceId}`, attendanceResponseSchema, {token},
    );
  },
  createAttendanceRecord(token: string, storeId: number, input: {readonly type: AttendanceType; readonly recordedAt?: string; readonly memo?: string; readonly latitude?: number; readonly longitude?: number; readonly accuracy?: number}) {
    return authenticatedRequest(`stores/${storeId}/attendances`, attendanceResponseSchema, {
      token, options: {method: 'post', json: input},
    });
  },
  updateAttendanceRecord(token: string, storeId: number, attendanceId: number, input: {readonly type: AttendanceType; readonly recordedAt?: string; readonly memo?: string; readonly latitude?: number; readonly longitude?: number; readonly accuracy?: number}) {
    return authenticatedRequest(`stores/${storeId}/attendances/${attendanceId}`, attendanceResponseSchema, {
      token, options: {method: 'put', json: input},
    });
  },
  getAttendances(token: string, storeId: number) {
    return authenticatedRequest(`stores/${storeId}/attendances`, z.array(attendanceSchema), {
      token,
    });
  },
  saveAttendance(token: string, storeId: number, attendance: Attendance) {
    const isEdit = attendance.id > 0;
    return authenticatedRequest(
      isEdit
        ? `stores/${storeId}/attendances/${attendance.id}`
        : `stores/${storeId}/attendances`,
      attendanceSchema,
      {
        token,
        options: {
          method: isEdit ? 'put' : 'post',
          json: {
            type: attendance.type,
            recordedAt: attendance.recordedAt,
            memo: attendance.memo,
          },
        },
      },
    );
  },
  async deleteAttendance(token: string, storeId: number, attendanceId: number) {
    await authenticatedRequest(`stores/${storeId}/attendances/${attendanceId}`, z.null(), {
      token,
      options: {method: 'delete'},
    });
  },
} as const;
