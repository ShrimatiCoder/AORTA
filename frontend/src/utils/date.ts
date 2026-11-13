/**
 * Centralized Date & Deadline Utilities for AORTA.
 * Enforces strict expiration logic:
 * - An opportunity is 'expired' ONLY if its deadline is a valid date strictly before the start of today in the user's local timezone.
 * - Missing or malformed deadlines are classified as 'deadline-unavailable', never assumed active or expired.
 */

export interface DeadlineAnalysis {
  status: 'active' | 'expired' | 'deadline-unavailable';
  formattedDeadline: string;
  relativeNotice: string;
  daysRemaining: number | null;
}

/**
 * Validates whether a date string is parseable and valid.
 */
export function isValidDateString(dateStr: string | null | undefined): boolean {
  if (!dateStr || typeof dateStr !== 'string' || dateStr.trim() === '') {
    return false;
  }
  const timestamp = Date.parse(dateStr);
  return !Number.isNaN(timestamp);
}

/**
 * Normalizes a Date to midnight (00:00:00.000) local time for clean day-level comparisons.
 */
function toLocalMidnight(date: Date): Date {
  const normalized = new Date(date);
  normalized.setHours(0, 0, 0, 0);
  return normalized;
}

/**
 * Parses a date string into a local Date object, accounting for ISO YYYY-MM-DD.
 */
export function parseLocalDate(dateStr: string): Date | null {
  if (!isValidDateString(dateStr)) return null;

  // If YYYY-MM-DD, parse year, month-1, day explicitly to avoid UTC-midnight timezone rollback
  const match = dateStr.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (match) {
    const year = parseInt(match[1], 10);
    const month = parseInt(match[2], 10) - 1;
    const day = parseInt(match[3], 10);
    return new Date(year, month, day, 23, 59, 59, 999); // Inclusive till end of day
  }

  const d = new Date(dateStr);
  return Number.isNaN(d.getTime()) ? null : d;
}

/**
 * Analyzes an opportunity deadline against current local time.
 */
export function evaluateDeadline(deadlineStr: string | null | undefined): DeadlineAnalysis {
  if (!isValidDateString(deadlineStr)) {
    return {
      status: 'deadline-unavailable',
      formattedDeadline: 'Deadline unavailable',
      relativeNotice: 'No verified deadline provided',
      daysRemaining: null,
    };
  }

  const targetDate = parseLocalDate(deadlineStr!);
  if (!targetDate) {
    return {
      status: 'deadline-unavailable',
      formattedDeadline: 'Deadline unavailable',
      relativeNotice: 'Malformed date',
      daysRemaining: null,
    };
  }

  const now = new Date();
  const todayMidnight = toLocalMidnight(now);
  const targetMidnight = toLocalMidnight(targetDate);

  // Exact formatted string e.g. "15 Nov 2026"
  const formattedDeadline = targetDate.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });

  const diffMs = targetMidnight.getTime() - todayMidnight.getTime();
  const diffDays = Math.round(diffMs / (1000 * 60 * 60 * 24));

  if (diffDays < 0) {
    const daysAgo = Math.abs(diffDays);
    return {
      status: 'expired',
      formattedDeadline,
      relativeNotice: daysAgo === 1 ? 'Expired yesterday' : `Expired ${daysAgo} days ago`,
      daysRemaining: diffDays,
    };
  }

  if (diffDays === 0) {
    return {
      status: 'active',
      formattedDeadline,
      relativeNotice: 'Deadline today',
      daysRemaining: 0,
    };
  }

  if (diffDays === 1) {
    return {
      status: 'active',
      formattedDeadline,
      relativeNotice: '1 day left',
      daysRemaining: 1,
    };
  }

  return {
    status: 'active',
    formattedDeadline,
    relativeNotice: `${diffDays} days left`,
    daysRemaining: diffDays,
  };
}

/**
 * Helper to check if an opportunity is strictly expired.
 */
export function isOpportunityExpired(deadlineStr: string | null | undefined): boolean {
  const analysis = evaluateDeadline(deadlineStr);
  return analysis.status === 'expired';
}
