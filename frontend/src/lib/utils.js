import { formatDistanceToNow } from 'date-fns';
import { ar } from 'date-fns/locale';

export function formatNumber(num) {
  if (!num && num !== 0) return '0';
  if (num >= 1_000_000_000) return (num / 1_000_000_000).toFixed(1) + 'B';
  if (num >= 1_000_000) return (num / 1_000_000).toFixed(1) + 'M';
  if (num >= 1_000) return (num / 1_000).toFixed(1) + 'K';
  return num.toString();
}

export function formatDuration(seconds) {
  if (!seconds) return '0:00';
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = Math.floor(seconds % 60);
  
  if (h > 0) return `${h}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  return `${m}:${s.toString().padStart(2, '0')}`;
}

export function timeAgo(date) {
  if (!date) return '';
  try {
    const d = new Date(date);
    return formatDistanceToNow(d, { addSuffix: true, locale: ar });
  } catch {
    return '';
  }
}

export function formatDate(date) {
  if (!date) return '';
  return new Date(date).toLocaleDateString('ar-MA', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
}
