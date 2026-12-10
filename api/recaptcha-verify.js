// /api/recaptcha-verify.js
// Checks a reCAPTCHA v3 token with Google and tells the browser whether the
// visitor looks human. Called by /assets/craft-captcha.js before any lead
// form is sent.
//
// Env vars (Vercel):
//   RECAPTCHA_SECRET     required to turn checking on. Without it this
//                        endpoint always answers ok so forms keep working.
//   RECAPTCHA_MIN_SCORE  optional, default 0.5 (0.0 = bot, 1.0 = human).
//
// Fails open: if Google cannot be reached, the lead is allowed through.

const ALLOWED_HOSTS = ['flycraftchs.com', 'www.flycraftchs.com'];

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') { res.status(405).json({ error: 'POST only' }); return; }

  const secret = process.env.RECAPTCHA_SECRET;
  if (!secret) { res.status(200).json({ ok: true, checked: false }); return; }

  const body = req.body || {};
  const token = String(body.token || '');
  if (!token || token.length > 4096) { res.status(200).json({ ok: false, reason: 'no-token' }); return; }

  let data;
  try {
    const r = await fetch('https://www.google.com/recaptcha/api/siteverify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ secret, response: token }).toString()
    });
    data = await r.json();
  } catch (e) {
    res.status(200).json({ ok: true, checked: false });
    return;
  }

  // A wrong or missing secret is our setup mistake, not a bot. Let leads through.
  const errors = data['error-codes'] || [];
  if (errors.some(c => c === 'invalid-input-secret' || c === 'missing-input-secret' || c === 'bad-request')) {
    console.log('[recaptcha] setup problem, not checking:', errors.join(','));
    res.status(200).json({ ok: true, checked: false });
    return;
  }

  const minScore = Number(process.env.RECAPTCHA_MIN_SCORE || 0.5);
  const score = typeof data.score === 'number' ? data.score : 0;
  const host = String(data.hostname || '').toLowerCase();
  const hostOk = ALLOWED_HOSTS.includes(host) || host.endsWith('.vercel.app');
  const actionOk = !body.action || !data.action || data.action === body.action;
  const ok = data.success === true && hostOk && actionOk && score >= minScore;

  if (!ok) {
    console.log('[recaptcha] blocked', JSON.stringify({
      success: data.success, score, host, action: data.action, errors: data['error-codes']
    }));
  }
  res.status(200).json({ ok, checked: true });
};
