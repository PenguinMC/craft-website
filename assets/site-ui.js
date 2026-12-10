/* site-ui.js - small sitewide interface behaviours.
   Footer: on phones the Train / Aircraft / Company link groups collapse
   into tap-to-open sections (styles live in shared.css). */
(function () {
  function init() {
    var heads = document.querySelectorAll('.footer .footer-col h4');
    for (var i = 0; i < heads.length; i++) {
      (function (h) {
        h.setAttribute('role', 'button');
        h.setAttribute('tabindex', '0');
        h.setAttribute('aria-expanded', 'false');
        function toggle() {
          if (window.innerWidth > 700) return;
          var open = h.parentElement.classList.toggle('open');
          h.setAttribute('aria-expanded', open ? 'true' : 'false');
        }
        h.addEventListener('click', toggle);
        h.addEventListener('keydown', function (e) {
          if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(); }
        });
      })(heads[i]);
    }
    if (heads.length) document.documentElement.classList.add('footer-acc-ready');
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
