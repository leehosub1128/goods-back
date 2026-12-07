import type {MemberRole} from '../../types/models';
import type {issuesApi} from '../../api/issuesApi';

export type IssueClient = Pick<typeof issuesApi,
    | 'getIssueRecords'
    | 'getIssue'
    | 'createIssue'
    | 'updateIssue'
    | 'addIssueAttachments'
    | 'deleteIssueAttachment'
    | 'assignIssue'
    | 'transitionIssue'
    | 'addIssueComment'
    | 'getIssueTimeline'
    | 'getIssuePresets'
    | 'createIssuePreset'
    | 'updateIssuePreset'
    | 'deleteIssuePreset'
    | 'downloadIssueAttachment'
    | 'getIssueCategories'
    | 'createIssueCategory'
    | 'deleteIssueCategory'
    | 'linkCategory'
    | 'setIssueUrgent'
>;

export type PickedImage = {
  readonly uri: string;
  readonly name: string;
  readonly mimeType: string;
  readonly size: number;
};

export type PickImages = () => Promise<{
  readonly granted: boolean;
  readonly images: readonly PickedImage[];
}>;

export type StaffOption = {readonly memberId: number; readonly name: string};

export type ActionNotice = {readonly kind: 'success' | 'error'; readonly text: string};

export type IssueSession = {
  readonly storeId: number;
  readonly token: string;
  readonly role: MemberRole;
  readonly memberId: number;
};
