// Event counts for GoatCounter (cookie-free, nothing shown to visitors).
// zwTrack(name) logs one event; zwClick(href) logs a click on a link by where it goes.
// Clicks on ordinary <a> links are picked up automatically.
(function () {
  var queue = [], tries = 0, timer = null;
  function flush() {
    var gc = window.goatcounter;
    if (gc && gc.count) {
      while (queue.length) { var n = queue.shift(); gc.count({ path: n, title: n, event: true }); }
      timer = null;
    } else if (++tries < 60) timer = setTimeout(flush, 250);
    else { queue = []; timer = null; } // blocked counter script: give up quietly
  }
  function track(name) {
    if (!name) return;
    queue.push(name);
    if (!timer) { tries = 0; flush(); }
  }

  var PAPERS = { '7798618': 'Maine paper (SSRN)', '7798140': 'Schools paper (SSRN)' };
  function nameFor(href) {
    if (!href) return null;
    if (/^mailto:/i.test(href)) return 'email';
    if (/resume\.pdf/i.test(href)) return 'CV';
    if (/\/play\/wii\/?$|^\.\.\/wii\/?$/.test(href)) return 'Wii version';
    if (/\/play\/win98\/?$|^\.\.\/win98\/?$/.test(href)) return 'Windows 98 version';
    var u;
    try { u = new URL(href, location.href); } catch (e) { return null; }
    if (u.origin === location.origin) return null; // other pages here are counted as views
    var host = u.hostname.replace(/^www\./, ''), path = u.pathname.replace(/\/+$/, '');
    if (host === 'linkedin.com') return 'LinkedIn';
    if (host === 'orcid.org') return 'ORCID';
    if (host === 'scholar.google.com') return 'Google Scholar';
    if (host === 'github.com') return /^\/zwinship$/i.test(path) ? 'GitHub' : 'GitHub: ' + path.split('/').slice(2, 3).join('');
    if (host === 'nber.org' && /w35414/.test(path)) return 'NBER paper';
    if (/ssrn\.com$/.test(host)) return PAPERS[u.searchParams.get('abstract_id')] || 'SSRN';
    return 'link: ' + (host + path).slice(0, 80);
  }
  function click(href) { var n = nameFor(href); if (n) track('click: ' + n); }

  function onClick(e) {
    if (e.type === 'auxclick' && e.button !== 1) return; // middle-click opens a tab too
    var a = e.target.closest && e.target.closest('a[href]');
    if (a && !e.defaultPrevented) click(a.getAttribute('href'));
  }
  document.addEventListener('click', onClick, true);
  document.addEventListener('auxclick', onClick, true);

  // Browsers driven by software (some AI agents, test tools) set this flag. Once per tab.
  try {
    if (navigator.webdriver && !sessionStorage.getItem('zw-auto')) {
      sessionStorage.setItem('zw-auto', '1');
      track('automated browser');
    }
  } catch (e) { /* storage blocked */ }

  // Signs of a person: a real input (mouse, touch, key, wheel) and 30 seconds with the tab visible.
  // Each fires once per tab, so moving between the main site and the fun versions doesn't double count.
  function once(key, name) {
    try { if (sessionStorage.getItem(key)) return false; sessionStorage.setItem(key, '1'); } catch (e) { /* storage blocked */ }
    track(name);
    return true;
  }
  once('zw-visit', 'visit'); // one per tab: the baseline the other signals are compared with
  var INPUTS = ['pointerdown', 'pointermove', 'wheel', 'touchstart', 'keydown'];
  function onInput() {
    once('zw-int', 'interacted');
    INPUTS.forEach(function (t) { removeEventListener(t, onInput, true); });
  }
  INPUTS.forEach(function (t) { addEventListener(t, onInput, { capture: true, passive: true }); });

  var shown = 0, tick = setInterval(function () {
    if (document.visibilityState !== 'visible') return;
    ++shown;
    if (shown === 30) once('zw-30s', 'stayed 30s');
    if (shown === 120) once('zw-2m', 'stayed 2m');
    if (shown === 300) { once('zw-5m', 'stayed 5m'); clearInterval(tick); }
  }, 1000);

  window.zwTrack = track;
  window.zwClick = click;
})();
