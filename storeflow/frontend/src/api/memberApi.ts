import {z} from 'zod';
import type {AccountIdentity, Member, MemberRole, PasswordResetIdentity, PasswordResetInput, EmailVerification} from '../types/models';
import {authenticatedRequest, request} from './core';
import {loginSchema, memberSchema} from './schemas';

type SignupPayload = {
  readonly loginId: string;
  readonly password: string;
  readonly email: string;
  readonly name: string;
  readonly role: MemberRole;
  readonly emailVerificationId: string;
};

export const memberApi = {
  sendSignupEmailCode(email: string): Promise<EmailVerification> {
    return request('member/signup/email/code', z.object({verificationId: z.uuid(), expiresInSeconds: z.number().int().positive()}), {method: 'post', json: {email}});
  },
  async confirmSignupEmail(input: {readonly email: string; readonly verificationId: string; readonly code: string}): Promise<void> {
    await request('member/signup/email/confirm', z.null(), {method: 'post', json: input});
  },
  findLoginId(identity: AccountIdentity) {
    return request('member/find-id', z.object({loginId: z.string().min(1)}), {method: 'post', json: identity});
  },
  sendPasswordResetCode(identity: PasswordResetIdentity): Promise<EmailVerification> {
    return request('member/password-reset/code', z.object({verificationId: z.uuid(), expiresInSeconds: z.number().int().positive()}), {method: 'post', json: identity});
  },
  async resetPassword(input: PasswordResetInput): Promise<void> {
    await request('member/password-reset/confirm', z.null(), {method: 'post', json: input});
  },
  signup(payload: SignupPayload) {
    return request('member/signup', memberSchema, {method: 'post', json: payload});
  },
  login(loginId: string, password: string) {
    return request('member/login', loginSchema, {method: 'post', json: {loginId, password}});
  },
  getMe(token: string) {
    return authenticatedRequest('member/me', memberSchema, {token});
  },
  selectInitialRole(token: string, role: MemberRole) {
    return authenticatedRequest('member/me/role', memberSchema, {
      token, options: {method: 'post', json: {role}},
    });
  },
  updateMe(token: string, member: Member) {
    return authenticatedRequest('member/me', memberSchema, {
      token,
      options: {method: 'put', json: {email: member.email, name: member.name}},
    });
  },
  async deleteMe(token: string, password: string) {
    await authenticatedRequest('member/me', z.null(), {
      token,
      options: {method: 'delete', json: {password}},
    });
  },
} as const;
