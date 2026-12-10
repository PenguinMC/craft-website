/* craft-captcha.js - Google reCAPTCHA v3 (invisible, score based) for every
   lead form on the site: .craft-form, the cost calculator gate, and the
   chatbot intro form.

   SETUP (two keys from https://www.google.com/recaptcha/admin/create, type
   "Score based (v3)", domain flycraftchs.com):
     1. Paste the SITE key into SITE_KEY below. It is public by design.
     2. Add the SECRET key in Vercel as the env var RECAPTCHA_SECRET.
   Until SITE_KEY is filled in, this file does nothing and forms behave
   exactly as before.

   Forms call window.craftCaptcha('action_name') and get a Promise that
   resolves true (looks human, or check unavailable) or false (looks like a
   bot). It never rejects and never blocks a real lead on an outage. */
(function () {
  var SITE_KEY = '6LcKi0QuAAAAANG49vrtDpjKcctCOOdK_7ujEj2F'; // reCAPTCHA v3 site key (public)
  var VERIFY_URL = '/api/recaptcha-verify';
  var TIMEOUT_MS = 6000;

  var loading = null;

  function loadApi() {
    if (loading) return loading;
    loading = new Promise(function (resolve, reject) {
      var s = document.createElement('script');
      s.src = 'https://www.google.com/recaptcha/api.js?render=' + encodeURIComponent(SITE_KEY);
      s.async = true;
      s.onload = function () {
        if (!window.grecaptcha || !window.grecaptcha.ready) { reject(new Error('no grecaptcha')); return; }
        window.grecaptcha.ready(resolve);
      };
      s.onerror = function () { loading = null; reject(new Error('recaptcha script blocked')); };
      document.head.appendChild(s);
    });
    return loading;
  }

  function check(action) {
    return loadApi()
      .then(function () { return window.grecaptcha.execute(SITE_KEY, { action: action || 'form' }); })
      .then(function (token) {
        return fetch(VERIFY_URL, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ token: token, action: action || 'form' })
        });
      })
      .then(function (r) { return r.ok ? r.json() : { ok: true }; })
      .then(function (j) { return !(j && j.ok === false); });
  }

  window.craftCaptcha = function (action) {
    if (!SITE_KEY) return Promise.resolve(true);
    var timeout = new Promise(function (resolve) { setTimeout(function () { resolve(true); }, TIMEOUT_MS); });
    // Any failure (ad blocker, network, Google outage) lets the lead through.
    return Promise.race([check(action).catch(function () { return true; }), timeout]);
  };

  if (!SITE_KEY) return;

  // Google allows hiding the floating badge (it would sit on top of the chat
  // button) as long as this notice is shown where people submit forms.
  var NOTICE = 'This site is protected by reCAPTCHA and the Google ' +
    '<a href="https://policies.google.com/privacy" target="_blank" rel="noopener">Privacy Policy</a> and ' +
    '<a href="https://policies.google.com/terms" target="_blank" rel="noopener">Terms of Service</a> apply.';

  function addNotices() {
    var css = document.createElement('style');
    css.textContent = '.grecaptcha-badge{visibility:hidden!important}' +
      '.craft-captcha-note{margin:12px 0 0;font-size:11px;line-height:1.5;color:rgba(255,255,255,0.45);text-align:center}' +
      '.craft-captcha-note a{color:inherit;text-decoration:underline}';
    document.head.appendChild(css);
    var forms = document.querySelectorAll('.craft-form, #cc-form');
    for (var i = 0; i < forms.length; i++) {
      if (forms[i].querySelector('.craft-captcha-note')) continue;
      var p = document.createElement('p');
      p.className = 'craft-captcha-note';
      p.innerHTML = NOTICE;
      forms[i].appendChild(p);
    }
    // Chatbot intro form: put the notice under its fine print.
    var fine = document.querySelector('.cb-gate-fine');
    if (fine && !fine.parentNode.querySelector('.craft-captcha-note')) {
      var c = document.createElement('p');
      c.className = 'craft-captcha-note';
      c.innerHTML = NOTICE;
      fine.parentNode.insertBefore(c, fine.nextSibling);
    }
  }

  // Load Google's script only once someone starts on a form, so pages that
  // are just being read stay fast.
  function warm() { loadApi().catch(function () {}); }
  function init() {
    addNotices();
    document.addEventListener('focusin', function onFocus(e) {
      var t = e.target;
      if (t && t.closest && t.closest('form, #cb-panel, .cb-panel')) {
        document.removeEventListener('focusin', onFocus);
        warm();
      }
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
