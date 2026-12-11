/* heavy libraries load after the page is shown (Excel only when needed) */
(function () {
  var p = null;
  window.loadExcelJS = function () {
    if (window.ExcelJS) return Promise.resolve(true);
    if (p) return p;
    p = new Promise(function (res) {
      var s = document.createElement('script'); s.src = 'https://cdnjs.cloudflare.com/ajax/libs/exceljs/4.4.0/exceljs.min.js'; s.async = true;
      s.onload = function () { res(!!window.ExcelJS); }; s.onerror = function () { p = null; res(false); };
      document.head.appendChild(s);
    });
    return p;
  };
  window.addEventListener('load', function () { setTimeout(function () { (window.requestIdleCallback || setTimeout)(function () { window.loadExcelJS(); }); }, 4000); });
})();
