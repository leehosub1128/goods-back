import React, {useState} from 'react';
import {Modal, Pressable, ScrollView, Text, TextInput, View} from 'react-native';
import {KeyboardViewport} from '../../components/KeyboardViewport';
import {AppIcon} from '../../components/AppIcon';
import {ActionButton, SegmentedTabs} from '../../components/PdfControls';
import {palette} from '../../theme/palette';
import type {MemberRole} from '../../types/models';
import type {Shift} from './model';
import type {StaffOption} from '../issues/workspaceTypes';
import {
  attendanceStatusLabel,
  blockBounds,
  dateRange,
  shiftDate,
  shiftStatusLabel,
  shiftTimeLabel,
  trackEndHour,
  trackStartHour,
  workingMemberId,
} from './workforceUi';
import {workforceStyles as styles} from './workforceStyles';

type Props = {
  readonly role: MemberRole;
  readonly memberId: number;
  readonly staff: readonly StaffOption[];
  readonly shifts: readonly Shift[];
  readonly anchorDate: string;
  readonly span: 1 | 3;
  readonly actionError: string;
  readonly onAnchorDate: (date: string) => void;
  readonly onSpan: (span: 1 | 3) => void;
  readonly onCreate: (input: {readonly memberId: number; readonly workDate: string; readonly startTime: string; readonly endTime: string}) => void;
  readonly onDelete: (shift: Shift) => void;
  readonly onRequestSubstitute: (shift: Shift, requested: boolean) => void;
  readonly onAssignSubstitute: (shift: Shift, substituteMemberId: number | null) => void;
  readonly onClaimSubstitute: (shift: Shift) => void;
  readonly onDownloadExcel: () => void;
  readonly onPrintPdf: () => void;
  readonly pdfSupported: boolean;
  readonly onCopyWeek?: () => void;
};

const blockTone = {open: palette.statusOpen, pending: palette.statusPending, done: palette.statusDone} as const;

export function ScheduleView(props: Props) {
  const [selected, setSelected] = useState<Shift | null>(null);
  const [assigning, setAssigning] = useState<Shift | null>(null);
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState({memberId: 0, workDate: props.anchorDate, startTime: '09:00', endTime: '18:00'});

  const days = dateRange(props.anchorDate, props.span);
  const owner = props.role === 'OWNER';

  const openCreate = () => {
    setForm({memberId: props.staff[0]?.memberId ?? 0, workDate: props.anchorDate, startTime: '09:00', endTime: '18:00'});
    setCreating(true);
  };

  return (
    <View style={styles.scheduleDay}>
      <SegmentedTabs
        accessibilityLabel="스케줄 보기 범위"
        activeKey={String(props.span)}
        options={[{key: '1', label: '1일'}, {key: '3', label: '3일'}]}
        onChange={key => props.onSpan(key === '3' ? 3 : 1)}
      />
      <View style={styles.dayHeader}>
        <Pressable accessibilityLabel="이전 날짜" accessibilityRole="button" onPress={() => props.onAnchorDate(shiftDate(props.anchorDate, -props.span))} style={styles.monthArrow}>
          <AppIcon color={palette.royalBlue} name="chevron-back-outline" size={20} />
        </Pressable>
        <Text accessibilityLabel={`조회 날짜 ${props.anchorDate}`} style={styles.dayText}>
          {props.span === 1 ? props.anchorDate : `${props.anchorDate} ~ ${days[days.length - 1]}`}
        </Text>
        <Pressable accessibilityLabel="다음 날짜" accessibilityRole="button" onPress={() => props.onAnchorDate(shiftDate(props.anchorDate, props.span))} style={styles.monthArrow}>
          <AppIcon color={palette.royalBlue} name="chevron-forward-outline" size={20} />
        </Pressable>
      </View>

      {props.actionError ? <Text accessibilityRole="alert" style={styles.error}>{props.actionError}</Text> : null}
      {owner ? <ActionButton label="근무 추가" variant="outline" disabled={props.staff.length === 0} disabledReason={props.staff.length === 0 ? '먼저 직원이 매장에 합류해야 합니다.' : undefined} onPress={openCreate} /> : null}
      <ActionButton label="이번 달 근무표 엑셀 다운로드" variant="outline" onPress={props.onDownloadExcel} />
      {owner && props.onCopyWeek ? <ActionButton label="지난주 근무표 복사" variant="outline" onPress={props.onCopyWeek} /> : null}
      {props.pdfSupported ? <ActionButton label="이번 달 근무표 PDF" variant="outline" onPress={props.onPrintPdf} /> : null}

      {props.staff.length === 0 ? <Text style={styles.scheduleEmpty}>매장에 합류한 직원이 없습니다.</Text> : null}

      {days.map(day => {
        const dayShifts = props.shifts.filter(shift => shift.workDate === day);
        return (
          <View key={day} style={styles.scheduleDay}>
            <Text style={styles.scheduleDayLabel}>{day}</Text>
            {dayShifts.length === 0 ? <Text style={styles.scheduleEmpty}>등록된 근무가 없습니다.</Text> : null}
            {props.staff.map(person => {
              const working = dayShifts.filter(shift => workingMemberId(shift) === person.memberId);
              const handedOver = dayShifts.filter(shift => shift.status === 'SUBSTITUTE_ASSIGNED' && shift.memberId === person.memberId);
              if (working.length === 0 && handedOver.length === 0) return null;
              return (
                <View key={person.memberId} style={styles.scheduleRow}>
                  <Text numberOfLines={1} style={styles.scheduleName}>{person.name}</Text>
                  <View style={styles.scheduleTrack}>
                    {handedOver.map(shift => {
                      const bounds = blockBounds(shift.startTime, shift.endTime);
                      return (
                        <Pressable
                          accessibilityLabel={`${shift.workDate} ${shiftTimeLabel(shift.startTime)} 대타 ${shift.substituteMemberName ?? ''} 근무`}
                          accessibilityRole="button"
                          key={`ghost-${shift.shiftId}`}
                          onPress={() => setSelected(shift)}
                          style={[styles.scheduleBlock, styles.scheduleBlockGhost, {left: `${bounds.left}%`, width: `${bounds.width}%`, borderColor: palette.muted}]}>
                          <Text numberOfLines={1} style={styles.scheduleGhostText}>대타 {shift.substituteMemberName ?? ''}</Text>
                        </Pressable>
                      );
                    })}
                    {working.map(shift => {
                      const status = shiftStatusLabel(shift.status);
                      const bounds = blockBounds(shift.startTime, shift.endTime);
                      return (
                        <Pressable
                          accessibilityLabel={`${shift.workDate} ${shiftTimeLabel(shift.startTime)}-${shiftTimeLabel(shift.endTime)} ${person.name} ${status.label}`}
                          accessibilityRole="button"
                          key={shift.shiftId}
                          onPress={() => setSelected(shift)}
                          style={[styles.scheduleBlock, {left: `${bounds.left}%`, width: `${bounds.width}%`, backgroundColor: blockTone[status.tone]}]}>
                          <Text numberOfLines={1} style={styles.scheduleBlockText}>
                            {shiftTimeLabel(shift.startTime)}~{shiftTimeLabel(shift.endTime)}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>
              );
            })}
          </View>
        );
      })}

      <View style={styles.scheduleHours}>
        <Text style={styles.scheduleHourText}>{String(trackStartHour).padStart(2, '0')}:00</Text>
        <Text style={styles.scheduleHourText}>{String(Math.round((trackStartHour + trackEndHour) / 2)).padStart(2, '0')}:00</Text>
        <Text style={styles.scheduleHourText}>{String(trackEndHour).padStart(2, '0')}:00</Text>
      </View>

      <Modal animationType="fade" onRequestClose={() => setSelected(null)} transparent visible={selected !== null}>
        <Pressable accessibilityLabel="근무 상세 닫기" onPress={() => setSelected(null)} style={styles.sheetScrim}>
          <Pressable onPress={event => event.stopPropagation()} style={styles.sheetPanel}>
            {selected ? (
              <>
                <Text style={styles.sectionTitle}>{selected.memberName} · {selected.workDate}</Text>
                <Text style={styles.meta}>
                  {shiftTimeLabel(selected.startTime)}~{shiftTimeLabel(selected.endTime)} · {shiftStatusLabel(selected.status).label}
                </Text>
                {selected.substituteMemberName ? <Text style={styles.meta}>대타: {selected.substituteMemberName}</Text> : null}
                {selected.substituteNote ? <Text style={styles.meta}>사유: {selected.substituteNote}</Text> : null}
                {selected.attendanceStatus ? <Text style={styles.meta}>근태: {attendanceStatusLabel(selected.attendanceStatus)}</Text> : null}

                {selected.memberId === props.memberId && selected.status === 'SCHEDULED' ? (
                  <ActionButton label="대타 요청" onPress={() => { props.onRequestSubstitute(selected, true); setSelected(null); }} />
                ) : null}
                {selected.memberId === props.memberId && selected.status === 'SUBSTITUTE_NEEDED' ? (
                  <ActionButton label="대타 요청 취소" variant="outline" onPress={() => { props.onRequestSubstitute(selected, false); setSelected(null); }} />
                ) : null}
                {!owner && selected.memberId !== props.memberId && selected.status === 'SUBSTITUTE_NEEDED' ? (
                  <ActionButton label="대타 지원" onPress={() => { props.onClaimSubstitute(selected); setSelected(null); }} />
                ) : null}
                {owner && selected.status === 'SUBSTITUTE_NEEDED' ? (
                  <ActionButton label="대타 지정" onPress={() => { setAssigning(selected); setSelected(null); }} />
                ) : null}
                {owner && selected.status === 'SUBSTITUTE_ASSIGNED' ? (
                  <ActionButton label="대타 배정 해제" variant="outline" onPress={() => { props.onAssignSubstitute(selected, null); setSelected(null); }} />
                ) : null}
                {owner ? (
                  <ActionButton label="근무 삭제" variant="outline" onPress={() => { props.onDelete(selected); setSelected(null); }} />
                ) : null}
              </>
            ) : null}
            <Pressable accessibilityLabel="닫기" accessibilityRole="button" onPress={() => setSelected(null)} style={styles.monthArrow}>
              <Text style={styles.meta}>닫기</Text>
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>

      <Modal animationType="fade" onRequestClose={() => setAssigning(null)} transparent visible={assigning !== null}>
        <Pressable accessibilityLabel="대타 지정 닫기" onPress={() => setAssigning(null)} style={styles.sheetScrim}>
          <Pressable onPress={event => event.stopPropagation()} style={styles.sheetPanel}>
            <Text style={styles.sectionTitle}>대타 지정</Text>
            <ScrollView>
              {props.staff.filter(person => person.memberId !== assigning?.memberId).length === 0
                ? <Text style={styles.scheduleEmpty}>지정할 수 있는 다른 직원이 없습니다.</Text>
                : null}
              {props.staff.filter(person => person.memberId !== assigning?.memberId).map(person => (
                <Pressable
                  accessibilityLabel={`${person.name}에게 대타 지정`}
                  accessibilityRole="button"
                  key={person.memberId}
                  onPress={() => { if (assigning) props.onAssignSubstitute(assigning, person.memberId); setAssigning(null); }}
                  style={styles.staffRow}>
                  <Text style={styles.staffName}>{person.name}</Text>
                </Pressable>
              ))}
            </ScrollView>
            <ActionButton label="취소" variant="outline" onPress={() => setAssigning(null)} />
          </Pressable>
        </Pressable>
      </Modal>

      <Modal animationType="fade" onRequestClose={() => setCreating(false)} transparent visible={creating}>
        <KeyboardViewport>
          <Pressable accessibilityLabel="근무 추가 닫기" onPress={() => setCreating(false)} style={styles.sheetScrim}>
            <Pressable onPress={event => event.stopPropagation()} style={[styles.sheetPanel, {maxHeight: '95%'}]}>
              <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{gap: 8}}>
                <Text style={styles.sectionTitle}>근무 추가</Text>
                <Text style={styles.meta}>직원</Text>
                <View style={styles.actions}>
                  {props.staff.map(person => (
                    <Pressable
                      accessibilityLabel={`${person.name} 선택`}
                      accessibilityRole="button"
                      accessibilityState={{selected: form.memberId === person.memberId}}
                      key={person.memberId}
                      onPress={() => setForm(current => ({...current, memberId: person.memberId}))}
                      style={[styles.wageButton, form.memberId === person.memberId ? undefined : {backgroundColor: palette.surface}]}>
                      <Text style={styles.wageButtonText}>{person.name}</Text>
                    </Pressable>
                  ))}
                </View>
                <Text style={styles.meta}>날짜 (YYYY-MM-DD)</Text>
                <TextInput accessibilityLabel="근무 날짜" style={styles.field} value={form.workDate} onChangeText={value => setForm(current => ({...current, workDate: value}))} />
                <Text style={styles.meta}>시작 시각 (HH:MM)</Text>
                <TextInput accessibilityLabel="시작 시각" style={styles.field} value={form.startTime} onChangeText={value => setForm(current => ({...current, startTime: value}))} />
                <Text style={styles.meta}>종료 시각 (HH:MM)</Text>
                <TextInput accessibilityLabel="종료 시각" style={styles.field} value={form.endTime} onChangeText={value => setForm(current => ({...current, endTime: value}))} />
                <ActionButton
                  label="추가"
                  disabled={form.memberId === 0}
                  onPress={() => { props.onCreate(form); setCreating(false); }}
                />
                <ActionButton label="취소" variant="outline" onPress={() => setCreating(false)} />
              </ScrollView>
            </Pressable>
          </Pressable>
        </KeyboardViewport>
      </Modal>
    </View>
  );
}
