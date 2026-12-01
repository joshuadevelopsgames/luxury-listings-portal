/**
 * OnlineIndicator - Green dot when user is online, or "Last seen: X ago" when offline.
 * lastSeenAt: ISO string (Supabase timestamptz), Date, number (ms since epoch), or legacy Firestore Timestamp.
 */
import React from 'react';
import { formatDistanceToNow } from 'date-fns';

const ONLINE_THRESHOLD_MS = 5 * 60 * 1000; // 5 min

export function getLastSeenMs(lastSeenAt) {
  if (lastSeenAt == null) return null;
  if (typeof lastSeenAt === 'number') return Number.isFinite(lastSeenAt) ? lastSeenAt : null;
  // Supabase returns timestamptz as an ISO string, e.g. "2026-12-01T12:41:54.11+00:00"
  if (typeof lastSeenAt === 'string') {
    const ms = Date.parse(lastSeenAt);
    return Number.isNaN(ms) ? null : ms;
  }
  if (lastSeenAt instanceof Date) {
    const ms = lastSeenAt.getTime();
    return Number.isNaN(ms) ? null : ms;
  }
  if (lastSeenAt?.toMillis) return lastSeenAt.toMillis(); // legacy Firestore Timestamp
  return null;
}

export function isOnline(lastSeenAt) {
  const ms = getLastSeenMs(lastSeenAt);
  if (ms == null) return false;
  return Date.now() - ms < ONLINE_THRESHOLD_MS;
}

export function formatLastSeen(lastSeenAt) {
  const ms = getLastSeenMs(lastSeenAt);
  if (ms == null) return null;
  return formatDistanceToNow(ms, { addSuffix: true });
}

const OnlineIndicator = ({ lastSeenAt, showLabel = true, className = '' }) => {
  const ms = getLastSeenMs(lastSeenAt);
  const online = ms != null && Date.now() - ms < ONLINE_THRESHOLD_MS;
  const label = formatLastSeen(lastSeenAt);

  return (
    <span className={`inline-flex items-center gap-1.5 text-[12px] text-ink-muted ${className}`}>
      <span
        className={`shrink-0 rounded-full ${online ? 'bg-positive' : 'bg-ink-muted/50'} ${online ? 'w-2 h-2' : 'w-1.5 h-1.5'}`}
        title={online ? 'Online' : label ? `Last seen ${label}` : 'Never seen'}
        aria-hidden
      />
      {showLabel && (online ? <span>Online</span> : label ? <span>Last seen {label}</span> : <span>Never seen</span>)}
    </span>
  );
};

export default OnlineIndicator;
