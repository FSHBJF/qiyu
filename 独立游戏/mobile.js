/* ============================================================
   漆遇 · 手机端增强脚本 (mobile.js)
   必须排在 app.js 之前加载（两者都是 defer，按顺序执行），
   因为这里要在 app.js 运行前补齐老旧内核缺失的 API。
   职责：
     1. 兼容补丁（roundRect / structuredClone）
     2. 手机端保存作品图片（新窗口打开 → 长按存相册）
     3. "装进手机桌面"提示
     4. Service Worker 离线缓存
   ============================================================ */
'use strict';
(function () {

  /* ── 1. 兼容补丁 ──────────────────────────────────────────
     方匣器型用到 roundRect，iOS 16.4 之前的 Safari 没有这个方法。
     不补的话，老 iPhone 上选"方匣"会直接画不出器物。 */
  if (window.CanvasRenderingContext2D &&
      !CanvasRenderingContext2D.prototype.roundRect) {
    CanvasRenderingContext2D.prototype.roundRect = function (x, y, w, h, r) {
      if (Array.isArray(r)) r = r[0];
      var limit = Math.min(Math.abs(w), Math.abs(h)) / 2;
      r = Math.min(Math.abs(r) || 0, limit);
      this.moveTo(x + r, y);
      this.arcTo(x + w, y, x + w, y + h, r);
      this.arcTo(x + w, y + h, x, y + h, r);
      this.arcTo(x, y + h, x, y, r);
      this.arcTo(x, y, x + w, y, r);
      this.closePath();
      return this;
    };
  }
  if (!window.structuredClone) {
    window.structuredClone = function (value) {
      return JSON.parse(JSON.stringify(value));
    };
  }

  /* ── 环境探测 ─────────────────────────────────────────── */
  var ua = navigator.userAgent || '';
  var isTouch = ('ontouchstart' in window) || navigator.maxTouchPoints > 0;
  var isIOS = /iPad|iPhone|iPod/.test(ua) ||
              (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  var inWeChat = /MicroMessenger/i.test(ua);
  var toastTimer = null;

  function toast(message) {
    var el = document.getElementById('toast');
    if (!el) return;
    el.textContent = message;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove('show'); }, 3600);
  }

  /* ── 2. 手机端保存作品图片 ────────────────────────────────
     桌面端维持"直接下载"。
     手机端改为：同一个点击回合里先开一个新窗口，把图片写进去，
     用户长按即可存进相册——这在微信、Safari、Chrome 上都最可靠。
     （若先 await 再开窗，会被浏览器判定为弹窗而拦截，故同步开窗。） */
  window.QiYuSaveImage = function (sourceCanvas, filename) {
    var dataUrl;
    try {
      dataUrl = sourceCanvas.toDataURL('image/png');
    } catch (e) {
      toast('图片导出失败，请换用较新的浏览器打开。');
      return;
    }
    if (!isTouch) { download(dataUrl, filename); toast('作品卡片已导出。'); return; }

    var win = window.open('', '_blank');
    if (!win) { download(dataUrl, filename); toast('已开始下载，也可在浏览器菜单里保存图片。'); return; }

    try {
      var doc = win.document;
      doc.open();
      doc.write(PREVIEW_SHELL);
      doc.close();
      var img = doc.createElement('img');
      img.src = dataUrl;
      img.alt = '漆遇作品卡片';
      doc.body.appendChild(img);
    } catch (e) {
      win.location.href = dataUrl;
    }
    toast(inWeChat ? '长按图片即可保存到相册。' : '长按图片保存，或用浏览器菜单分享。');
  };

  function download(href, filename) {
    var a = document.createElement('a');
    a.href = href;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
  }

  var PREVIEW_SHELL = [
    '<!doctype html><html lang="zh-CN"><head><meta charset="utf-8">',
    '<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">',
    '<title>漆遇 · 作品卡片</title><style>',
    'html,body{margin:0;background:#f6f1e6;color:#2a2419;',
    'font-family:"Microsoft YaHei","PingFang SC",system-ui,sans-serif;',
    '-webkit-text-size-adjust:100%}',
    'body{display:flex;flex-direction:column;align-items:center;gap:16px;',
    'padding:22px 16px calc(26px + env(safe-area-inset-bottom,0px))}',
    'img{width:100%;max-width:560px;height:auto;border-radius:3px;',
    'box-shadow:0 22px 60px rgba(22,24,14,.22);-webkit-touch-callout:default}',
    'p{margin:0;font-size:13px;line-height:1.9;color:#6a6252;text-align:center}',
    'p b{color:#9e3a2c;font-weight:500}',
    '</style></head><body>',
    '<p><b>长按图片</b>即可保存到相册</p>',
    '<p>漆遇 · 数字大漆工坊</p>',
    '</body></html>'
  ].join('');

  /* ── 3. "装进手机桌面"提示 ────────────────────────────── */
  var TIP_KEY = 'qiyu-install-tip-v1';

  function initInstallTip() {
    if (!isTouch) return;
    var standalone = window.matchMedia('(display-mode: standalone)').matches ||
                     window.navigator.standalone === true;
    if (standalone) return;
    try { if (localStorage.getItem(TIP_KEY)) return; } catch (e) { return; }

    var tip = document.getElementById('install-tip');
    var text = document.getElementById('install-tip-text');
    if (!tip || !text) return;

    if (inWeChat) {
      text.innerHTML = '点右上角 <b>···</b> → <b>在浏览器打开</b>，' +
                       '即可全屏体验、进度也能保存。';
    } else if (isIOS) {
      text.innerHTML = '点底部分享 <b>⬆</b> → <b>添加到主屏幕</b>，把它装进桌面。';
    } else {
      text.innerHTML = '点右上角 <b>⋮</b> → <b>添加到主屏幕</b>，把它装进桌面。';
    }

    setTimeout(function () { if (!dismissed) tip.classList.add('show'); }, 2800);

    var dismissed = false;
    function dismiss() {
      if (dismissed) return;
      dismissed = true;
      tip.classList.remove('show');
      try { localStorage.setItem(TIP_KEY, '1'); } catch (e) {}
    }
    ['install-tip-ok', 'install-tip-close'].forEach(function (id) {
      var btn = document.getElementById(id);
      if (btn) btn.addEventListener('click', dismiss);
    });
    /* 用户一动手制作就自动收起，绝不挡着操作 */
    var workshop = document.getElementById('workshop');
    if (workshop) {
      workshop.addEventListener('pointerdown', function () { dismiss(); }, { passive: true });
    }
  }

  /* ── 4. 窄屏：把选项区折进独立滚动容器 ────────────────────
     手机上工作台锁成一屏后，控制面板只剩有限的垂直空间。
     把 #step-controls 与工序注记包进 .control-scroll，
     让"下一道工序"在面板底部真正占位，而不是覆盖在选项上面。
     （app.js 只用 innerHTML 重建 #step-controls 内部，不重建这些
       节点本身，所以外层包一层是安全的。） */
  var narrowMQ = window.matchMedia('(max-width: 640px)');
  var scrollWrap = null;

  function syncControlScroll() {
    var side = document.querySelector('.control-side');
    if (!side) return;
    var controls = side.querySelector('#step-controls');
    var note = side.querySelector('.craft-note');
    var footer = side.querySelector('.control-footer');
    var title = side.querySelector('#step-title');
    var desc = side.querySelector('#step-description');
    if (!controls || !footer) return;
    /* 只留顶部工序标签固定，标题/说明/选项/注记一起进滚动区——
       它们都是"读"的内容，制作时应该让位给能点的东西。 */
    var scrolling = [title, desc, controls, note].filter(Boolean);

    if (narrowMQ.matches && !scrollWrap) {
      scrollWrap = document.createElement('div');
      scrollWrap.className = 'control-scroll';
      side.insertBefore(scrollWrap, scrolling[0]);
      scrolling.forEach(function (el) { scrollWrap.appendChild(el); });
    } else if (!narrowMQ.matches && scrollWrap) {
      /* 转回宽屏：按原顺序还原成兄弟节点 */
      scrolling.forEach(function (el) { side.insertBefore(el, footer); });
      scrollWrap.remove();
      scrollWrap = null;
    }
  }

  /* ── 6. 离线缓存 ──────────────────────────────────────── */
  function initServiceWorker() {
    if (!('serviceWorker' in navigator)) return;
    if (location.protocol !== 'http:' && location.protocol !== 'https:') return;
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('sw.js', {updateViaCache:'none'}).catch(function () {});
    });
  }

  function boot() {
    initInstallTip();
    syncControlScroll();

    if (narrowMQ.addEventListener) {
      narrowMQ.addEventListener('change', function () {
        syncControlScroll();

      });
    } else if (narrowMQ.addListener) {
      narrowMQ.addListener(function () {
        syncControlScroll();

      });
    }
    initServiceWorker();
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();

