// Supabase Edge Function: send-lead
// Emails website submissions to sales@redappledistro.com through Resend. Secret: RESEND_API_KEY. Verify JWT: OFF.
// Protection: only redappledistribution.com origin, fixed recipient and subject, required fields, field caps,
// database rate limit per visitor and overall (table public.lead_hits), spam-trap field.
// Guest quote requests are also saved to public.guest_quotes (run docs/supabase_guest_quotes.sql once).
// Guests also get a branded "we have your quote request" email with an invitation to create an account
// (sent once per email address per hour, never blocks the lead, reply-to sales@).
const TO = 'sales@redappledistro.com';
const SITE = 'https://redappledistribution.com';
const GUEST_FROM = 'Red Apple Distribution <quotes@mail.redappledistribution.com>';
const FROM = 'Red Apple Website <quotes@mail.redappledistribution.com>';
const ORIGINS = ['https://redappledistribution.com', 'https://www.redappledistribution.com'];
const SUBJECTS: Record<string, string> = {
  quote: 'New QUOTE request - Red Apple Distribution',
  contact: 'New contact message - Red Apple Distribution',
  subscribe: 'New newsletter sign-up - Red Apple Distribution',
  review: 'New customer REVIEW (to approve) - Red Apple Distribution',
  account: 'New retailer account - Red Apple Distribution',
};
const PER_VISITOR = 5;   // sends per visitor per 10 minutes
const OVERALL = 40;      // sends overall per hour (protects the inbox and the Resend plan)
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

const esc = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] as string));
const cors = (origin: string) => ({
  'Access-Control-Allow-Origin': origin,
  'Access-Control-Allow-Headers': 'content-type, authorization, apikey, x-client-info',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  Vary: 'Origin',
});
const json = (o: unknown, status: number, origin: string) =>
  new Response(JSON.stringify(o), { status, headers: { 'Content-Type': 'application/json', ...cors(origin) } });

function val(v: unknown): string {
  if (v == null || v === '') return '-';
  const s = typeof v === 'object' ? JSON.stringify(v, null, 1) : String(v);
  return s.slice(0, 4000);
}

async function db(path: string, init: RequestInit = {}) {
  const base = Deno.env.get('SUPABASE_URL')!;
  const key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
  return fetch(base + '/rest/v1/' + path, {
    ...init,
    headers: { apikey: key, Authorization: 'Bearer ' + key, 'Content-Type': 'application/json', ...(init.headers || {}) },
  });
}

// ---- Guest welcome email: same Red Apple look as the order and tracking emails.
const F = 'font-family:Arial,Helvetica,sans-serif;';
const SERIF = "font-family:Georgia,'Times New Roman',serif;";
const clean = (v: unknown, n: number) => String(v ?? '').replace(/[\r\n\t]+/g, ' ').trim().slice(0, n);
const kicker = (t: string) => '<p style="margin:0 0 4px;' + F + 'font-size:12px;letter-spacing:.16em;text-transform:uppercase;color:#790B13;font-weight:700">' + t + '</p>';
const btn = (href: string, label: string, solid: boolean) => '<a href="' + href + '" style="display:inline-block;margin:0 6px 10px;padding:' + (solid ? '15px 32px' : '13px 28px') + ';border-radius:999px;'
  + (solid ? 'background:#790B13;color:#FFF0DC;' : 'border:2px solid #790B13;color:#790B13;') + 'font-weight:700;font-size:16px;text-decoration:none;' + F + '">' + label + '</a>';
const step = (n: string, done: boolean, t1: string, t2: string) => '<tr><td width="46" valign="top" style="padding:0 0 16px"><div style="width:32px;height:32px;line-height:32px;border-radius:50%;background:' + (done ? '#2E7D4F' : '#790B13') + ';color:#FFF0DC;text-align:center;font-weight:700;font-size:15px;' + F + '">' + (done ? '&#10003;' : n) + '</div></td>'
  + '<td valign="top" style="padding:0 0 16px;' + F + 'font-size:15px;line-height:1.5;color:#2b0a0d"><b>' + t1 + '</b><br><span style="color:#6b4a45">' + t2 + '</span></td></tr>';

function contactPlan(body: Record<string, unknown>) {
  const pref = clean(body.preferred_contact, 30).toLowerCase(), num = clean(body.whatsapp, 30), mail = clean(body.email, 120);
  if (pref.includes('whatsapp')) return { how: 'on WhatsApp' + (num ? ' at ' + num : ''), short: 'WhatsApp' };
  if (pref.includes('phone') || pref.includes('call')) return { how: 'by phone call' + (num ? ' at ' + num : ''), short: 'a phone call' };
  if (pref.includes('email')) return { how: 'by email at ' + mail, short: 'email' };
  return { how: 'using the contact details you gave us', short: 'your preferred contact method' };
}

async function guestWelcome(body: Record<string, unknown>) {
  const first = clean(body.name, 60).split(' ')[0] || 'there';
  const ref = clean(body.ref, 40).replace(/[^A-Za-z0-9-]/g, '').toUpperCase();
  const shop = clean(body.business, 80);
  const cp = contactPlan(body);
  const items = (Array.isArray(body.items) ? body.items : []).filter((i) => i && typeof i === 'object') as Record<string, unknown>[];
  const thumbs = new Set<number>();
  try {
    const idx = await fetch(SITE + '/shop/assets/em/index.json', { signal: AbortSignal.timeout(3000) }).then((r) => r.json());
    if (Array.isArray(idx)) idx.forEach((n: unknown) => thumbs.add(Number(n)));
  } catch { /* letter tiles are used instead */ }
  const shown = items.slice(0, 8), more = items.length - shown.length;
  const row = (it: Record<string, unknown>) => {
    const name = clean(it.display_name || it.product || 'Item', 120), flavor = clean(it.flavor, 80);
    const qty = clean(it.quantity, 12) ? clean(it.quantity, 12) + ' ' + clean(it.unit || 'Box', 20) : '';
    const id = Number(it.id) > 0 ? Number(it.id) : 0;
    const img = id && thumbs.has(id)
      ? '<img src="' + SITE + '/shop/assets/em/' + id + '.jpg" width="64" height="64" alt="" style="display:block;border:1px solid #E3CFB0;border-radius:12px;background:#fff">'
      : '<div style="width:64px;height:64px;line-height:64px;border-radius:12px;background:#F6EAD6;border:1px solid #E3CFB0;text-align:center;' + SERIF + 'font-size:26px;font-weight:700;color:#790B13">' + esc(name.charAt(0).toUpperCase() || 'R') + '</div>';
    return '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-top:1px solid #F0E3CE"><tr><td width="80" valign="top" style="padding:12px 0">' + img + '</td>'
      + '<td valign="top" style="padding:12px 4px 12px 4px;' + F + 'color:#2b0a0d"><div style="font-size:15px;line-height:1.35;font-weight:700">' + esc(name) + '</div>'
      + (flavor ? '<div style="font-size:13px;color:#6b4a45;margin-top:2px">' + esc(flavor) + '</div>' : '')
      + (qty ? '<div style="font-size:14px;margin-top:5px;color:#790B13;font-weight:700">' + esc(qty) + '</div>' : '') + '</td></tr></table>';
  };
  const card = shown.length
    ? '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:6px 0 20px;background:#fff;border:1px solid #E3CFB0;border-radius:16px"><tr><td style="padding:18px 22px 10px">'
      + kicker('Your request' + (ref ? ' &nbsp;|&nbsp; <span style="white-space:nowrap">' + esc(ref) + '</span>' : '')) + shown.map(row).join('')
      + (more > 0 ? '<p style="margin:6px 0 8px;' + F + 'font-size:14px;color:#6b4a45">and ' + more + ' more item' + (more === 1 ? '' : 's') + '</p>' : '') + '</td></tr></table>'
    : '';
  const steps = '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 22px;background:#F6EAD6;border:1px solid #E3CFB0;border-radius:16px"><tr><td style="padding:22px 24px 6px">'
    + kicker('What happens next') + '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:12px">'
    + step('1', true, 'Request received', 'Your quote request is in and our team has it.')
    + step('2', false, 'We prepare your pricing', 'We check availability for your state and build your quote.')
    + step('3', false, 'We reach out to you', 'Someone from our team will contact you ' + esc(cp.how) + ', just as you asked.')
    + '</table></td></tr></table>';
  const perks = ['See all your quotes and order status in one place', 'Keep a saved cart so reordering takes a minute', 'Track your shipments any time', 'Your details are filled in the next time you ask for a quote'];
  const acct = '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 8px;background:#790B13;border-radius:16px"><tr><td style="padding:26px 26px 14px;text-align:center">'
    + '<p style="margin:0 0 4px;' + F + 'font-size:12px;letter-spacing:.16em;text-transform:uppercase;color:#F0B9A4;font-weight:700">While you wait</p>'
    + '<h2 style="margin:0 0 12px;' + SERIF + 'font-size:26px;line-height:1.2;color:#FFF0DC">Create your free account</h2>'
    + '<p style="margin:0 auto 14px;max-width:460px;' + F + 'font-size:15px;line-height:1.6;color:#FFF0DC">It takes about a minute, and it makes ordering from us faster.</p>'
    + '<table role="presentation" align="center" cellpadding="0" cellspacing="0" style="margin:0 auto 18px;text-align:left">' + perks.map((p) => '<tr><td valign="top" style="padding:0 10px 7px 0;' + F + 'font-size:15px;color:#FFF0DC">&#10003;</td><td style="padding:0 0 7px;' + F + 'font-size:15px;line-height:1.45;color:#FFF0DC">' + esc(p) + '</td></tr>').join('') + '</table>'
    + '<a href="' + SITE + '/shop/account/signup" style="display:inline-block;padding:15px 32px;border-radius:999px;background:#FFF0DC;color:#790B13;font-weight:700;font-size:16px;text-decoration:none;' + F + '">Create my account</a></td></tr></table>';
  const inner = '<p style="margin:0 0 16px">Hi ' + esc(first) + ',</p>'
    + '<p style="margin:0 0 16px">Thank you for your quote request' + (shop ? ' for <b>' + esc(shop) + '</b>' : '') + '. We have it, and our team is already working on it. You do not need to do anything else right now.</p>'
    + card + steps
    + '<p style="margin:0 0 20px;text-align:center">' + 'Need to add something or change your list? Just reply to this email or message us.' + '</p>'
    + '<div style="text-align:center;margin:0 0 24px">' + btn('https://wa.me/15026163671', 'Message us', false) + btn(SITE + '/shop/', 'Keep browsing', false) + '</div>'
    + acct
    + '<p style="margin:24px 0 0">Best regards,<br><b>Red Apple Distribution Sales</b><br><span style="color:#790B13">(347) 937-9103 | sales@redappledistro.com</span></p>';
  const html = '<!doctype html><html><body style="margin:0;padding:0;background:#EFE2CF">'
    + '<div style="display:none;max-height:0;overflow:hidden;opacity:0">We have your quote request' + (ref ? ' ' + esc(ref) : '') + '. Our team will contact you soon.</div>'
    + '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#EFE2CF"><tr><td align="center" style="padding:24px 10px">'
    + '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:640px;background:#FFF8EC;border-radius:18px;overflow:hidden;border:1px solid #E3CFB0;' + F + 'color:#2b0a0d">'
    + '<tr><td style="background:#4E070C;padding:22px 32px 4px"><a href="' + SITE + '"><img src="' + SITE + '/shop/assets/email-logo.png" width="170" alt="Red Apple Distribution" style="display:block;border:0;height:auto;max-width:100%"></a></td></tr>'
    + '<tr><td style="background:#4E070C;padding:14px 32px 30px;border-bottom:6px solid #790B13"><img src="' + SITE + '/shop/assets/guest-banner.gif" width="576" alt="Quote received' + (ref ? ' ' + esc(ref) : '') + '" style="display:block;border:0;height:auto;max-width:100%;border-radius:12px"></td></tr>'
    + '<tr><td style="padding:30px 32px 30px;' + F + 'font-size:16px;line-height:1.65">' + inner + '</td></tr>'
    + '<tr><td style="background:#790B13;padding:20px 32px;' + F + 'font-size:13px;line-height:1.7;color:#FFF0DC;text-align:center;border-top:1px solid #A33A40"><b style="font-size:14px">Red Apple Distribution</b><br>'
    + '<a href="mailto:sales@redappledistro.com" style="color:#FFF0DC">sales@redappledistro.com</a> &nbsp;|&nbsp; (347) 937-9103 &nbsp;|&nbsp; WhatsApp +1 (502) 616-3671<br>'
    + '<span style="opacity:.85">Wholesale only. Sold to licensed retailers, 21+.</span></td></tr>'
    + '</table></td></tr></table></body></html>';
  const text = 'Hi ' + first + ',\n\nThank you for your quote request' + (shop ? ' for ' + shop : '') + (ref ? ' (' + ref + ')' : '') + '. We have it, and our team is already working on it.\n\n'
    + (shown.length ? 'YOUR REQUEST\n' + shown.map((it) => '- ' + clean(it.display_name || it.product || 'Item', 120) + (clean(it.flavor, 80) ? ' | ' + clean(it.flavor, 80) : '') + (clean(it.quantity, 12) ? ': ' + clean(it.quantity, 12) + ' ' + clean(it.unit || 'Box', 20) : '')).join('\n') + (more > 0 ? '\nand ' + more + ' more' : '') + '\n\n' : '')
    + 'WHAT HAPPENS NEXT\n1. Request received.\n2. We prepare your pricing and check availability for your state.\n3. Someone from our team will contact you ' + cp.how + '.\n\n'
    + 'WHILE YOU WAIT: CREATE YOUR FREE ACCOUNT\nSee your quotes and order status in one place, keep a saved cart, and track your shipments. It takes about a minute: ' + SITE + '/shop/account/signup\n\n'
    + 'Need to add something? Just reply to this email or message us on WhatsApp +1 (502) 616-3671.\n\nBest regards,\nRed Apple Distribution Sales\n(347) 937-9103 | sales@redappledistro.com\nWholesale only. Sold to licensed retailers, 21+.';
  return { subject: 'We have your quote request' + (ref ? ' - ' + ref : '') + ' | Red Apple Distribution', html, text };
}

Deno.serve(async (req) => {
  const origin = req.headers.get('origin') || '';
  const okOrigin = ORIGINS.includes(origin);
  const allow = okOrigin ? origin : ORIGINS[0];
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors(allow) });
  if (req.method !== 'POST' || !okOrigin) return json({ success: false, error: 'not allowed' }, 403, allow);

  // rate limit, stored in the database so it holds across function instances
  const ip = (req.headers.get('x-forwarded-for') || 'unknown').split(',')[0].trim().slice(0, 64);
  try {
    const tenMin = new Date(Date.now() - 600000).toISOString();
    const hour = new Date(Date.now() - 3600000).toISOString();
    const [a, b] = await Promise.all([
      db('lead_hits?select=id&ip=eq.' + encodeURIComponent(ip) + '&at=gte.' + tenMin + '&limit=50').then((r) => r.json()),
      db('lead_hits?select=id&at=gte.' + hour + '&limit=200').then((r) => r.json()),
    ]);
    if (!Array.isArray(a) || !Array.isArray(b)) return json({ success: false, error: 'unavailable' }, 503, allow);
    if (a.length >= PER_VISITOR || b.length >= OVERALL) return json({ success: false, error: 'too many requests' }, 429, allow);
    await db('lead_hits', { method: 'POST', body: JSON.stringify({ ip }), headers: { Prefer: 'return=minimal' } });
    if (Math.random() < 0.05) await db('lead_hits?at=lt.' + new Date(Date.now() - 86400000).toISOString(), { method: 'DELETE' });
  } catch {
    return json({ success: false, error: 'unavailable' }, 503, allow);
  }

  let body: Record<string, unknown>;
  try {
    const raw = await req.text();
    if (raw.length > 60000) return json({ success: false, error: 'too large' }, 413, allow);
    body = JSON.parse(raw);
    if (!body || typeof body !== 'object' || Array.isArray(body) || Object.keys(body).length > 60) throw new Error('shape');
  } catch {
    return json({ success: false, error: 'bad request' }, 400, allow);
  }
  if (body._honey) return json({ success: true }, 200, allow); // bots: pretend it worked
  const type = String(body.type || '');
  if (!SUBJECTS[type]) return json({ success: false, error: 'bad type' }, 400, allow);

  const email = String(body.email || '').trim();
  if ((type === 'quote' || type === 'contact' || type === 'account') && !EMAIL_RE.test(email)) return json({ success: false, error: 'email required' }, 400, allow);
  if (type === 'subscribe' && !String(body.contact || '').trim()) return json({ success: false, error: 'contact required' }, 400, allow);
  if (type === 'quote' && (!String(body.business || '').trim() || !String(body.name || '').trim())) {
    return json({ success: false, error: 'business and name required' }, 400, allow);
  }

  // keep a copy of guest quote requests (visitors who are not signed in) so staff can see them in Admin > Quotes
  let welcomeGuest = false, guestRowId = '';
  if (type === 'quote' && !body.account) {
    try {
      // one welcome email per address per hour (a double click or a second quote right away does not email them twice)
      const seen = await db('guest_quotes?select=id&payload->>email=eq.' + encodeURIComponent(email.replace(/[%*,()]/g, '')) + '&created_at=gte.' + new Date(Date.now() - 3600000).toISOString() + '&limit=1').then((r) => r.json());
      welcomeGuest = Array.isArray(seen) && seen.length === 0;
    } catch { /* if the check fails, skip the welcome rather than risk a repeat */ }
    try {
      const copy: Record<string, unknown> = {};
      for (const k of Object.keys(body)) if (!k.startsWith('_')) copy[k] = body[k];
      const boxes = Number(body.total_boxes);
      const ins = await db('guest_quotes', {
        method: 'POST',
        headers: { Prefer: 'return=representation' },
        body: JSON.stringify({ ref: String(body.ref || '').slice(0, 40), total_boxes: Number.isFinite(boxes) ? boxes : 0, payload: copy }),
      }).then((r) => r.json());
      if (Array.isArray(ins) && ins[0] && ins[0].id) guestRowId = String(ins[0].id);
    } catch { /* never block the email */ }
  }

  const key = (Deno.env.get('RESEND_API_KEY') || Deno.env.get('ESEND_API_KEY'));
  if (!key) return json({ success: false, error: 'not configured' }, 500, allow);

  let subject = SUBJECTS[type];
  if (type === 'account') {
    const shop = String(body.shop || '').replace(/[\r\n]+/g, ' ').trim().slice(0, 80);
    if (shop) subject = 'New retailer account: ' + shop;
  }
  const skip = new Set(['_subject', '_template', '_captcha', '_honey', 'items']);
  const keys = Object.keys(body).filter((k) => !skip.has(k));
  const rows = keys
    .map((k) => '<tr><td style="padding:6px 12px;border:1px solid #e5d9c8;background:#faf3e8;font-weight:600;vertical-align:top;white-space:nowrap">' + esc(k.slice(0, 60).replace(/_/g, ' ')) + '</td><td style="padding:6px 12px;border:1px solid #e5d9c8;white-space:pre-wrap">' + esc(val(body[k])) + '</td></tr>')
    .join('');
  const html = '<div style="font-family:Arial,sans-serif;font-size:14px;color:#2b0a0d"><h2 style="margin:0 0 12px">' + esc(subject) + '</h2><table style="border-collapse:collapse">' + rows + '</table></div>';
  const text = keys.map((k) => k.slice(0, 60) + ': ' + val(body[k])).join('\n');

  const payload: Record<string, unknown> = { from: FROM, to: [TO], subject, html, text };
  if (EMAIL_RE.test(email)) payload.reply_to = email;

  const r = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!r.ok) return json({ success: false, error: 'send failed' }, 502, allow);

  // welcome the guest: their request is in, we will contact them, and they can create an account
  if (welcomeGuest && EMAIL_RE.test(email)) {
    try {
      const g = await guestWelcome(body);
      const w = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' },
        body: JSON.stringify({ from: GUEST_FROM, to: [email], reply_to: TO, subject: g.subject, html: g.html, text: g.text }),
      });
      // remember it on the guest quote so Admin > Quotes shows "Quote received email sent"
      if (w.ok && guestRowId) {
        const keep: Record<string, unknown> = {};
        for (const k of Object.keys(body)) if (!k.startsWith('_')) keep[k] = body[k];
        await db('guest_quotes?id=eq.' + guestRowId, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ payload: { ...keep, received_emailed_at: new Date().toISOString(), received_emailed_by: 'automatic' } }) }).catch(() => null);
      }
    } catch { /* the lead already reached sales; never fail the visitor over the welcome email */ }
  }
  return json({ success: true }, 200, allow);
});
