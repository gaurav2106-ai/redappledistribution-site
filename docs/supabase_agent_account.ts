// Supabase Edge Function: agent-account
// Lets signed-in staff fix the EMAIL and ADDRESS of retailer accounts that were added by an agent (Admin > Edit accounts).
//  - agents see and edit only the accounts they added themselves (their address is tagged "[Added by agent <their email>]" when the account is created)
//  - owners (Gaurav, Sapna, sales@) see and edit every agent-added account
//  - nothing else about an account can be changed here (no phone, name, status or password)
// Deploy as function name: agent-account. Verify JWT: OFF (the function checks the token and is_admin() itself).
// Secrets used (already available to every function): SUPABASE_URL, SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY.
const ORIGINS = ['https://redappledistribution.com', 'https://www.redappledistribution.com'];
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const cors = (o: string) => ({ 'Access-Control-Allow-Origin': o, 'Access-Control-Allow-Headers': 'content-type, authorization, apikey, x-client-info', 'Access-Control-Allow-Methods': 'POST, OPTIONS', Vary: 'Origin' });
const json = (o: unknown, status: number, origin: string) => new Response(JSON.stringify(o), { status, headers: { 'Content-Type': 'application/json', ...cors(origin) } });
const TAG = '[Added by agent ';

async function db(path: string, init: RequestInit = {}) {
  const key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
  return fetch(Deno.env.get('SUPABASE_URL')! + '/rest/v1/' + path, { ...init, headers: { apikey: key, Authorization: 'Bearer ' + key, 'Content-Type': 'application/json', ...(init.headers || {}) } });
}

Deno.serve(async (req) => {
  const origin = req.headers.get('origin') || '';
  const allow = ORIGINS.includes(origin) ? origin : ORIGINS[0];
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors(allow) });
  if (req.method !== 'POST' || !ORIGINS.includes(origin)) return json({ error: 'not allowed' }, 403, allow);

  // 1. who is calling? must be a signed-in admin (agent or owner)
  const jwt = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  const apikey = req.headers.get('apikey') || Deno.env.get('SUPABASE_ANON_KEY') || '';
  const base = Deno.env.get('SUPABASE_URL')!;
  const sk = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
  if (!jwt) return json({ error: 'sign in required' }, 401, allow);
  const who = await fetch(base + '/auth/v1/user', { headers: { apikey, Authorization: 'Bearer ' + jwt } });
  if (!who.ok) return json({ error: 'sign in required' }, 401, allow);
  const user = await who.json();
  const me = String(user.email || '').trim().toLowerCase();
  const adm = await fetch(base + '/rest/v1/rpc/is_admin', { method: 'POST', headers: { apikey, Authorization: 'Bearer ' + jwt, 'Content-Type': 'application/json' }, body: '{}' });
  if (!adm.ok || (await adm.json()) !== true) return json({ error: 'permission denied' }, 403, allow);
  const own = await fetch(base + '/rest/v1/rpc/is_owner', { method: 'POST', headers: { apikey, Authorization: 'Bearer ' + jwt, 'Content-Type': 'application/json' }, body: '{}' });
  const isOwner = own.ok && (await own.json()) === true;

  let b: Record<string, unknown>;
  try { b = await req.json(); } catch { return json({ error: 'bad request' }, 400, allow); }
  const action = String(b.action || '');

  // does this agent own the account? (agents: only accounts they added; owners: any agent-added account)
  const mine = (reqs: unknown) => {
    const r = String(reqs || '').toLowerCase();
    return isOwner ? r.includes(TAG.toLowerCase()) : r.includes((TAG + me + ']').toLowerCase());
  };

  // 2-0. account numbers (RA-A1001...) for every retailer, so agents see the same numbers as owners. Returns ids and numbers only.
  if (action === 'acctnos') {
    const rows = await db('profiles?select=id,email,shop,created_at&order=created_at.asc&limit=5000').then((r) => r.json()).catch(() => null);
    const adm2 = await db('admin_emails?select=email').then((r) => r.json()).catch(() => []);
    const staff = new Set((Array.isArray(adm2) ? adm2 : []).map((r: Record<string, unknown>) => String(r.email || '').toLowerCase()));
    if (!Array.isArray(rows)) return json({ error: 'could not load' }, 502, allow);
    const isStaff = (r: Record<string, unknown>) => {
      const e = String(r.email || '').trim().toLowerCase();
      return /@redappledistro\.com$/.test(e) || staff.has(e) || /^(iamgauravdgr52@gmail\.com|gaurav[^@]*@.+)$/.test(e) || /^test\b/i.test(String(r.shop || '').trim());
    };
    const ids = rows.filter((r: Record<string, unknown>) => !isStaff(r)).sort((x: Record<string, unknown>, y: Record<string, unknown>) => String(x.created_at || '').localeCompare(String(y.created_at || '')) || String(x.id).localeCompare(String(y.id)));
    const map: Record<string, string> = {};
    ids.forEach((r: Record<string, unknown>, i: number) => { map[String(r.id)] = 'RA-A' + String(1001 + i); });
    return json({ map }, 200, allow);
  }

  // 2a. list the accounts this person may edit
  if (action === 'list') {
    const like = isOwner ? TAG : TAG + me + ']';
    const rows = await db('profiles?select=id,email,name,shop,phone,address,state,status,created_at,requirements&requirements=ilike.' + encodeURIComponent('*' + like + '*') + '&order=created_at.desc&limit=300').then((r) => r.json()).catch(() => null);
    if (!Array.isArray(rows)) return json({ error: 'could not load' }, 502, allow);
    const out = rows.filter((r: Record<string, unknown>) => mine(r.requirements)).map((r: Record<string, unknown>) => {
      const m = String(r.requirements || '').match(/\[Added by agent ([^\]]+)\]/i);
      return { id: r.id, email: r.email, name: r.name, shop: r.shop, phone: r.phone, address: r.address, state: r.state, status: r.status, created_at: r.created_at, added_by: m ? m[1] : '' };
    });
    return json({ accounts: out }, 200, allow);
  }

  // 2b. change email and/or address
  if (action === 'update') {
    const id = String(b.id || '');
    if (!/^[0-9a-f-]{36}$/i.test(id)) return json({ error: 'bad request' }, 400, allow);
    const rows = await db('profiles?id=eq.' + id + '&select=id,email,shop,address,requirements,status').then((r) => r.json()).catch(() => null);
    const rec = Array.isArray(rows) ? rows[0] : null;
    if (!rec) return json({ error: 'account not found' }, 404, allow);
    if (!mine(rec.requirements)) return json({ error: 'permission denied' }, 403, allow);
    // never touch a staff login
    const stf = await db('admin_emails?email=eq.' + encodeURIComponent(String(rec.email || '').toLowerCase()) + '&select=email').then((r) => r.json()).catch(() => null);
    if (Array.isArray(stf) && stf.length) return json({ error: 'permission denied' }, 403, allow);

    const newEmail = b.email == null ? '' : String(b.email).trim().toLowerCase();
    const newShop = b.shop == null ? '' : String(b.shop).replace(/[\r\n]+/g, ' ').trim().slice(0, 80);
    if (b.shop != null && newShop.length < 2) return json({ error: 'invalid shop' }, 422, allow);
    const newAddr = b.address == null ? '' : String(b.address).trim().slice(0, 200);
    if (newEmail && !EMAIL_RE.test(newEmail)) return json({ error: 'invalid email' }, 422, allow);
    if (b.address != null && newAddr.length < 8) return json({ error: 'invalid address' }, 422, allow);
    const patch: Record<string, unknown> = {};
    let emailChanged = false;

    if (newEmail && newEmail !== String(rec.email || '').toLowerCase()) {
      // is the target email already a staff login?
      const stf2 = await db('admin_emails?email=eq.' + encodeURIComponent(newEmail) + '&select=email').then((r) => r.json()).catch(() => null);
      if (Array.isArray(stf2) && stf2.length) return json({ error: 'email in use' }, 409, allow);
      const dup = await db('profiles?email=eq.' + encodeURIComponent(newEmail) + '&select=id').then((r) => r.json()).catch(() => null);
      if (Array.isArray(dup) && dup.length) return json({ error: 'email in use' }, 409, allow);
      // an account that has already been confirmed is live: only owners may move it to another email
      const au = await fetch(base + '/auth/v1/admin/users/' + id, { headers: { apikey: sk, Authorization: 'Bearer ' + sk } });
      if (!au.ok) return json({ error: 'account not found' }, 404, allow);
      const auj = await au.json();
      const confirmed = !!(auj.email_confirmed_at || auj.confirmed_at);
      if (confirmed && !isOwner) return json({ error: 'already active' }, 409, allow);
      const up = await fetch(base + '/auth/v1/admin/users/' + id, { method: 'PUT', headers: { apikey: sk, Authorization: 'Bearer ' + sk, 'Content-Type': 'application/json' }, body: JSON.stringify({ email: newEmail, email_confirm: confirmed }) });
      if (!up.ok) return json({ error: up.status === 422 ? 'email in use' : 'update failed' }, up.status === 422 ? 409 : 502, allow);
      patch.email = newEmail;
      patch.requirements = (String(rec.requirements || '') + ' [Email corrected by ' + me + ' on ' + new Date().toISOString().slice(0, 10) + ']').slice(0, 600);
      emailChanged = true;
      // an unconfirmed account needs the customer to confirm the corrected address
      if (!confirmed) {
        await fetch(base + '/auth/v1/resend?redirect_to=' + encodeURIComponent('https://redappledistribution.com/shop/account/signin'), { method: 'POST', headers: { apikey, 'Content-Type': 'application/json' }, body: JSON.stringify({ type: 'signup', email: newEmail }) }).catch(() => null);
      }
    }
    if (b.address != null && newAddr !== String(rec.address || '')) patch.address = newAddr;
    if (b.shop != null && newShop !== String(rec.shop || '')) patch.shop = newShop;
    if (!Object.keys(patch).length) return json({ success: true, unchanged: true }, 200, allow);
    const pr = await db('profiles?id=eq.' + id, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify(patch) });
    if (!pr.ok) return json({ error: 'update failed' }, 502, allow);
    return json({ success: true, email: patch.email || rec.email, address: patch.address || rec.address, shop: patch.shop || rec.shop, emailChanged }, 200, allow);
  }

  return json({ error: 'bad request' }, 400, allow);
});
