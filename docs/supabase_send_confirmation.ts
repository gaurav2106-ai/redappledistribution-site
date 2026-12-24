// Supabase Edge Function: send-confirmation
// Lets signed-in Red Apple admins email an order confirmation to the customer of a quote (Admin > Quotes),
// a branded welcome email to an approved retailer account (Admin > Accounts, kind 'account'),
// or the branded "Quote received" email to a guest who requested a quote without an account (Admin > Quotes, kind 'received').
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


// Branded marketing-style HTML for account emails (welcome). The admin edits the opening text; the rest is fixed Red Apple content.
const SITE = 'https://redappledistribution.com';
const CATS = ['Disposable vapes', 'Flower and pre-rolls', 'Hemp products', 'Edibles', 'Kratom', 'Smoke accessories'];
const BRANDS = ['Geek Bar', 'Foger', 'Razz', 'Kama', 'Melow Felow', 'Hazy Mary', 'Limitless', '7pure', 'Dozo', 'Delta'];
const WHY: string[][] = [
  ['A happy, growing customer base.', 'Stores in your area are already ordering from us and coming back to restock.'],
  ['100% genuine product only.', 'We do not ship or deal in dupes, duplicates or lookalikes, so you can stock with confidence.'],
  ['Reliable fulfilment.', 'Your shelves stay full of what sells.'],
  ['Mix and match.', 'Combine categories in a single order, and we tailor the list to your store and your customers, not a one-size-fits-all catalogue.'],
  ['Easy reordering.', "Just email, call or WhatsApp our team and we'll handle it."],
];
const F = 'font-family:Arial,Helvetica,sans-serif;';
const SERIF = "font-family:Georgia,'Times New Roman',serif;";
const kicker = (t: string, c = '#790B13') => '<p style="margin:0 0 4px;' + F + 'font-size:12px;letter-spacing:.16em;text-transform:uppercase;color:' + c + ';font-weight:700">' + t + '</p>';
const h2 = (t: string, c = '#2b0a0d', mb = 16) => '<h2 style="margin:0 0 ' + mb + 'px;' + SERIF + 'font-size:26px;line-height:1.2;color:' + c + '">' + t + '</h2>';
const tile = (t: string, bg: string, bd: string, fg: string, l: number, r: number, pad: string) => '<td style="padding:0 ' + r + 'px 10px ' + l + 'px"><div style="background:' + bg + ';' + (bd ? 'border:1px solid ' + bd + ';' : '') + 'border-radius:14px;padding:' + pad + ';text-align:center;' + F + 'font-size:14px;font-weight:700;color:' + fg + '">' + esc(t) + '</div></td>';
function grid(items: string[], cols: number, bg: string, bd: string, fg: string, pad: string) {
  const rows: string[] = [];
  for (let i = 0; i < items.length; i += cols) {
    rows.push('<tr>' + items.slice(i, i + cols).map((t, j, arr) => tile(t, bg, bd, fg, j === 0 ? 0 : 5, j === arr.length - 1 ? 0 : 5, pad)).join('') + '</tr>');
  }
  return '<table role="presentation" width="100%" cellpadding="0" cellspacing="0">' + rows.join('') + '</table>';
}
function brandedHtml(body: string, title: string) {
  const blocks = body.split(/\n{2,}/).map((b) => b.trim()).filter(Boolean);
  const out = blocks.map((b) => {
    const lines = b.split('\n'), bullets = lines.filter((l) => /^- /.test(l));
    if (bullets.length && lines.slice(lines.length - bullets.length).every((l) => /^- /.test(l))) {
      const head = lines.slice(0, lines.length - bullets.length);
      return (head.length ? '<p style="margin:0 0 8px">' + head.map(esc).join('<br>') + '</p>' : '')
        + '<ul style="margin:0 0 14px;padding-left:22px">' + bullets.map((l) => '<li style="margin:0 0 6px">' + esc(l.slice(2)) + '</li>').join('') + '</ul>';
    }
    return '<p style="margin:0 0 14px">' + lines.map(esc).join('<br>') + '</p>';
  }).join('');
  const why = WHY.map((w, i) => '<tr><td width="44" valign="top" style="padding:0 0 16px"><div style="width:34px;height:34px;line-height:34px;border-radius:50%;background:#790B13;color:#FFF0DC;text-align:center;font-weight:700;' + F + '">' + (i + 1) + '</div></td><td style="padding:0 0 16px;' + F + 'font-size:15px;line-height:1.55"><b>' + esc(w[0]) + '</b> ' + esc(w[1]) + '</td></tr>').join('');
  const cta = (href: string, label: string, solid: boolean) => '<a href="' + href + '" style="display:inline-block;margin:0 6px 10px;padding:15px 30px;border-radius:999px;font-weight:700;font-size:16px;text-decoration:none;' + F + (solid ? 'background:#790B13;color:#FFF0DC;border:2px solid #790B13' : 'background:#FFF8EC;color:#790B13;border:2px solid #790B13') + '">' + label + '</a>';
  return '<!doctype html><html><body style="margin:0;padding:0;background:#EFE2CF">'
    + '<div style="display:none;max-height:0;overflow:hidden;opacity:0">' + esc(title) + '</div>'
    + '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#EFE2CF"><tr><td align="center" style="padding:24px 10px">'
    + '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:640px;background:#FFF8EC;border-radius:18px;overflow:hidden;border:1px solid #E3CFB0;' + F + 'color:#2b0a0d">'
    + '<tr><td style="background:#2E0407;padding:9px 20px;' + F + 'font-size:12px;letter-spacing:.08em;text-transform:uppercase;color:#E9C9A6;text-align:center">US wholesale for smoke shops, liquor stores and convenience stores</td></tr>'
    + '<tr><td style="background:#4E070C;padding:22px 32px 6px"><a href="' + SITE + '"><img src="' + SITE + '/shop/assets/email-logo.png" width="170" alt="Red Apple Distribution" style="display:block;border:0;height:auto"></a></td></tr>'
    + '<tr><td style="background:#4E070C;padding:18px 32px 34px;border-bottom:6px solid #790B13">'
    + '<p style="margin:0 0 12px;' + F + 'font-size:12px;letter-spacing:.16em;text-transform:uppercase;color:#E9A78F;font-weight:700">Account confirmed</p>'
    + '<div style="margin:0 0 24px"><img src="' + SITE + '/shop/assets/welcome-banner.gif" width="576" alt="Welcome to Red Apple. Your account is ready." style="display:block;border:0;height:auto;max-width:100%;border-radius:10px"></div>'
    + '<a href="' + SITE + '/shop/" style="display:inline-block;padding:15px 30px;border-radius:999px;background:#FFF0DC;color:#790B13;font-weight:700;font-size:16px;text-decoration:none;' + F + '">See what we supply</a></td></tr>'
    + '<tr><td style="padding:34px 32px 8px;' + F + 'font-size:16px;line-height:1.65">' + out + '</td></tr>'
    + '<tr><td style="padding:18px 32px 6px">' + kicker('What we supply') + h2('Six categories, one order') + grid(CATS, 3, '#fff', '#E3CFB0', '#4E070C', '16px 10px') + '</td></tr>'
    + '<tr><td style="padding:20px 32px 4px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#790B13;border-radius:16px"><tr><td style="padding:24px 24px 14px">'
    + kicker('Our top sellers right now', '#F0B9A4') + h2('The brands that move fastest', '#FFF0DC') + grid(BRANDS, 2, '#FFF0DC', '', '#4E070C', '13px 8px').replace(/font-size:14px/g, 'font-size:15px')
    + '</td></tr></table></td></tr>'
    + '<tr><td style="padding:30px 32px 6px">' + kicker('Why stores reorder from us') + h2('Built around your store', '#2b0a0d', 18) + '<table role="presentation" width="100%" cellpadding="0" cellspacing="0">' + why + '</table></td></tr>'
    + '<tr><td style="padding:6px 32px 8px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F6EAD6;border:1px solid #E3CFB0;border-radius:14px"><tr><td style="padding:18px 20px;' + F + 'font-size:15px;line-height:1.6"><b style="color:#790B13">Fast, simple delivery.</b> We ship across the US with FedEx and UPS, straight to your door. Availability of some products depends on your state, and we will only offer you what you can sell in yours.</td></tr></table></td></tr>'
    + '<tr><td style="padding:26px 32px 34px;text-align:center;' + F + '">' + kicker('Your next step') + '<h2 style="margin:0 0 12px;' + SERIF + 'font-size:28px;line-height:1.2;color:#2b0a0d">Let us take your first order</h2>'
    + '<p style="margin:0 auto 22px;max-width:480px;font-size:16px;line-height:1.6">Reply with the categories or brands you want to stock, plus the best time and the best way to reach you (call, text or WhatsApp), and I will send back a ready-to-order list with pricing, plus your invoice. The sooner you order, the sooner these top sellers are on your shelves and earning for you.</p>'
    + cta('mailto:sales@redappledistro.com?subject=My%20first%20order', 'Reply with my list', true) + cta('https://wa.me/15026163671', 'Message us', false) + '</td></tr>'
    + '<tr><td style="padding:0 32px 30px;border-top:1px solid #E3CFB0;' + F + 'font-size:16px;line-height:1.6"><p style="margin:24px 0 0">Best regards,<br><b>Red Apple Distribution Sales</b><br><span style="color:#790B13">(347) 937-9103 | sales@redappledistro.com</span></p></td></tr>'
    + '<tr><td style="background:#790B13;padding:22px 32px;' + F + 'font-size:13px;line-height:1.7;color:#FFF0DC;text-align:center"><b style="font-size:14px">Red Apple Distribution</b><br>Wholesale supply for smoke shops, liquor stores and convenience stores across the United States.<br>'
    + '<a href="mailto:sales@redappledistro.com" style="color:#FFF0DC">sales@redappledistro.com</a> &nbsp;|&nbsp; (347) 937-9103 &nbsp;|&nbsp; WhatsApp +1 (502) 616-3671<br>'
    + '<span style="opacity:.85">Wholesale only. Sold to licensed retailers, 21+.</span></td></tr>'
    + '</table></td></tr></table></body></html>';
}
// Plain-text twin of the same email, for mail apps that do not show HTML.
function brandedText(body: string) {
  return body + '\n\nWHAT WE SUPPLY\n' + CATS.map((c) => '- ' + c).join('\n') + '\n\nOUR TOP SELLERS RIGHT NOW\n' + BRANDS.join(', ')
    + '\n\nWHY STORES REORDER FROM US\n' + WHY.map((w) => '- ' + w[0] + ' ' + w[1]).join('\n')
    + '\n\nFast, simple delivery: we ship across the US with FedEx and UPS. Availability of some products depends on your state, and we will only offer you what you can sell in yours.'
    + '\n\nYOUR NEXT STEP\nReply with the categories or brands you want to stock, plus the best time and way to reach you (call, text or WhatsApp +1 (502) 616-3671), and I will send back a ready-to-order list with pricing, plus your invoice.'
    + '\n\nBest regards,\nRed Apple Distribution Sales\n(347) 937-9103 | sales@redappledistro.com\nWholesale only. Sold to licensed retailers, 21+.';
}

// Branded order confirmation (quotes): same Red Apple look as the welcome email, laid out like a marketing-tool receipt.
// Animated banner, order card with product photos and prices, price summary, what happens next (invoice and tracking
// number by email shortly), a one-line pointer to tracking on the website, Message us. The admin's text is rendered, never replaced.
type Item = Record<string, unknown>;
const money = (n: unknown) => '$' + (Math.round(Number(n) * 100) / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
function orderHtml(body: string, title: string, items: Item[], thumbs: Set<number>) {
  const SUM = /^(Items|Shipping|Order total|Total):\s*(.+)$/i;
  const ref = (title.match(/RA-[A-Z0-9-]+/i) || [''])[0].toUpperCase();
  const blocks = body.split(/\n{2,}/).map((b) => b.trim()).filter(Boolean);
  const wrap = (inner: string) => '<tr><td style="padding:0 32px">' + inner + '</td></tr>';
  const row = (it: Item | null, text: string) => {
    const t = text.replace(/^- /, ''), i = t.lastIndexOf(': ');
    const head = i > 0 ? t.slice(0, i) : t, qtyText = i > 0 ? t.slice(i + 2) : '';
    const name = String((it && (it.display_name || it.product)) || head.replace(/\s*\(.*\)\s*$/, '')).trim();
    const sub = it ? [it.flavor, it.note].filter((x) => x && String(x).trim()).map(String).join(' | ') : (head.match(/\((.*)\)\s*$/) || ['', ''])[1].replace(/\$[\d.,]+ each,?\s*/g, '').replace(/shipping \$[\d.,]+,?\s*/g, '').replace(/^[,\s]+|[,\s]+$/g, '');
    const id = it && Number(it.id) > 0 ? Number(it.id) : 0;
    const img = id && thumbs.has(id)
      ? '<img src="' + SITE + '/shop/assets/em/' + id + '.jpg" width="72" height="72" alt="" style="display:block;border:1px solid #E3CFB0;border-radius:12px;background:#fff">'
      : '<div style="width:72px;height:72px;line-height:72px;border-radius:12px;background:#F6EAD6;border:1px solid #E3CFB0;text-align:center;' + SERIF + 'font-size:28px;font-weight:700;color:#790B13">' + esc(name.charAt(0).toUpperCase() || 'R') + '</div>';
    const price = it && Number(it.agent_price) > 0 ? money(it.agent_price) + ' each' : '';
    const lt = it && Number(it.line_total) > 0 ? money(it.line_total) : '';
    return '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-top:1px solid #F0E3CE"><tr>'
      + '<td width="88" valign="top" style="padding:14px 0">' + img + '</td>'
      + '<td valign="top" style="padding:14px 8px 14px 4px;' + F + 'color:#2b0a0d"><div style="font-size:16px;line-height:1.35;font-weight:700">' + esc(name) + '</div>'
      + (sub ? '<div style="font-size:13px;line-height:1.4;color:#6b4a45;margin-top:2px">' + esc(sub) + '</div>' : '')
      + '<div style="font-size:14px;margin-top:6px;color:#790B13;font-weight:700">' + esc(qtyText) + (price ? ' <span style="font-weight:400;color:#6b4a45">&nbsp;|&nbsp; ' + esc(price) + '</span>' : '') + '</div></td>'
      + (lt ? '<td align="right" valign="top" style="padding:14px 0;' + F + 'font-size:16px;font-weight:700;color:#2b0a0d;white-space:nowrap">' + esc(lt) + '</td>' : '') + '</tr></table>';
  };
  const out = blocks.map((b) => {
    const lines = b.split('\n');
    if (/^order details$/i.test(lines[0])) {
      const bul = lines.slice(1).filter((l) => /^- /.test(l)), rest = lines.slice(1).filter((l) => !/^- /.test(l));
      const aligned = items.length === bul.length;
      return '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:6px 0 16px;background:#fff;border:1px solid #E3CFB0;border-radius:16px"><tr><td style="padding:18px 22px 8px">'
        + kicker('Your order' + (ref ? ' &nbsp;|&nbsp; ' + esc(ref) : ''))
        + (bul.length ? bul.map((l, k) => row(aligned ? items[k] : null, l)).join('') : '<p style="margin:8px 0 0;font-size:15px">' + lines.slice(1).map(esc).join('<br>') + '</p>')
        + (bul.length && rest.length ? '<p style="margin:6px 0 10px;' + F + 'font-size:14px;color:#6b4a45">' + rest.map(esc).join('<br>') + '</p>' : '')
        + '</td></tr></table>';
    }
    if (lines.length && lines.every((l) => SUM.test(l))) {
      return '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 22px;background:#790B13;border-radius:16px"><tr><td style="padding:16px 24px">'
        + lines.map((l) => {
          const m = l.match(SUM)!, last = /^(Order total|Total)$/i.test(m[1]);
          const st = 'padding:' + (last ? '8px 0 2px' : '4px 0') + ';' + F + 'color:#FFF0DC;' + (last ? 'font-weight:700;border-top:1px solid #A33A40;' : '');
          return '<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td style="' + st + 'font-size:' + (last ? 18 : 15) + 'px">' + esc(m[1]) + '</td><td align="right" style="' + st + 'font-size:' + (last ? 22 : 15) + 'px">' + esc(m[2]) + '</td></tr></table>';
        }).join('') + '</td></tr></table>';
    }
    return '<p style="margin:0 0 16px">' + lines.map(esc).join('<br>') + '</p>';
  });
  // split so "what happens next" sits right after the totals and before the closing text
  const idx = blocks.findIndex((b) => b.split('\n').every((l) => SUM.test(l)));
  const cut = idx >= 0 ? idx + 1 : Math.min(2, out.length);
  const step = (n: string, done: boolean, t1: string, t2: string) => '<tr><td width="46" valign="top" style="padding:0 0 16px"><div style="width:32px;height:32px;line-height:32px;border-radius:50%;background:' + (done ? '#2E7D4F' : '#790B13') + ';color:#FFF0DC;text-align:center;font-weight:700;font-size:15px;' + F + '">' + (done ? '&#10003;' : n) + '</div></td>'
    + '<td valign="top" style="padding:0 0 16px;' + F + 'font-size:15px;line-height:1.5;color:#2b0a0d"><b>' + t1 + '</b><br><span style="color:#6b4a45">' + t2 + '</span></td></tr>';
  const next = '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:6px 0 20px;background:#F6EAD6;border:1px solid #E3CFB0;border-radius:16px"><tr><td style="padding:22px 24px 6px">'
    + kicker('What happens next') + '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:12px">'
    + step('1', true, 'Order confirmed', 'We have your order and our team is on it.')
    + step('2', false, 'Invoice and tracking number', 'We will email your invoice and tracking number shortly.')
    + step('3', false, 'On its way', 'Shipped across the US with FedEx or UPS.')
    + '</table></td></tr></table>';
  const trackLine = '<p style="margin:0 0 18px;font-size:15px;line-height:1.6;text-align:center;color:#2b0a0d">You can also track your orders any time in your account on our website.</p>'
    + '<div style="text-align:center;margin:0 0 8px"><a href="' + SITE + '/shop/account/" style="display:inline-block;margin:0 6px 10px;padding:14px 28px;border-radius:999px;background:#790B13;color:#FFF0DC;font-weight:700;font-size:16px;text-decoration:none;' + F + '">Track my order</a>'
    + '<a href="https://wa.me/15026163671" style="display:inline-block;margin:0 6px 10px;padding:13px 28px;border-radius:999px;border:2px solid #790B13;color:#790B13;font-weight:700;font-size:16px;text-decoration:none;' + F + '">Message us</a></div>';
  return '<!doctype html><html><body style="margin:0;padding:0;background:#EFE2CF">'
    + '<div style="display:none;max-height:0;overflow:hidden;opacity:0">' + esc(title) + ' - invoice and tracking number coming shortly.</div>'
    + '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#EFE2CF"><tr><td align="center" style="padding:24px 10px">'
    + '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:640px;background:#FFF8EC;border-radius:18px;overflow:hidden;border:1px solid #E3CFB0;' + F + 'color:#2b0a0d">'
    + '<tr><td style="background:#4E070C;padding:22px 32px 4px"><a href="' + SITE + '"><img src="' + SITE + '/shop/assets/email-logo.png" width="170" alt="Red Apple Distribution" style="display:block;border:0;height:auto;max-width:100%"></a></td></tr>'
    + '<tr><td style="background:#4E070C;padding:14px 32px 30px;border-bottom:6px solid #790B13"><div style="margin:0"><img src="' + SITE + '/shop/assets/order-banner.gif" width="576" alt="Order confirmed' + (ref ? ' ' + esc(ref) : '') + '" style="display:block;border:0;height:auto;max-width:100%;border-radius:12px"></div></td></tr>'
    + '<tr><td style="padding:30px 32px 6px;' + F + 'font-size:16px;line-height:1.65">' + out.slice(0, cut).join('') + next + out.slice(cut).join('') + trackLine + '</td></tr>'
    + '<tr><td style="background:#790B13;padding:20px 32px;' + F + 'font-size:13px;line-height:1.7;color:#FFF0DC;text-align:center"><b style="font-size:14px">Red Apple Distribution</b><br>'
    + '<a href="mailto:sales@redappledistro.com" style="color:#FFF0DC">sales@redappledistro.com</a> &nbsp;|&nbsp; (347) 937-9103 &nbsp;|&nbsp; WhatsApp +1 (502) 616-3671<br>'
    + '<span style="opacity:.85">Wholesale only. Sold to licensed retailers, 21+.</span></td></tr>'
    + '</table></td></tr></table></body></html>';
}

// ---- Tracking and invoice emails (Admin > Quotes > Emails). Same Red Apple branding as the order confirmation.
const CARRIERS: Record<string, { n: string; u: (n: string) => string }> = {
  fedex: { n: 'FedEx', u: (n) => 'https://www.fedex.com/fedextrack/?trknbr=' + encodeURIComponent(n) },
  ups: { n: 'UPS', u: (n) => 'https://www.ups.com/track?tracknum=' + encodeURIComponent(n) },
  physical: { n: 'Physical delivery', u: () => '' },
};
function trackOf(pl: Record<string, unknown>) {
  const c = String(pl.tracking_carrier || '').toLowerCase(), n = String(pl.tracking_number || '').trim();
  return CARRIERS[c] && n ? { name: CARRIERS[c].n, num: n, url: CARRIERS[c].u(n), phys: c === 'physical' } : null;
}
const pBtn = (href: string, label: string, solid: boolean) => '<a href="' + href + '" style="display:inline-block;margin:0 6px 10px;padding:' + (solid ? '14px 30px' : '12px 28px') + ';border-radius:999px;'
  + (solid ? 'background:#790B13;color:#FFF0DC;' : 'border:2px solid #790B13;color:#790B13;') + 'font-weight:700;font-size:16px;text-decoration:none;' + F + '">' + label + '</a>';
function mailShell(pre: string, hero: string, inner: string) {
  return '<!doctype html><html><body style="margin:0;padding:0;background:#EFE2CF">'
    + '<div style="display:none;max-height:0;overflow:hidden;opacity:0">' + esc(pre) + '</div>'
    + '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#EFE2CF"><tr><td align="center" style="padding:24px 10px">'
    + '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:640px;background:#FFF8EC;border-radius:18px;overflow:hidden;border:1px solid #E3CFB0;' + F + 'color:#2b0a0d">'
    + '<tr><td style="background:#4E070C;padding:22px 32px 4px"><a href="' + SITE + '"><img src="' + SITE + '/shop/assets/email-logo.png" width="170" alt="Red Apple Distribution" style="display:block;border:0;height:auto;max-width:100%"></a></td></tr>'
    + hero
    + '<tr><td style="padding:30px 32px 10px;' + F + 'font-size:16px;line-height:1.65">' + inner + '</td></tr>'
    + '<tr><td style="background:#790B13;padding:20px 32px;' + F + 'font-size:13px;line-height:1.7;color:#FFF0DC;text-align:center"><b style="font-size:14px">Red Apple Distribution</b><br>'
    + '<a href="mailto:sales@redappledistro.com" style="color:#FFF0DC">sales@redappledistro.com</a> &nbsp;|&nbsp; (347) 937-9103 &nbsp;|&nbsp; WhatsApp +1 (502) 616-3671<br>'
    + '<span style="opacity:.85">Wholesale only. Sold to licensed retailers, 21+.</span></td></tr>'
    + '</table></td></tr></table></body></html>';
}
const mailParas = (body: string, skip: RegExp) => body.split(/\n{2,}/).map((b) => b.trim()).filter((b) => b && !b.split('\n').every((l) => skip.test(l)))
  .map((b) => '<p style="margin:0 0 16px">' + b.split('\n').map(esc).join('<br>') + '</p>').join('');
const stepRow = (n: string, done: boolean, t1: string, t2: string) => '<tr><td width="46" valign="top" style="padding:0 0 16px"><div style="width:32px;height:32px;line-height:32px;border-radius:50%;background:' + (done ? '#2E7D4F' : '#790B13') + ';color:#fff;text-align:center;font-weight:700;font-size:15px;' + F + '">' + (done ? '&#10003;' : n) + '</div></td>'
  + '<td valign="top" style="padding:0 0 16px;' + F + 'font-size:15px;line-height:1.5;color:#2b0a0d"><b>' + t1 + '</b><br><span style="color:#6b4a45">' + t2 + '</span></td></tr>';

function trackingHtml(body: string, title: string, pl: Record<string, unknown>, guest = false) {
  const t = trackOf(pl)!, ref = String(pl.ref || (title.match(/RA-[A-Z0-9-]+/i) || [''])[0]).toUpperCase();
  const hero = '<tr><td style="background:#4E070C;padding:14px 32px 30px;border-bottom:6px solid #790B13"><img src="' + SITE + '/shop/assets/tracking-banner.gif" width="576" alt="Your order is on its way" style="display:block;border:0;height:auto;max-width:100%;border-radius:12px"></td></tr>';
  const card = '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:6px 0 20px;background:#fff;border:1px solid #E3CFB0;border-radius:16px"><tr><td align="center" style="padding:24px 22px 16px">'
    + kicker((t.phys ? 'Delivery' : 'Your tracking number') + (ref ? ' &nbsp;|&nbsp; <span style="white-space:nowrap">' + esc(ref) + '</span>' : ''))
    + '<div style="margin:10px 0 4px;font-family:\'Courier New\',Courier,monospace;font-size:28px;line-height:1.25;font-weight:700;letter-spacing:1px;color:#790B13;word-break:break-all">' + esc(t.phys && t.num === 'Physical delivery' ? 'Delivered in person' : t.num) + '</div>'
    + '<div style="margin:0 0 18px;' + F + 'font-size:14px;color:#6b4a45">' + (t.phys ? 'Our team will bring your order to you directly' : 'Shipped with ' + esc(t.name)) + '</div>'
    + (t.phys ? '' : pBtn(t.url, 'Track my order', true)) + '</td></tr></table>';
  const steps = '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 20px;background:#F6EAD6;border:1px solid #E3CFB0;border-radius:16px"><tr><td style="padding:22px 24px 6px">'
    + kicker('Where your order is') + '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:12px">'
    + stepRow('1', true, 'Order confirmed', 'We have your order and it has been packed.')
    + stepRow('2', true, 'Shipped', 'Your order has left our warehouse.')
    + stepRow('3', false, (t.phys ? 'On its way' : 'In transit'), t.phys ? 'Our team will deliver it to you in person.' : 'Use your tracking number for live updates from ' + esc(t.name) + '.')
    + stepRow('4', false, 'Delivered', 'Message us any time if something does not look right.')
    + '</table></td></tr></table>';
  const more = guest ? '' : '<p style="margin:0 0 18px;font-size:15px;line-height:1.6;text-align:center;color:#2b0a0d">You can also see your delivery status any time in your account on our website.</p>'
    + '<div style="text-align:center;margin:0 0 8px">' + pBtn(SITE + '/shop/account/', 'Open my account', false) + pBtn('https://wa.me/15026163671', 'Message us', false) + '</div>';
  return mailShell(title + (t.phys ? ' - your order is on its way.' : ' - your tracking number is ready.'), hero, mailParas(body, /^(Tracking number|Carrier|Track here):/i) + card + steps + more);
}

// "Quote received" email for guest quote requests (kind 'received'): same layout as the automatic email sent by send-lead.
function contactHow(pl: Record<string, unknown>) {
  const pref = String(pl.preferred_contact || '').toLowerCase(), num = String(pl.whatsapp || '').replace(/[\r\n]+/g, ' ').trim().slice(0, 30), mail = String(pl.email || '').trim();
  if (pref.includes('whatsapp')) return 'on WhatsApp' + (num ? ' at ' + num : '');
  if (pref.includes('phone') || pref.includes('call')) return 'by phone call' + (num ? ' at ' + num : '');
  if (pref.includes('email')) return 'by email at ' + mail;
  return 'using the contact details you gave us';
}
function receivedHtml(body: string, title: string, items: Item[], thumbs: Set<number>, pl: Record<string, unknown>) {
  const ref = String(pl.ref || (title.match(/RA-[A-Z0-9-]+/i) || [''])[0]).toUpperCase();
  const hero = '<tr><td style="background:#4E070C;padding:14px 32px 30px;border-bottom:6px solid #790B13"><img src="' + SITE + '/shop/assets/guest-banner.gif" width="576" alt="Quote received' + (ref ? ' ' + esc(ref) : '') + '" style="display:block;border:0;height:auto;max-width:100%;border-radius:12px"></td></tr>';
  const shown = items.slice(0, 8), more = items.length - shown.length;
  const row = (it: Item) => {
    const o = it as Record<string, unknown>, name = String(o.display_name || o.product || 'Item').slice(0, 120), flavor = String(o.flavor || '').slice(0, 80);
    const qn = String(o.quantity ?? '').slice(0, 12), qty = qn ? qn + ' ' + String(o.unit || 'Box').slice(0, 20) : '';
    const id = Number(o.id) > 0 ? Number(o.id) : 0;
    const img = id && thumbs.has(id)
      ? '<img src="' + SITE + '/shop/assets/em/' + id + '.jpg" width="64" height="64" alt="" style="display:block;border:1px solid #E3CFB0;border-radius:12px;background:#fff">'
      : '<div style="width:64px;height:64px;line-height:64px;border-radius:12px;background:#F6EAD6;border:1px solid #E3CFB0;text-align:center;' + SERIF + 'font-size:26px;font-weight:700;color:#790B13">' + esc(name.charAt(0).toUpperCase() || 'R') + '</div>';
    return '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-top:1px solid #F0E3CE"><tr><td width="80" valign="top" style="padding:12px 0">' + img + '</td>'
      + '<td valign="top" style="padding:12px 4px;' + F + 'color:#2b0a0d"><div style="font-size:15px;line-height:1.35;font-weight:700">' + esc(name) + '</div>'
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
    + stepRow('1', true, 'Request received', 'Your quote request is in and our team has it.')
    + stepRow('2', false, 'We prepare your pricing', 'We check availability for your state and build your quote.')
    + stepRow('3', false, 'We reach out to you', 'Someone from our team will contact you ' + esc(contactHow(pl)) + ', just as you asked.')
    + '</table></td></tr></table>';
  const perks = ['See all your quotes and order status in one place', 'Keep a saved cart so reordering takes a minute', 'Track your shipments any time', 'Your details are filled in the next time you ask for a quote'];
  const acct = '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 8px;background:#790B13;border-radius:16px"><tr><td style="padding:26px 26px 14px;text-align:center">'
    + '<p style="margin:0 0 4px;' + F + 'font-size:12px;letter-spacing:.16em;text-transform:uppercase;color:#F0B9A4;font-weight:700">While you wait</p>'
    + '<h2 style="margin:0 0 12px;' + SERIF + 'font-size:26px;line-height:1.2;color:#FFF0DC">Create your free account</h2>'
    + '<p style="margin:0 auto 14px;max-width:460px;' + F + 'font-size:15px;line-height:1.6;color:#FFF0DC">It takes about a minute, and it makes ordering from us faster.</p>'
    + '<table role="presentation" align="center" cellpadding="0" cellspacing="0" style="margin:0 auto 18px;text-align:left">' + perks.map((x) => '<tr><td valign="top" style="padding:0 10px 7px 0;' + F + 'font-size:15px;color:#FFF0DC">&#10003;</td><td style="padding:0 0 7px;' + F + 'font-size:15px;line-height:1.45;color:#FFF0DC">' + esc(x) + '</td></tr>').join('') + '</table>'
    + '<a href="' + SITE + '/shop/account/signup" style="display:inline-block;padding:15px 32px;border-radius:999px;background:#FFF0DC;color:#790B13;font-weight:700;font-size:16px;text-decoration:none;' + F + '">Create my account</a></td></tr></table>';
  const more2 = '<div style="text-align:center;margin:20px 0 8px">' + pBtn('https://wa.me/15026163671', 'Message us', false) + pBtn(SITE + '/shop/', 'Keep browsing', false) + '</div>';
  return mailShell(title + ' - we have your quote request.', hero, mailParas(body, /^(Your request|Quote received):/i) + card + steps + acct + more2);
}

function invoiceHtml(body: string, title: string, pl: Record<string, unknown>, guest = false) {
  const inv = (pl.invoice || {}) as Record<string, unknown>, ref = String(pl.ref || (title.match(/RA-[A-Z0-9-]+/i) || [''])[0]).toUpperCase();
  const when = inv.uploaded_at ? new Date(String(inv.uploaded_at)).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'America/New_York' }) : '';
  const amt = Number(pl.order_total) > 0 ? money(pl.order_total) : '';
  const row = (k: string, v: string, last = false) => '<tr><td valign="middle" style="padding:14px 0;' + (last ? '' : 'border-bottom:1px solid #EFE3CE;') + F + 'font-size:12px;line-height:20px;letter-spacing:.12em;text-transform:uppercase;color:#8a6a55">' + k + '</td>'
    + '<td align="right" valign="middle" style="padding:14px 0;' + (last ? '' : 'border-bottom:1px solid #EFE3CE;') + F + 'font-size:15px;line-height:20px;font-weight:700;color:#2b0a0d">' + v + '</td></tr>';
  const num = String(inv.number || '').trim();
  const hero = '<tr><td style="background:#4E070C;padding:18px 32px 34px;border-bottom:6px solid #790B13">'
    + '<p style="margin:0 0 10px;' + F + 'font-size:12px;letter-spacing:.28em;text-transform:uppercase;color:#D9B26A">Invoice' + (ref ? ' &nbsp;&middot;&nbsp; ' + esc(ref) : '') + '</p>'
    + '<h1 style="margin:0;' + SERIF + 'font-size:36px;line-height:1.15;font-weight:400;color:#FFF0DC">Your invoice is ready</h1>'
    + '<div style="width:56px;height:2px;background:#D9B26A;margin-top:18px;font-size:0;line-height:0">&nbsp;</div></td></tr>';
  const card = '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:6px 0 24px;background:#fff;border:1px solid #E3CFB0;border-top:3px solid #D9B26A;border-radius:6px 6px 14px 14px"><tr><td style="padding:10px 26px 6px">'
    + '<table role="presentation" width="100%" cellpadding="0" cellspacing="0">'
    + [num ? ['Invoice number', esc(num)] : null, ['Order', esc(ref || 'Your order')], when ? ['Invoice date', esc(when)] : null, amt ? ['Amount due', amt] : null]
      .filter(Boolean).map((x, i, arr) => row(String(x![0]), String(x![1]), i === arr.length - 1)).join('')
    + '</table></td></tr></table>';
  const cta = guest
    ? '<p style="margin:0 0 20px;font-size:15px;line-height:1.6;text-align:center;color:#2b0a0d"><b>Your invoice is attached to this email as a PDF.</b></p>'
      + '<div style="text-align:center;margin:0 0 6px">' + pBtn(SITE + '/shop/account/signup', 'Create your free account', false) + '</div>'
    : '<div style="text-align:center;margin:0 0 6px">' + pBtn(SITE + '/shop/account/', 'Download invoice', true) + '</div>'
      + '<p style="margin:0 0 20px;font-size:13px;line-height:1.6;text-align:center;color:#6b4a45">Sign in to your account and open Quote history to download the PDF.</p>';
  return mailShell(title + ' - your invoice is ready to download.', hero, mailParas(body, /^(Invoice|Amount|Order):/i) + card + cta);
}

function returnNotice(pl: Record<string, unknown>) {
  const t = trackOf(pl);
  if (!t) return '';
  return 'Your order shipped with ' + t.name + ' (tracking ' + t.num + ') before it was cancelled. You must return the product to us. Please do not accept the package: refuse it at the time of delivery, or if it has already been delivered, do not open or use it and send it back with the same carrier (' + t.name + '). Reply to this email or message us on WhatsApp at +1 (502) 616-3671 so we can confirm the return with you.';
}
function cancellationHtml(body: string, title: string, pl: Record<string, unknown>) {
  const ref = String(pl.ref || (title.match(/RA-[A-Z0-9-]+/i) || [''])[0]).toUpperCase();
  const trk = trackOf(pl);
  const when = pl.cancelled_at ? new Date(String(pl.cancelled_at)).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'America/New_York' }) : '';
  const row = (k: string, v: string, last = false) => '<tr><td valign="middle" style="padding:14px 0;' + (last ? '' : 'border-bottom:1px solid #EFE3CE;') + F + 'font-size:12px;line-height:20px;letter-spacing:.12em;text-transform:uppercase;color:#8a6a55">' + k + '</td>'
    + '<td align="right" valign="middle" style="padding:14px 0;' + (last ? '' : 'border-bottom:1px solid #EFE3CE;') + F + 'font-size:15px;line-height:20px;font-weight:700;color:#2b0a0d">' + v + '</td></tr>';
  const hero = '<tr><td style="background:#4E070C;padding:14px 32px 6px"><img src="' + SITE + '/shop/assets/cancel-banner.gif" width="576" alt="Sorry to see this one go. Not this time, but next time we have you covered." style="display:block;border:0;height:auto;max-width:100%;border-radius:12px"></td></tr>'
    + '<tr><td align="center" style="background:#4E070C;padding:6px 32px 26px;border-bottom:6px solid #790B13">'
    + '<p style="margin:0;' + F + 'font-size:12px;letter-spacing:.28em;text-transform:uppercase;color:#D9B26A">Order update' + (ref ? ' &nbsp;&middot;&nbsp; ' + esc(ref) : '') + '</p></td></tr>';
  const card = '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:6px 0 24px;background:#fff;border:1px solid #E3CFB0;border-top:3px solid #D9B26A;border-radius:6px 6px 14px 14px"><tr><td style="padding:10px 26px 6px">'
    + '<table role="presentation" width="100%" cellpadding="0" cellspacing="0">'
    + row('Order', esc(ref || 'Your order'))
    + (when ? row('Cancelled on', esc(when)) : '')
    + (trk ? row('Tracking', '<span style="color:#9a8a80;font-weight:400">' + esc(trk.name + ' ' + trk.num) + ' (cancelled order)</span>') : '')
    + row('Status', '<span style="color:#9A3B3B;font-weight:700">Cancelled</span>', true)
    + '</table></td></tr></table>';
  const ret = trk ? '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 22px;background:#FFF4E0;border:2px solid #B3261E;border-radius:16px"><tr><td style="padding:22px 24px 8px">'
    + '<p style="margin:0 0 8px;' + F + 'font-size:12px;letter-spacing:.2em;text-transform:uppercase;color:#B3261E;font-weight:700">Important &nbsp;&middot;&nbsp; action needed</p>'
    + '<p style="margin:0 0 10px;' + SERIF + 'font-size:24px;line-height:1.25;color:#2b0a0d;font-weight:700">Already shipped? It must come back to us.</p>'
    + '<p style="margin:0 0 14px;' + F + 'font-size:15px;line-height:1.55;color:#2b0a0d">Our records show this order went out with <b>' + esc(trk.name) + '</b> (tracking <b>' + esc(trk.num) + '</b>) before it was cancelled. <b>You must return the product to us.</b> Please do not accept the package. Refuse it at the time of delivery, or if it has already been delivered, send it back with the same carrier (' + esc(trk.name) + ').</p>'
    + '<table role="presentation" width="100%" cellpadding="0" cellspacing="0">'
    + stepRow('1', false, 'Refuse it at delivery', 'When the ' + esc(trk.name) + ' driver arrives, deny the package so it is sent straight back to us.')
    + stepRow('2', false, 'Already delivered? Return it', 'Do not open or use the products. Hand the package back to ' + esc(trk.name) + ', the same carrier, to ship it back to us.')
    + stepRow('3', false, 'Tell us right away', 'Reply to this email or message us on WhatsApp so we can confirm the return with you.')
    + '</table></td></tr></table>' : '';
  const perk = (t1: string, t2: string) => '<tr><td width="34" valign="top" style="padding:0 0 14px"><div style="width:24px;height:24px;line-height:24px;border-radius:50%;background:#790B13;color:#FFF0DC;text-align:center;font-weight:700;font-size:13px;' + F + '">&#10003;</div></td>'
    + '<td valign="top" style="padding:0 0 14px;' + F + 'font-size:15px;line-height:1.5;color:#2b0a0d"><b>' + t1 + '</b><br><span style="color:#6b4a45">' + t2 + '</span></td></tr>';
  const next = '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 22px;background:#F6EAD6;border:1px solid #E3CFB0;border-radius:16px"><tr><td style="padding:22px 24px 6px">'
    + '<p style="margin:0 0 14px;' + F + 'font-size:12px;letter-spacing:.2em;text-transform:uppercase;color:#8a6a55">Ready when you are</p>'
    + '<table role="presentation" width="100%" cellpadding="0" cellspacing="0">'
    + perk('Wholesale pricing built for strong margins', 'Competitive, exclusive prices so every shelf pays off.')
    + perk('A catalog made for your store', 'Smoke shops, vape shops and convenience stores across the US.')
    + perk('Tracked shipping to your door', 'You will always know where your order is.')
    + '</table></td></tr></table>';
  const cta = '<p style="margin:0 0 18px;font-size:16px;line-height:1.6;text-align:center;color:#2b0a0d"><b>Tell us what would have made it work</b> and we will build you a fresh quote.</p>'
    + '<div style="text-align:center;margin:0 0 8px">' + pBtn(SITE + '/shop/', 'Start a new order', true) + pBtn('https://wa.me/15026163671', 'Message us', false) + '</div>';
  return mailShell(trk ? title + ' - your order shipped, please do not accept the package.' : title + ' - not this time, but next time we have you covered.', hero, mailParas(body, /^(Order|Cancelled):/i) + card + ret + next + cta);
}

function stockHtml(body: string, title: string, pl: Record<string, unknown>) {
  const ref = String(pl.ref || (title.match(/RA-[A-Z0-9-]+/i) || [''])[0]).toUpperCase();
  const names = Array.isArray(pl.stock_items) ? (pl.stock_items as unknown[]).map((n) => String(n)).filter(Boolean) : [];
  const hero = '<tr><td align="center" style="background:#4E070C;padding:34px 32px 30px;border-bottom:6px solid #790B13">'
    + '<p style="margin:0 0 10px;' + F + 'font-size:12px;letter-spacing:.28em;text-transform:uppercase;color:#D9B26A">Stock update' + (ref ? ' &nbsp;&middot;&nbsp; ' + esc(ref) : '') + '</p>'
    + '<p style="margin:0;' + SERIF + 'font-size:28px;line-height:1.25;color:#FFF0DC;font-weight:700">Some items are not in stock right now</p></td></tr>';
  const cta = '<p style="margin:6px 0 18px;font-size:16px;line-height:1.6;text-align:center;color:#2b0a0d"><b>Want a swap or a different product?</b> Reply to this email or message us and we will sort it out quickly.</p>'
    + '<div style="text-align:center;margin:0 0 8px">' + pBtn('https://wa.me/15026163671', 'Message us on WhatsApp', true) + pBtn(SITE + '/shop/', 'Browse the catalog', false) + '</div>';
  return mailShell(title + ' - some items are not in stock right now.', hero, mailParas(body, /^(Quote):/i) + cta);
}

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
  // owners (Gaurav, Sapna, sales@) may email anyone; other staff only about quotes they added themselves
  const own = await fetch(base + '/rest/v1/rpc/is_owner', { method: 'POST', headers: { apikey, Authorization: 'Bearer ' + jwt, 'Content-Type': 'application/json' }, body: '{}' });
  const isOwner = own.ok && (await own.json()) === true;

  // 2. read the request
  let b: Record<string, unknown>;
  try { b = await req.json(); } catch { return json({ error: 'bad request' }, 400, allow); }
  const kind = String(b.kind || ''), id = String(b.id || '');
  // guest quote requests (no account) can also get tracking, invoice and cancellation emails: they live in guest_quotes
  const gq = kind === 'guest' || kind === 'received' || (b.guest === true && ['tracking', 'invoice', 'cancellation', 'stock'].includes(kind));
  const subject = String(b.subject || '').replace(/[\r\n]+/g, ' ').trim().slice(0, 150);
  const body = String(b.body || '').replace(/\r\n/g, '\n').trim().slice(0, 6000);
  if (!/^[0-9a-f-]{36}$/i.test(id) || !['quote', 'guest', 'received', 'account', 'tracking', 'invoice', 'cancellation', 'stock'].includes(kind) || !subject || !body) return json({ error: 'bad request' }, 400, allow);

  // 3. find the customer's email in the database
  const table = kind === 'account' ? 'profiles' : gq ? 'guest_quotes' : 'quotes';
  // non-owners never email accounts; for guest quotes the database (RLS) only returns quotes assigned to them, so an assigned agent can send every email on it
  if (!isOwner && kind === 'account') return json({ error: 'permission denied' }, 403, allow);
  // owners read with full access; agents read with their own login, so the database only returns quotes they added
  const rows = await (isOwner
    ? db(table + '?id=eq.' + id + '&select=*')
    : fetch(base + '/rest/v1/' + table + '?id=eq.' + id + '&select=*', { headers: { apikey, Authorization: 'Bearer ' + jwt } })
  ).then((r) => r.json()).catch(() => null);
  const rec = Array.isArray(rows) ? rows[0] : null;
  if (!rec) return json({ error: (kind === 'account' ? 'account' : 'quote') + ' not found' }, 404, allow);
  if (kind === 'account' && rec.status !== 'approved') return json({ error: 'account is not approved' }, 409, allow);
  let to = '';
  if (kind === 'account') {
    to = String(rec.email || '').trim();
  } else {
    const pl = (rec.payload || {}) as Record<string, unknown>;
    if (pl.cancelled_at && kind !== 'cancellation') return json({ error: 'quote is cancelled' }, 409, allow);
    if (kind === 'cancellation' && !pl.cancelled_at) return json({ error: 'quote is not cancelled' }, 409, allow);
    if (kind === 'tracking' && !trackOf(pl)) return json({ error: 'no tracking number saved' }, 409, allow);
    if (kind === 'invoice' && !(pl.invoice && typeof pl.invoice === 'object')) return json({ error: 'no invoice uploaded' }, 409, allow);
    if (!gq && rec.user_id) {
      const p = await db('profiles?id=eq.' + encodeURIComponent(String(rec.user_id)) + '&select=email').then((r) => r.json()).catch(() => null);
      if (Array.isArray(p) && p[0] && p[0].email) to = String(p[0].email).trim();
    }
    if (!EMAIL_RE.test(to)) to = String(pl.email || '').trim();
  }
  if (!EMAIL_RE.test(to)) return json({ error: 'no email on file' }, 422, allow);

  // 4. send
  const key = Deno.env.get('RESEND_API_KEY') || Deno.env.get('ESEND_API_KEY');
  if (!key) return json({ error: 'not configured' }, 500, allow);
  let items: Item[] = [];
  const thumbs = new Set<number>();
  if (kind === 'quote' || kind === 'guest' || kind === 'received') {
    const pl2 = (rec.payload || {}) as Record<string, unknown>;
    items = Array.isArray(pl2.items) ? (pl2.items as Item[]).filter((i) => i && typeof i === 'object') : [];
    const idx = await fetch(SITE + '/shop/assets/em/index.json').then((r) => r.json()).catch(() => []);
    if (Array.isArray(idx)) idx.forEach((n: unknown) => thumbs.add(Number(n)));
  }
  const plx = (rec.payload || {}) as Record<string, unknown>;
  const html = kind === 'account' ? brandedHtml(body, subject) : kind === 'stock' ? stockHtml(body, subject, plx) : kind === 'tracking' ? trackingHtml(body, subject, plx, gq) : kind === 'invoice' ? invoiceHtml(body, subject, plx, gq) : kind === 'cancellation' ? cancellationHtml(body, subject, plx) : kind === 'received' ? receivedHtml(body, subject, items, thumbs, plx) : orderHtml(body, subject, items, thumbs);
  // guests have no account to download from, so their invoice PDF travels with the email
  let attachments: { filename: string; content: string }[] | undefined;
  if (kind === 'invoice' && gq) {
    const inv0 = (plx.invoice || {}) as Record<string, unknown>, ip = String(inv0.path || '');
    if (!/^guest\/[\w.\-]+\.pdf$/i.test(ip)) return json({ error: 'invoice file missing' }, 409, allow);
    const sk = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const f = await fetch(base + '/storage/v1/object/invoices/' + ip.split('/').map(encodeURIComponent).join('/'), { headers: { apikey: sk, Authorization: 'Bearer ' + sk } });
    if (!f.ok) return json({ error: 'invoice file missing' }, 409, allow);
    const buf = new Uint8Array(await f.arrayBuffer());
    if (!buf.length || buf.length > 10 * 1024 * 1024) return json({ error: 'invoice file missing' }, 409, allow);
    let bin = '';
    for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode(...buf.subarray(i, i + 0x8000));
    const nm = String(inv0.name || 'Invoice.pdf').replace(/[^\w.\- ()]+/g, '_').slice(0, 80) || 'Invoice.pdf';
    attachments = [{ filename: /\.pdf$/i.test(nm) ? nm : nm + '.pdf', content: btoa(bin) }];
  }
  const r = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from: FROM, to: [to], bcc: BCC, reply_to: REPLY_TO, subject, html, attachments, text: kind === 'account' ? brandedText(body) : kind === 'received' ? body + '\n\nCreate your free account: ' + SITE + '/shop/account/signup' : kind === 'cancellation' && returnNotice(plx) ? body + '\n\nIMPORTANT: ' + returnNotice(plx) : body }),
  });
  if (!r.ok) return json({ error: 'send failed' }, 502, allow);

  // 5. remember that it was sent
  const at = new Date().toISOString();
  // tracking and invoice emails are remembered by the admin page on the quote itself (payload.tracking_emailed_at / invoice_emailed_at)
  if (kind === 'tracking' || kind === 'invoice' || kind === 'cancellation' || kind === 'stock') return json({ success: true, sent_at: at, to }, 200, allow);
  // the guest 'quote received' email is remembered inside the guest quote itself (payload.received_emailed_at)
  if (kind === 'received') {
    await db(table + '?id=eq.' + id, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ payload: { ...plx, received_emailed_at: at, received_emailed_by: String(user.email || '') } }) }).catch(() => null);
    return json({ success: true, sent_at: at, to }, 200, allow);
  }
  const mark = kind === 'account' ? { welcomed_at: at, welcomed_by: String(user.email || '') } : { confirmed_at: at, confirmed_by: String(user.email || '') };
  await db(table + '?id=eq.' + id, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify(mark) }).catch(() => null);
  return json({ success: true, confirmed_at: at, to }, 200, allow);
});
