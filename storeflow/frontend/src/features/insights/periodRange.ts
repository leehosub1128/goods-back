export type Period = 'day' | 'week' | 'month' | 'custom';
export type DateRange = {readonly from: string; readonly to: string};

const DAY = 86_400_000;

function parseDate(value: string): Date | null {
  const date = new Date(`${value}T00:00:00`);
  return Number.isNaN(date.getTime()) || formatDate(date) !== value ? null : date;
}

export function formatDate(date: Date): string {
  const year = String(date.getFullYear()).padStart(4, '0');
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function periodRange(period: Exclude<Period, 'custom'>, today: string): DateRange {
  const date = parseDate(today);
  if (!date) return {from: today, to: today};
  if (period === 'day') return {from: today, to: today};
  if (period === 'week') {
    const mondayOffset = (date.getDay() + 6) % 7;
    const monday = new Date(date);
    monday.setDate(date.getDate() - mondayOffset);
    const sunday = new Date(monday);
    sunday.setDate(monday.getDate() + 6);
    return {from: formatDate(monday), to: formatDate(sunday)};
  }
  return {
    from: formatDate(new Date(date.getFullYear(), date.getMonth(), 1)),
    to: formatDate(new Date(date.getFullYear(), date.getMonth() + 1, 0)),
  };
}

export function validateRange(range: DateRange): string | null {
  const from = parseDate(range.from);
  const to = parseDate(range.to);
  if (!from || !to) return '날짜를 YYYY-MM-DD 형식으로 입력해 주세요.';
  if (from > to) return '시작일은 종료일보다 늦을 수 없습니다.';
  if ((to.getTime() - from.getTime()) / DAY >= 366) return '조회 기간은 1년 이내로 선택해 주세요.';
  return null;
}

export function shiftRange(range: DateRange, direction: -1 | 1): DateRange {
  const from = parseDate(range.from);
  const to = parseDate(range.to);
  if (!from || !to) return range;
  const days = Math.round((to.getTime() - from.getTime()) / DAY) + 1;
  from.setDate(from.getDate() + days * direction);
  to.setDate(to.getDate() + days * direction);
  return {from: formatDate(from), to: formatDate(to)};
}
