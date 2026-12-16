import {test} from 'node:test';
import assert from 'node:assert/strict';
import worker from '../infrastructure/kids-d1.mjs';
const key = 'a'.repeat(64);
const request = (sql, auth = key, params = []) => new Request('https://example.test/query', {
  method: 'POST',
  headers: { Authorization: 'Bearer ' + auth },
  body: JSON.stringify({ sql, params }),
});
test('account storage requires its dedicated server credential', async () => {
  let accessed = false;
  const result = await worker.fetch(request('SELECT 1', 'b'.repeat(64)), {
    BRIDGE_SECRET: key, DB: { prepare() { accessed = true; } },
  });
  assert.equal(result.status, 401);
  assert.equal(accessed, false);
});
test('account storage binds values separately and never caches the response', async () => {
  const sql = 'SELECT id FROM accounts WHERE email=?', input = "test'@example.invalid";
  const result = await worker.fetch(request(sql, key, [input]), {
    BRIDGE_SECRET: key, DB: { prepare(statement) {
      assert.equal(statement, sql);
      return { bind(value) {
        assert.equal(value, input);
        return { all: async () => ({ success: true, results: [{ id: 'qa' }] }) };
      } };
    } },
  });
  assert.equal(result.status, 200);
  assert.equal(result.headers.get('Cache-Control'), 'no-store');
  assert.deepEqual(await result.json(), { ok: true, results: [{ id: 'qa' }] });
});
test('storage disallows administrative and multi-statement SQL', async () => {
  const env = { BRIDGE_SECRET: key, DB: { prepare() { assert.fail('database reached'); } } };
  for (const sql of ['DROP TABLE accounts', 'PRAGMA database_list', 'SELECT * FROM sqlite_master', 'SELECT 1; SELECT 2'])
    assert.equal((await worker.fetch(request(sql), env)).status, 400);
});
