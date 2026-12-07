import {z} from 'zod';
import type {Attendance, Member, Notice, Store} from '../types/models';

const text = z
  .string()
  .nullish()
  .transform(value => value ?? '');
const memberFields = {
  memberId: z.number(),
  loginId: text,
  email: text,
  name: text,
  roleSelectionRequired: z.boolean().optional(),
  role: z
    .enum(['OWNER', 'STAFF'])
    .nullish()
    .transform(value => value ?? 'STAFF'),
} as const;

export const memberSchema = z.object(memberFields).transform(
  (data): Member => ({
    memberId: data.memberId,
    loginId: data.loginId,
    email: data.email,
    name: data.name,
    role: data.role,
    ...(data.roleSelectionRequired !== undefined ? {roleSelectionRequired: data.roleSelectionRequired} : {}),
  }),
);

export const loginSchema = z
  .object({...memberFields, accessToken: z.string()})
  .transform(data => ({
    member: memberSchema.parse(data),
    accessToken: data.accessToken,
  }));

export type LoginResult = z.output<typeof loginSchema>;

export const storeSchema = z
  .object({
    storeId: z.number(),
    name: text,
    address: text,
    phone: text,
    businessType: text,
    joinCode: text,
    owner: z.boolean().nullish().transform(Boolean),
  })
  .transform(
    (data): Store => ({
      id: data.storeId,
      name: data.name,
      address: data.address,
      phone: data.phone,
      businessType: data.businessType,
      joinCode: data.joinCode,
      owner: data.owner,
    }),
  );

export const staffOptionSchema = z.object({
  memberId: z.number(),
  name: text,
});

export const noticeSchema = z
  .object({
    noticeId: z.number(),
    storeId: z.number(),
    title: text,
    content: text,
    pinned: z.boolean().nullish().transform(Boolean),
  })
  .transform(
    (data): Notice => ({
      id: data.noticeId,
      storeId: data.storeId,
      title: data.title,
      content: data.content,
      pinned: data.pinned,
    }),
  );

export const attendanceSchema = z
  .object({
    attendanceId: z.number(),
    storeId: z.number(),
    type: z
      .enum(['CLOCK_IN', 'CLOCK_OUT', 'BREAK_START', 'BREAK_END'])
      .nullish()
      .transform(value => value ?? 'CLOCK_IN'),
    recordedAt: text,
    memo: text,
  })
  .transform(
    (data): Attendance => ({
      id: data.attendanceId,
      storeId: data.storeId,
      type: data.type,
      recordedAt: data.recordedAt,
      memo: data.memo,
    }),
  );
