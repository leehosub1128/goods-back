import type {AppRoute} from '../appNavigation';

export type Screen = AppRoute;

export type MemberRole = 'OWNER' | 'STAFF';
export type IssueStatus = 'OPEN' | 'IN_PROGRESS' | 'RESOLVED' | 'CLOSED';
export type AttendanceType = 'CLOCK_IN' | 'CLOCK_OUT' | 'BREAK_START' | 'BREAK_END';

export type Member = {
  memberId: number;
  loginId: string;
  email: string;
  name: string;
  role: MemberRole;
  roleSelectionRequired?: boolean;
};

export type Store = {
  id: number;
  name: string;
  address: string;
  phone: string;
  businessType: string;
  joinCode: string;
  owner: boolean;
};

export type StoreJoinRequestStatus = 'PENDING' | 'APPROVED' | 'REJECTED';

export type StoreJoinRequest = {
  requestId: number;
  storeId: number;
  storeName: string;
  memberName: string;
  status: StoreJoinRequestStatus;
  requestedAt: string;
  reviewedAt: string | null;
};

export type Issue = {
  id: number;
  storeId: number;
  title: string;
  content: string;
  issueType: string;
  imageUrl: string;
  location: string;
  assigneeName: string;
  status: IssueStatus;
  priority: string;
};

export type Notice = {
  id: number;
  storeId: number;
  title: string;
  content: string;
  pinned: boolean;
};

export type Attendance = {
  id: number;
  storeId: number;
  type: AttendanceType;
  recordedAt: string;
  memo: string;
};

export type AccountIdentity = {
  readonly name: string;
  readonly email: string;
};

export type PasswordResetIdentity = AccountIdentity & {readonly loginId: string};

export type EmailVerification = {
  readonly verificationId: string;
  readonly expiresInSeconds: number;
};

export type PasswordResetInput = {
  readonly verificationId: string;
  readonly code: string;
  readonly newPassword: string;
};
