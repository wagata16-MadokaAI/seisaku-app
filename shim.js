/* 製作進捗表アプリ（PWA）：Apps Script の google.script.run を、データの出し口（API）への問い合わせに置き換える */
(function () {
  var CFG = window.APP_CFG || {};
  var KEY = 'appToken';
  function token() { try { return localStorage[KEY] || ''; } catch (_) { return ''; } }
  function setToken(t) { try { if (t) localStorage[KEY] = t; else delete localStorage[KEY]; } catch (_) {} }
  // ログインから戻った時（#t=…）
  function fromHash() {
    var m = /[#&]t=([A-Za-z0-9._-]+)/.exec(location.hash || '');
    if (!m) return false;
    setToken(m[1]); history.replaceState(null, '', location.pathname + location.search); return true;
  }
  fromHash();
  window.addEventListener('hashchange', function () { if (fromHash()) { hideLogin(); var w = waiting; waiting = []; w.forEach(function (a) { call.apply(null, a); }); } });

  function post(body) {
    return fetch(CFG.api, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(body) })
      .then(function (r) { if (!r.ok) throw new Error('通信できませんでした（' + r.status + '）'); return r.json(); });
  }
  var waiting = [];
  function call(fn, args, ok, ng) {
    if (!token()) { waiting.push([fn, args, ok, ng]); showLogin(); return; }
    post({ fn: fn, args: args, token: token() }).then(function (d) {
      if (d.error === 'login') { setToken(''); waiting.push([fn, args, ok, ng]); showLogin(); return; }
      if (d.error) throw new Error(d.error);
      ok && ok(d.result);
    }).catch(function (e) {
      if (!navigator.onLine) e = new Error('インターネットにつながっていません。つながったら自動で読み直します');
      ng && ng(e);
    });
  }
  function runner() {
    var ok = null, ng = null;
    var o = new Proxy({}, { get: function (_, k) {
      if (k === 'withSuccessHandler') return function (f) { ok = f; return o; };
      if (k === 'withFailureHandler') return function (f) { ng = f; return o; };
      if (k === 'withUserObject') return function () { return o; };
      if (k === 'canAsa') return function () { ok && ok(/^v1\.\d+\.[0-9a-f]+m\./.test(token())); }; // 朝礼の紙のボタン：ログインした時に付いた印で見分ける
      return function () { call(String(k), [].slice.call(arguments), ok, ng); };
    } });
    return o;
  }
  window.google = { script: {
    get run() { return runner(); },
    url: { getLocation: function (cb) { var p = {}; new URLSearchParams(location.search).forEach(function (v, k) { p[k] = v; }); cb({ parameter: p }); } }
  } };

  /* ログイン：今の製作進捗表（Google のログイン）を開き、開けた人にだけ合言葉（トークン）を渡す */
  var poll = null, nonce = '';
  function rnd() { var a = new Uint8Array(18); crypto.getRandomValues(a); return Array.from(a, function (x) { return 'abcdefghijkmnpqrstuvwxyz23456789ABCDEFGHJKLMNPQRSTUVWXYZ'[x % 56]; }).join(''); }
  function claim() {
    if (!nonce) return;
    post({ fn: 'claim', n: nonce }).then(function (d) {
      if (d.token) { setToken(d.token); nonce = ''; clearInterval(poll); hideLogin(); var w = waiting; waiting = []; w.forEach(function (a) { call.apply(null, a); }); }
    }).catch(function () {});
  }
  function startLogin(base) {
    nonce = rnd();
    try { sessionStorage.appNonce = nonce; } catch (_) {}
    base = base || CFG.login;
    var url = base + (base.indexOf('?') < 0 ? '?' : '&') + 'app=login&n=' + nonce;
    var w = window.open(url, '_blank');
    if (!w) location.href = url;
    document.getElementById('applogin-msg').textContent = 'Google の画面でログインしてください。「登録しました」と出たら、その画面を閉じてこのアプリに戻ってください。「ファイルを開くことができません」と出たら、もう一方のボタンを試すか、ブラウザで他の Google アカウントからログアウトしてください。';
    clearInterval(poll); poll = setInterval(claim, 2500);
    setTimeout(function () { clearInterval(poll); }, 15 * 60 * 1000);
  }
  document.addEventListener('visibilitychange', function () { if (!document.hidden) claim(); });
  function el() {
    var d = document.getElementById('applogin');
    if (d) return d;
    d = document.createElement('div'); d.id = 'applogin';
    d.innerHTML = '<div class="b"><div class="logo">進</div><h2>製作進捗表</h2><p>はじめに1回だけ、Google でログインします。どちらかを押してください。</p>' +
      '<button type="button" id="applogin-go">会社のアカウント（@spmadoka.co.jp）</button>' +
      '<button type="button" id="applogin-gmail" class="g2">部署の Gmail（@gmail.com）</button><p class="s" id="applogin-msg">押すと Google の画面が開きます。</p></div>';
    var st = document.createElement('style');
    st.textContent = '#applogin[hidden]{display:none!important}#applogin{position:fixed;inset:0;z-index:9999;background:rgba(16,23,42,.92);display:flex;align-items:center;justify-content:center;padding:24px;font-family:"Hiragino Sans","Noto Sans JP",system-ui,sans-serif}' +
      '#applogin .b{background:#fff;color:#1B2230;border-radius:18px;padding:28px 24px;max-width:380px;width:100%;text-align:center}' +
      '#applogin .logo{width:64px;height:64px;margin:0 auto 10px;border-radius:16px;background:#14213D;color:#fff;font-size:34px;font-weight:700;display:grid;place-items:center;border-bottom:6px solid #E8590C}' +
      '#applogin h2{margin:0 0 8px;font-size:20px}#applogin p{margin:0 0 16px;line-height:1.6;font-size:14px}#applogin .s{color:#6B7486;font-size:12.5px;margin:14px 0 0}' +
      '#applogin button{width:100%;font:inherit;font-weight:700;font-size:16px;padding:13px;border:0;border-radius:12px;background:#1a73e8;color:#fff;cursor:pointer}#applogin button.g2{margin-top:10px;background:#fff;color:#1a73e8;border:2px solid #1a73e8}';
    document.head.appendChild(st);
    document.body.appendChild(d);
    document.getElementById('applogin-go').onclick = function () { startLogin(CFG.loginCo || CFG.login); };
    document.getElementById('applogin-gmail').onclick = function () { startLogin(CFG.login); };
    return d;
  }
  function showLogin() { if (document.body) el().hidden = false; else document.addEventListener('DOMContentLoaded', function () { el().hidden = false; }); }
  function hideLogin() { var d = document.getElementById('applogin'); if (d) d.hidden = true; }
  // 画面のいちばん下に「ログインし直す」（12/22：朝礼用のボタンは、ログインした時に付く印で出すため。前からログインしている人はここから）
  function relogin() {
    var p = document.createElement('p'); p.style.cssText = 'text-align:center;margin:8px 0 28px;font-size:13px';
    p.innerHTML = '<button type="button" id="relogin" style="font:inherit;border:0;background:none;color:inherit;opacity:.7;text-decoration:underline;cursor:pointer;padding:10px">ログインし直す</button>';
    document.body.appendChild(p);
    document.getElementById('relogin').onclick = function () { setToken(''); waiting.push(['getBoardData', [], function () { location.reload(); }, null]); showLogin(); };
  }
  if (document.body) relogin(); else document.addEventListener('DOMContentLoaded', relogin);
  window.addEventListener('online', function () { if (typeof load === 'function') load(); });
  if ('serviceWorker' in navigator) window.addEventListener('load', function () { navigator.serviceWorker.register('sw.js').catch(function () {}); });
})();
