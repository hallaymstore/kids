// Server-to-server bridge bound to HALLAYM Kids' dedicated D1 database only.
// Deploy the module with a D1 binding called DB and a secret called BRIDGE_SECRET.
const reply = (status, payload) => Response.json(payload, { status, headers: { 'Cache-Control': 'no-store' } });
const keyPattern = /^[a-f0-9]{64}$/;
function matches(received, expected) {
  if (!keyPattern.test(received) || !keyPattern.test(expected)) return false;
  let diff = 0;
  for (let i = 0; i < 64; i++) diff |= received.charCodeAt(i) ^ expected.charCodeAt(i);
  return diff === 0;
}

export default {
  async fetch(request, env) {
    if (new URL(request.url).pathname !== '/query') return reply(404, { ok: false });
    if (request.method !== 'POST') return reply(405, { ok: false });
    if (!matches((request.headers.get('Authorization') || '').replace(/^Bearer /, ''), env.BRIDGE_SECRET || '')) {
      return reply(401, { ok: false });
    }
    try {
      const bytes = await request.arrayBuffer();
      if (bytes.byteLength > 131072) return reply(413, { ok: false });
      const { sql, params } = JSON.parse(new TextDecoder().decode(bytes));
      if (typeof sql !== 'string' || sql.length > 8192 ||
          !/^(?:SELECT |INSERT |UPDATE |DELETE |CREATE TABLE IF NOT EXISTS )/i.test(sql) ||
          /[;]|--|\/\*|\bsqlite_|\bpragma_/i.test(sql) ||
          !Array.isArray(params) || params.length > 128 ||
          params.some(value => value !== null && !['string', 'number'].includes(typeof value))) {
        return reply(400, { ok: false });
      }
      const query = env.DB.prepare(sql);
      const result = await (params.length ? query.bind(...params) : query).all();
      if (!result.success) return reply(503, { ok: false });
      return reply(200, { ok: true, results: result.results ?? [] });
    } catch {
      return reply(503, { ok: false });
    }
  },
};
