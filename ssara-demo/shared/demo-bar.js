(function () {
  if (window.self !== window.top) return;   // not inside the Office's Processing frame
  var b = document.createElement('div');
  b.id = 'ssDemoBar';
  b.innerHTML = '<a href="../index.html" title="All apps">☁ S-Sara cloud demo</a><span>·</span><b title="Each company has its own data">' + (window.SSARA_WS || 'demo') + '</b>';
  b.style.cssText = 'position:fixed;left:12px;bottom:12px;z-index:2500;display:flex;gap:6px;align-items:center;background:rgba(43,32,26,.88);color:#fff;font:600 12.5px/1 system-ui,sans-serif;padding:8px 12px;border-radius:999px;box-shadow:0 6px 18px rgba(0,0,0,.2)';
  var st = document.createElement('style'); st.textContent = '#ssDemoBar a{color:#ffd9a8;text-decoration:none}#ssDemoBar b{color:#9fe0b0}@media(max-width:700px){#ssDemoBar{bottom:auto;top:8px;left:8px;font-size:11px;padding:6px 10px}}';
  document.head.appendChild(st);
  (document.body ? Promise.resolve() : new Promise(function (r) { document.addEventListener('DOMContentLoaded', r); })).then(function () { document.body.appendChild(b); });
})();
