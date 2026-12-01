// Supabase Edge Function: send-confirmation
// Lets signed-in Red Apple admins email an order confirmation to the customer of a quote, from Admin > Quotes.
// Secret: RESEND_API_KEY (already set for send-lead). Verify JWT: OFF (the function checks the token and is_admin() itself).
// Safety: admin only; the recipient is read from the database record, never from the request; subject and body are capped.
const FROM = 'Red Apple Distribution <quotes@mail.redappledistribution.com>';
const REPLY_TO = 'sales@redappledistro.com';
const BCC = ['sales@redappledistro.com'];
const ORIGINS = ['https://redappledistribution.com', 'https://www.redappledistribution.com'];
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const esc = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] as string));
const cors = (o: string) => ({ 'Access-Control-Allow-Origin': o, 'Access-Control-Allow-Headers': 'content-type, authorization, apikey, x-client-info', 'Access-Control-Allow-Methods': 'POST, OPTIONS', Vary: 'Origin' });
const json = (o: unknown, status: number, origin: string) => new Response(JSON.stringify(o), { status, headers: { 'Content-Type': 'application/json', ...cors(origin) } });

async function db(path: string, init: RequestInit = {}) {
  const key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
  return fetch(Deno.env.get('SUPABASE_URL')! + '/rest/v1/' + path, { ...init, headers: { apikey: key, Authorization: 'Bearer ' + key, 'Content-Type': 'application/json', ...(init.headers || {}) } });
}

Deno.serve(async (req) => {
  const origin = req.headers.get('origin') || '';
  const allow = ORIGINS.includes(origin) ? origin : ORIGINS[0];
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors(allow) });
  if (req.method !== 'POST' || !ORIGINS.includes(origin)) return json({ error: 'not allowed' }, 403, allow);

  // 1. who is calling? must be a signed-in admin
  const jwt = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  const apikey = req.headers.get('apikey') || Deno.env.get('SUPABASE_ANON_KEY') || '';
  const base = Deno.env.get('SUPABASE_URL')!;
  if (!jwt) return json({ error: 'sign in required' }, 401, allow);
  const who = await fetch(base + '/auth/v1/user', { headers: { apikey, Authorization: 'Bearer ' + jwt } });
  if (!who.ok) return json({ error: 'sign in required' }, 401, allow);
  const user = await who.json();
  const adm = await fetch(base + '/rest/v1/rpc/is_admin', { method: 'POST', headers: { apikey, Authorization: 'Bearer ' + jwt, 'Content-Type': 'application/json' }, body: '{}' });
  if (!adm.ok || (await adm.json()) !== true) return json({ error: 'permission denied' }, 403, allow);

  // 2. read the request
  let b: Record<string, unknown>;
  try { b = await req.json(); } catch { return json({ error: 'bad request' }, 400, allow); }
  const kind = String(b.kind || ''), id = String(b.id || '');
  const subject = String(b.subject || '').replace(/[\r\n]+/g, ' ').trim().slice(0, 150);
  const body = String(b.body || '').replace(/\r\n/g, '\n').trim().slice(0, 6000);
  if (!/^[0-9a-f-]{36}$/i.test(id) || !['quote', 'guest'].includes(kind) || !subject || !body) return json({ error: 'bad request' }, 400, allow);

  // 3. find the customer's email in the database
  const table = kind === 'guest' ? 'guest_quotes' : 'quotes';
  const rows = await db(table + '?id=eq.' + id + '&select=*').then((r) => r.json()).catch(() => null);
  const rec = Array.isArray(rows) ? rows[0] : null;
  if (!rec) return json({ error: 'quote not found' }, 404, allow);
  const pl = (rec.payload || {}) as Record<string, unknown>;
  if (pl.cancelled_at) return json({ error: 'quote is cancelled' }, 409, allow);
  let to = '';
  if (kind === 'quote' && rec.user_id) {
    const p = await db('profiles?id=eq.' + encodeURIComponent(String(rec.user_id)) + '&select=email').then((r) => r.json()).catch(() => null);
    if (Array.isArray(p) && p[0] && p[0].email) to = String(p[0].email).trim();
  }
  if (!EMAIL_RE.test(to)) to = String(pl.email || '').trim();
  if (!EMAIL_RE.test(to)) return json({ error: 'no email on file' }, 422, allow);

  // 4. send
  const key = Deno.env.get('RESEND_API_KEY') || Deno.env.get('ESEND_API_KEY');
  if (!key) return json({ error: 'not configured' }, 500, allow);
  const html = '<div style="font-family:Arial,sans-serif;font-size:15px;line-height:1.55;color:#2b0a0d;max-width:620px;white-space:pre-wrap">' + esc(body) + '</div>';
  const r = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from: FROM, to: [to], bcc: BCC, reply_to: REPLY_TO, subject, html, text: body }),
  });
  if (!r.ok) return json({ error: 'send failed' }, 502, allow);

  // 5. remember that it was sent
  const at = new Date().toISOString();
  await db(table + '?id=eq.' + id, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ confirmed_at: at, confirmed_by: String(user.email || '') }) }).catch(() => null);
  return json({ success: true, confirmed_at: at, to }, 200, allow);
});
