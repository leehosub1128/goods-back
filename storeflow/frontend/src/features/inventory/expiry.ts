export function expiryLabel(date: string | null, quantity: number, today = new Date().toLocaleDateString('sv-SE', {timeZone: 'Asia/Seoul'})): string | null {
  if (!date || quantity <= 0) return null;
  const days = Math.round((Date.parse(date + 'T00:00:00Z') - Date.parse(today + 'T00:00:00Z')) / 86400000);
  if (days < 0) return '유통기한 경과';
  if (days === 0) return '오늘 유통기한';
  return days <= 7 ? `유통기한 ${days}일 남음` : null;
}
