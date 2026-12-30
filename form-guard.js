/* Spam guard for inquiry forms: hidden honeypot plus the date pattern used by current bots. */
(function () {
  function isInquiry(f) { return f && f.action && f.action.indexOf('script.google.com/macros') > -1; }
  function addTrap(f) {
    if (f.querySelector('[name="website_url"]')) return;
    var i = document.createElement('input');
    i.type = 'text'; i.name = 'website_url'; i.tabIndex = -1; i.autocomplete = 'off';
    i.setAttribute('aria-hidden', 'true');
    i.style.cssText = 'position:absolute;left:-9999px;width:1px;height:1px;opacity:0';
    f.appendChild(i);
  }
  function init() { Array.prototype.filter.call(document.forms, isInquiry).forEach(addTrap); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
  document.addEventListener('submit', function (e) {
    var f = e.target;
    if (!isInquiry(f)) return;
    var trap = f.querySelector('[name="website_url"]');
    var dates = f.querySelector('[name="dates"]');
    if ((trap && trap.value) || (dates && /^\s*19\d\d-\d\d-\d\d\s*$/.test(dates.value))) {
      e.preventDefault(); e.stopImmediatePropagation();
    }
  }, true);
})();
