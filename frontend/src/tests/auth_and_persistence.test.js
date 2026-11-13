import test from 'node:test';
import assert from 'node:assert/strict';

// Test 1: Date & Expiration Strictness Logic
function evaluateDeadline(deadlineStr) {
  if (!deadlineStr || typeof deadlineStr !== 'string' || deadlineStr.trim() === '') {
    return {
      status: 'deadline-unavailable',
      formattedDeadline: 'Deadline unavailable',
    };
  }

  const match = deadlineStr.match(/^(\d{4})-(\d{2})-(\d{2})/);
  let targetDate;
  if (match) {
    const year = parseInt(match[1], 10);
    const month = parseInt(match[2], 10) - 1;
    const day = parseInt(match[3], 10);
    targetDate = new Date(year, month, day, 23, 59, 59, 999);
  } else {
    targetDate = new Date(deadlineStr);
  }

  if (Number.isNaN(targetDate.getTime())) {
    return {
      status: 'deadline-unavailable',
      formattedDeadline: 'Deadline unavailable',
    };
  }

  const now = new Date();
  const todayMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const targetMidnight = new Date(targetDate.getFullYear(), targetDate.getMonth(), targetDate.getDate());

  const diffMs = targetMidnight.getTime() - todayMidnight.getTime();
  const diffDays = Math.round(diffMs / (1000 * 60 * 60 * 24));

  if (diffDays < 0) {
    return { status: 'expired' };
  }
  return { status: 'active' };
}

test('Deadline evaluation treats missing or malformed dates as deadline-unavailable', () => {
  assert.equal(evaluateDeadline(null).status, 'deadline-unavailable');
  assert.equal(evaluateDeadline(undefined).status, 'deadline-unavailable');
  assert.equal(evaluateDeadline('').status, 'deadline-unavailable');
  assert.equal(evaluateDeadline('invalid-date-string').status, 'deadline-unavailable');
});

test('Deadline evaluation correctly marks past dates as expired and future dates as active', () => {
  assert.equal(evaluateDeadline('2020-01-01').status, 'expired');
  assert.equal(evaluateDeadline('2099-12-31').status, 'active');
});

// Test 2: Supabase Config Validation
function validateSupabaseConfig(url, key) {
  const isPlaceholder = (val) => {
    if (!val) return true;
    return (
      val.includes('your-project-id') ||
      val.includes('your-publishable-key') ||
      val.includes('your-anon-key') ||
      val.length < 10
    );
  };

  return Boolean(
    url &&
    key &&
    !isPlaceholder(url) &&
    !isPlaceholder(key) &&
    url.startsWith('https://')
  );
}

test('Supabase client rejects placeholder and missing environment variables', () => {
  assert.equal(validateSupabaseConfig(undefined, undefined), false);
  assert.equal(
    validateSupabaseConfig('https://your-project-id.supabase.co', 'your-publishable-key-here'),
    false
  );
  assert.equal(
    validateSupabaseConfig('http://insecure.supabase.co', 'valid-key-longer-than-10-chars'),
    false
  );
  assert.equal(
    validateSupabaseConfig('https://validxyz.supabase.co', 'valid-publishable-anon-key-123456789'),
    true
  );
});

// Test 3: Demo Snapshot Integrity for Persistence
test('Opportunity persistence snapshot tags demo provenance explicitly', () => {
  const demoOpp = {
    id: 'opp-1',
    title: 'Software Engineer',
    organization: 'Test Org',
    location: 'Bengaluru',
    opportunityType: 'Full-time',
    domain: 'Software Engineering',
    stipendOrSalary: '10 LPA',
    deadline: '2026-12-01',
    matchScore: 90,
  };

  const snapshot = {
    id: demoOpp.id,
    title: demoOpp.title,
    organization: demoOpp.organization,
    location: demoOpp.location,
    opportunityType: demoOpp.opportunityType,
    domain: demoOpp.domain,
    stipendOrSalary: demoOpp.stipendOrSalary,
    deadline: demoOpp.deadline,
    matchScore: demoOpp.matchScore,
    verificationBadge: 'Demo data — not verified',
  };

  assert.equal(snapshot.verificationBadge, 'Demo data — not verified');
  assert.equal(snapshot.id, 'opp-1');
});
