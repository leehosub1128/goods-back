import {File, Paths} from 'expo-file-system';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import {Platform} from 'react-native';
import {z} from 'zod';
import {
  approvalSchema,
  monthlyPayrollSchema,
  shiftSchema,
  workforceProfileSchema,
  workforceRequestSchema,
  type WorkforceRequestStatus,
  type WorkforceRequestType,
} from '../features/workforce/model';
import {shiftsPdfHtml} from '../features/workforce/workforceUi';
import {LocalShareUnavailableError} from './insightsApi';
import {authenticatedRawRequest, authenticatedRequest} from './core';

const path = (storeId: number, suffix: string) => `stores/${storeId}/workforce${suffix}`;
const EXCEL_MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

export type ShiftsFileResult =
  | {readonly kind: 'downloaded'; readonly filename: string}
  | {readonly kind: 'shared'; readonly uri: string};

// Web can always open the browser print dialog (no permission needed); native needs a share sheet.
export function isPdfExportAvailable(): Promise<boolean> {
  return Platform.OS === 'web' ? Promise.resolve(true) : Sharing.isAvailableAsync();
}

export const workforceApi = {
  setHourlyWage(token: string, storeId: number, staffId: number, hourlyWage: number) {
    return authenticatedRequest(path(storeId, `/members/${staffId}/wage`), workforceProfileSchema, {
      token, options: {method: 'put', json: {hourlyWage}},
    });
  },
  getWorkforceProfiles(token: string, storeId: number) {
    return authenticatedRequest(path(storeId, '/profiles'), z.array(workforceProfileSchema), {token});
  },
  createWorkforceRequest(token: string, storeId: number, input: {readonly type: WorkforceRequestType; readonly requestedDate: string; readonly details: string}) {
    return authenticatedRequest(path(storeId, '/requests'), workforceRequestSchema, {
      token, options: {method: 'post', json: input},
    });
  },
  getWorkforceRequests(token: string, storeId: number) {
    return authenticatedRequest(path(storeId, '/requests'), z.array(workforceRequestSchema), {token});
  },
  decideWorkforceRequest(token: string, storeId: number, requestId: number, status: WorkforceRequestStatus) {
    return authenticatedRequest(path(storeId, `/requests/${requestId}/decision`), workforceRequestSchema, {
      token, options: {method: 'put', json: {status}},
    });
  },
  approveWorkday(token: string, storeId: number, staffId: number, workDate: string) {
    return authenticatedRequest(path(storeId, `/approvals/${staffId}/${workDate}`), approvalSchema, {
      token, options: {method: 'post'},
    });
  },
  getMonthlyPayroll(token: string, storeId: number, month: string) {
    return authenticatedRequest(path(storeId, '/payroll'), monthlyPayrollSchema, {
      token, options: {searchParams: {month}},
    });
  },
  getShifts(token: string, storeId: number, from: string, to: string) {
    return authenticatedRequest(path(storeId, '/shifts'), z.array(shiftSchema), {
      token, options: {searchParams: {from, to}},
    });
  },
  createShift(token: string, storeId: number, input: {readonly memberId: number; readonly workDate: string; readonly startTime: string; readonly endTime: string}) {
    return authenticatedRequest(path(storeId, '/shifts'), shiftSchema, {
      token, options: {method: 'post', json: input},
    });
  },
  copyWeek(token: string, storeId: number, targetStart: string) {
    return authenticatedRequest(`stores/${storeId}/workforce/shifts/copy-week`, z.array(shiftSchema), {
      token, options: {method: 'post', json: {targetStart}},
    });
  },
  async deleteShift(token: string, storeId: number, shiftId: number) {
    await authenticatedRequest(path(storeId, `/shifts/${shiftId}`), z.null(), {
      token, options: {method: 'delete'},
    });
  },
  requestSubstitute(token: string, storeId: number, shiftId: number, input: {readonly requested: boolean; readonly note?: string; readonly version: number}) {
    return authenticatedRequest(path(storeId, `/shifts/${shiftId}/substitute-request`), shiftSchema, {
      token, options: {method: 'put', json: input},
    });
  },
  assignSubstitute(token: string, storeId: number, shiftId: number, substituteMemberId: number | null, version: number) {
    return authenticatedRequest(path(storeId, `/shifts/${shiftId}/substitute-assign`), shiftSchema, {
      token, options: {method: 'put', json: {substituteMemberId, version}},
    });
  },
  claimSubstitute(token: string, storeId: number, shiftId: number, version: number) {
    return authenticatedRequest(path(storeId, `/shifts/${shiftId}/substitute-claim`), shiftSchema, {
      token, options: {method: 'put', json: {version}},
    });
  },
  async downloadShiftsExcel(token: string, storeId: number, month: string): Promise<ShiftsFileResult> {
    const filename = `shifts-${storeId}-${month}.xlsx`;
    const response = await authenticatedRawRequest(path(storeId, '/shifts.xlsx'), {
      token, options: {searchParams: {month}},
    });
    if (Platform.OS === 'web') {
      const url = URL.createObjectURL(await response.blob());
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = filename;
      anchor.click();
      URL.revokeObjectURL(url);
      return {kind: 'downloaded', filename};
    }
    if (!await Sharing.isAvailableAsync()) {
      throw new LocalShareUnavailableError(Platform.OS);
    }
    const file = new File(Paths.cache, filename);
    file.write(new Uint8Array(await response.arrayBuffer()));
    await Sharing.shareAsync(file.uri, {mimeType: EXCEL_MIME, UTI: 'org.openxmlformats.spreadsheetml.sheet'});
    return {kind: 'shared', uri: file.uri};
  },
  async printShiftsPdf(token: string, storeId: number, month: string): Promise<ShiftsFileResult> {
    const [year, monthNumber] = month.split('-').map(Number);
    const from = `${month}-01`;
    const to = `${month}-${String(new Date(year, monthNumber, 0).getDate()).padStart(2, '0')}`;
    const shifts = await authenticatedRequest(path(storeId, '/shifts'), z.array(shiftSchema), {
      token, options: {searchParams: {from, to}},
    });
    const html = shiftsPdfHtml(month, shifts);
    if (Platform.OS === 'web') {
      // A hidden iframe (not a new window) avoids popup blockers entirely.
      const url = URL.createObjectURL(new Blob([html], {type: 'text/html'}));
      const iframe = document.createElement('iframe');
      iframe.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;';
      iframe.addEventListener('load', () => {
        iframe.contentWindow?.print();
        setTimeout(() => {
          document.body.removeChild(iframe);
          URL.revokeObjectURL(url);
        }, 1000);
      });
      iframe.src = url;
      document.body.appendChild(iframe);
      return {kind: 'downloaded', filename: `shifts-${storeId}-${month}.pdf`};
    }
    if (!await Sharing.isAvailableAsync()) {
      throw new LocalShareUnavailableError(Platform.OS);
    }
    const {uri} = await Print.printToFileAsync({html});
    await Sharing.shareAsync(uri, {mimeType: 'application/pdf', UTI: 'com.adobe.pdf'});
    return {kind: 'shared', uri};
  },
} as const;
