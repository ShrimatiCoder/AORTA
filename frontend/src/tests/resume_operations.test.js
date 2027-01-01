import test from 'node:test';
import assert from 'node:assert/strict';
import { deleteStoredResume, extractStoredResume } from '../services/resumeOperations.ts';

function fakeClient({ storageError = null, metadataError = null, missing = false } = {}) {
  const calls = [];
  let rowExists = !missing;
  const client = {
    from: (table) => {
      assert.equal(table, 'resumes');
      return {
        select: () => ({ eq: (_, id) => ({ maybeSingle: async () => ({
          data: rowExists ? { id, storage_path: `user/${id}.pdf` } : null, error: null,
        }) }) }),
        delete: () => ({ eq: async () => {
          calls.push('metadata');
          if (!metadataError) rowExists = false;
          return { error: metadataError };
        } }),
      };
    },
    storage: { from: () => ({ remove: async (paths) => {
      assert.deepEqual(paths, ['user/resume.pdf']);
      calls.push('storage');
      return { error: storageError };
    } }) },
  };
  return { client, calls, hasRow: () => rowExists, recover: () => { storageError = null; metadataError = null; } };
}

test('deletion removes private file before metadata', async () => {
  const f = fakeClient();
  assert.equal((await deleteStoredResume(f.client, 'resume')).success, true);
  assert.deepEqual(f.calls, ['storage', 'metadata']);
  assert.equal(f.hasRow(), false);
});

test('storage failure preserves the record and reports failure', async () => {
  const f = fakeClient({ storageError: { message: 'Unavailable' } });
  const result = await deleteStoredResume(f.client, 'resume');
  assert.equal(result.success, false);
  assert.match(result.error, /retry deletion/);
  assert.deepEqual(f.calls, ['storage']);
  assert.equal(f.hasRow(), true);
});

test('metadata failure remains visible and can be retried', async () => {
  const f = fakeClient({ metadataError: { message: 'Unavailable' } });
  assert.equal((await deleteStoredResume(f.client, 'resume')).success, false);
  assert.equal(f.hasRow(), true);
  assert.deepEqual(f.calls, ['storage', 'metadata']);
  f.recover();
  assert.equal((await deleteStoredResume(f.client, 'resume')).success, true);
  assert.equal(f.hasRow(), false);
  assert.deepEqual(f.calls, ['storage', 'metadata', 'storage', 'metadata']);
});

test('inaccessible record never triggers storage deletion', async () => {
  const f = fakeClient({ missing: true });
  assert.equal((await deleteStoredResume(f.client, 'resume')).success, false);
  assert.deepEqual(f.calls, []);
});

for (const status of ['completed', 'empty', 'failed', 'unexpected', undefined]) {
  test(`extraction handles server status ${status}`, async () => {
    const client = { functions: { invoke: async (name, options) => {
      assert.equal(name, 'extract-resume');
      assert.deepEqual(options.body, { resume_id: 'resume' });
      return { data: { status }, error: null };
    } } };
    assert.equal((await extractStoredResume(client, 'resume')).success, status === 'completed');
  });
}

test('transport failure offers recovery without overwriting server state', async () => {
  const client = { functions: { invoke: async () => { throw new Error('Network timeout'); } } };
  const result = await extractStoredResume(client, 'resume');
  assert.equal(result.success, false);
  assert.match(result.error, /Refresh/);
});

test('function HTTP error is not reported as successful extraction', async () => {
  const client = { functions: { invoke: async () => ({ data: null, error: { message: '503' } }) } };
  assert.equal((await extractStoredResume(client, 'resume')).success, false);
});
