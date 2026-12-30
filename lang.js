/* 多語言：切換語言、鎖定（同時只學幾個語言）、打開 App 時回到上次的語言
   每個語言頁都在 <head> 載入這個檔，並用 data-lang 標出自己是哪個語言：
   <script src="lang.js" data-lang="ja"></script> */
(function () {
  'use strict';
  const me = document.currentScript;
  const CUR = (me && me.dataset.lang) || 'ja';
  const ROOT = new URL('.', me ? me.src : location.href).href;   // lang.js 所在的資料夾＝App 根目錄
  const LANGS = [
    { id: 'ja', name: '日語', sub: 'N5・N4', glyph: 'あ', path: 'index.html', ready: true, desc: '從五十音開始，學 N5 單字和文法' },
    { id: 'it', name: '義大利文', sub: 'A1・A2', glyph: 'à', path: 'it.html', ready: true, desc: '入門：字母、發音、基本單字和文法' },
    { id: 'es', name: '西班牙文', sub: 'A1・A2', glyph: 'ñ', path: 'es.html', ready: true, desc: '入門：字母、發音、基本單字和文法' },
    { id: 'de', name: '德文', sub: 'A1・A2', glyph: 'ß', path: 'de.html', ready: true, desc: '入門：字母、發音、基本單字和文法' },
    { id: 'ru', name: '俄文', sub: 'A1・A2', glyph: 'Я', path: 'ru.html', ready: true, desc: '入門：從西里爾字母開始' },
    { id: 'en', name: '英文', sub: 'B2・C1', glyph: 'Aa', path: 'en.html', ready: true, desc: '給已經 B1 的人：B2 單字和片語' }
  ];
  const BY = Object.fromEntries(LANGS.map(l => [l.id, l]));
  const store = {
    get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  };
  const ready = LANGS.filter(l => l.ready).map(l => l.id);
  // 第一次用：新使用者只開「現在這個語言」（以前預設日語＋義大利文，朋友直接打開俄文頁會先被問要暫停哪個）；
  // 已經在用的人（有 langs:last 或學習紀錄）維持以前的預設，並存起來，之後不會再變
  // 全新的使用者（沒有任何紀錄）：先跳出「你想學哪個語言？」，選完才進到那個語言（導覽也等選完才開始）
  // langs:welcome＝還沒選；沒選就關掉 App，下次打開還會再問
  if (store.get('langs:v1', null) == null && store.get('langs:last', null) == null && store.get('n5:progress', null) == null) store.set('langs:welcome', 1);
  const WELCOME = !!store.get('langs:welcome', 0);
  if (store.get('langs:v1', null) == null) {
    const old = store.get('langs:last', null) != null || store.get('n5:progress', null) != null;
    store.set('langs:v1', { active: old ? ready.slice(0, 2) : [CUR], max: 2, lock: true, note: '' });
  }
  const cfg = () => {
    const c = Object.assign({ active: ready.slice(0, 2), max: 2, lock: true, note: '' }, store.get('langs:v1', {}));
    c.active = c.active.filter(id => BY[id] && BY[id].ready);
    if (!c.active.length) c.active = [CUR];
    return c;
  };
  const saveCfg = c => store.set('langs:v1', c);
  const urlOf = id => ROOT + BY[id].path + (id === 'ja' ? '?l=ja' : '');

  // ---- 打開 App 時回到上次學的語言 ----
  const params = new URLSearchParams(location.search);
  // 好友對戰的邀請連結（index.html?duel=邀請碼）：先記下來，登入後在 shared/duel.js 加入
  if (params.get('duel')) { store.set('langs:join', params.get('duel').slice(0, 12)); params.delete('duel'); const q0 = params.toString(); try { history.replaceState(null, '', location.pathname + (q0 ? '?' + q0 : '') + location.hash); } catch (e) {} }
  if (WELCOME) {
    // 還沒選語言：不要自動跳到上次的語言
  } else if (params.get('l')) {
    store.set('langs:last', params.get('l'));
    params.delete('l');
    const q = params.toString();
    try { history.replaceState(null, '', location.pathname + (q ? '?' + q : '') + location.hash); } catch (e) {}
  } else if (CUR === 'ja') {
    const last = store.get('langs:last', 'ja');
    let fromApp = false;
    try { fromApp = !!document.referrer && new URL(document.referrer).href.startsWith(ROOT); } catch (e) {}
    const c = cfg();
    if (last !== 'ja' && BY[last] && BY[last].ready && !fromApp && (!c.lock || c.active.includes(last))) { location.replace(ROOT + BY[last].path); return; }
    store.set('langs:last', 'ja');
  } else store.set('langs:last', CUR);

  // ---- 面板 ----
  const X = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
  const OK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7"/></svg>';
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  let back = null, el = null;
  function sheet(title, html, opts = {}) {
    if (!el) {
      back = document.createElement('div'); back.className = 'pk-back'; back.hidden = true;
      el = document.createElement('div'); el.className = 'pk lg-pk'; el.hidden = true;
      el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true');
      document.body.append(back, el);
    }
    back.onclick = opts.locked ? null : close;
    el.setAttribute('aria-label', title);
    el.innerHTML = `<div class="pk-grab" aria-hidden="true"></div><div class="pk-top"><b>${esc(title)}</b>${opts.locked ? '' : `<button class="pk-x" aria-label="關閉">${X}</button>`}</div><div class="pk-list lg-list">${html}</div>`;
    const x = el.querySelector('.pk-x'); if (x) x.onclick = close;
    back.hidden = false; el.hidden = false;
    requestAnimationFrame(() => { back.classList.add('in'); el.classList.add('in'); const f = el.querySelector('.pk-opt.on, .pk-opt:not([disabled]), button'); if (f) f.focus({ preventScroll: true }); });
    return el;
  }
  function close() {
    if (!el || el.hidden) return;
    back.classList.remove('in'); el.classList.remove('in');
    setTimeout(() => { back.hidden = true; el.hidden = true; }, 180);
  }
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && el && !el.hidden && el.querySelector('.pk-x')) { e.stopPropagation(); close(); } }, true);
  // 用 replace 換頁：不留下上一個語言的紀錄，按手機返回鍵不會跳回去
  const go = id => { if (id === CUR) return close(); location.replace(urlOf(id)); };
  // 學習進度：每個語言頁用 AppLangs.stats() 登記怎麼算（已學會／全部），離開頁面時存進 langs:stats
  // 目前這頁即時算；其他語言用上次打開時存的數字
  let statFn = null;
  function saveStat() {
    if (!statFn) return;
    try { const v = statFn(); if (!v || !v.t) return; const all = store.get('langs:stats', {}); all[CUR] = { l: v.l, t: v.t, at: Date.now() }; store.set('langs:stats', all); } catch (e) {}
  }
  addEventListener('pagehide', saveStat);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') saveStat(); });
  function progressOf(id) {
    if (id === CUR) saveStat();
    const v = store.get('langs:stats', {})[id];
    if (!v || !v.t) return null;
    const p = v.l / v.t * 100;
    return { p: Math.min(100, p), txt: v.l > 0 && p < 1 ? '<1%' : Math.round(p) + '%', l: v.l, t: v.t };
  }
  const bar = l => {
    if (!l.ready) return '';
    const g = progressOf(l.id);
    if (!g) return '<span class="lg-pg-t">還沒開始</span>';
    return `<span class="lg-pg" role="progressbar" aria-label="${esc(l.name)}已學會 ${g.txt}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(g.p)}"><i style="width:${g.p.toFixed(1)}%"></i></span><span class="lg-pg-t">已學會 ${g.txt}・${g.l}／${g.t} 字</span>`;
  };
  const row = (l, extra = '', attrs = '', plain) => { const on = !plain && l.id === CUR; return `<button class="pk-opt${on ? ' on' : ''}" ${attrs}><span class="lg-g" aria-hidden="true">${esc(l.glyph)}</span><span class="pk-n lg-n"><span>${esc(l.name)}${l.sub ? ` <small>${esc(l.sub)}</small>` : ''}</span>${bar(l)}</span>${extra}<span class="pk-ck" aria-hidden="true">${on ? OK : ''}</span></button>`; };

  function openPicker() {
    const c = cfg();
    const act = c.lock ? c.active.map(id => BY[id]) : LANGS.filter(l => l.ready);
    const paused = c.lock ? LANGS.filter(l => l.ready && !c.active.includes(l.id)) : [];
    const soon = LANGS.filter(l => !l.ready);
    const html = `
      <div class="lg-h">${c.lock ? `學習中（最多 ${c.max} 個）` : '語言'}</div>
      ${act.map(l => row(l, '', `data-go="${l.id}"`)).join('')}
      ${paused.length ? `<div class="lg-h">暫停中</div>${paused.map(l => row(l, '<span class="pk-c">換進來</span>', `data-swap="${l.id}"`)).join('')}` : ''}
      ${soon.length ? `<div class="lg-h">之後會加入</div>${soon.map(l => row(l, '<span class="pk-c">準備中</span>', 'disabled')).join('')}` : ''}
      <div class="lg-set">
        <div class="lg-line"><div><b>鎖定語言</b><div class="lg-m">只開放幾個語言，想開新的要先暫停一個</div></div><button class="chip" id="lgLock" aria-pressed="${c.lock}">${c.lock ? '開' : '關'}</button></div>
        ${c.lock ? `<div class="lg-line"><div><b>同時學習</b></div><div class="seg" role="group" aria-label="同時學習的語言數" style="min-width:150px">${[1, 2, 3].map(n => `<button data-max="${n}" aria-pressed="${c.max === n}">${n} 個</button>`).join('')}</div></div>
        <div class="lg-line"><div><b>鎖定的理由</b><div class="lg-m">${c.note ? '「' + esc(c.note) + '」' : '寫一句話提醒自己，想換語言時會先看到它'}</div></div><button class="chip" id="lgNote">${c.note ? '修改' : '寫下'}</button></div>` : ''}
      </div>`;
    const s = sheet('切換語言', html);
    s.querySelectorAll('[data-go]').forEach(b => b.onclick = () => go(b.dataset.go));
    s.querySelectorAll('[data-swap]').forEach(b => b.onclick = () => askSwap(b.dataset.swap));
    s.querySelector('#lgLock').onclick = () => { const c2 = cfg(); c2.lock = !c2.lock; if (c2.lock) trim(c2); saveCfg(c2); openPicker(); };
    s.querySelectorAll('[data-max]').forEach(b => b.onclick = () => { const c2 = cfg(); c2.max = +b.dataset.max; trim(c2); saveCfg(c2); openPicker(); });
    const nb = s.querySelector('#lgNote'); if (nb) nb.onclick = editNote;
  }
  // 上限變小時，先保留目前這個語言，其他的從後面開始暫停
  function trim(c) {
    if (c.active.length <= c.max) return;
    const keep = [CUR].concat(c.active.filter(id => id !== CUR)).slice(0, c.max);
    const off = c.active.filter(id => !keep.includes(id));
    c.active = keep;
    if (off.length) flash('已暫停：' + off.map(id => BY[id].name).join('、'));
  }
  function editNote() {
    const c = cfg();
    const s = sheet('鎖定的理由', `<p class="lg-m" style="margin:0">例如：「先把日文和義大利文學到能用再說」。想換語言時，會先看到這句話。</p>
      <textarea id="lgNoteIn" maxlength="120" style="min-height:90px;font-family:inherit;font-size:16px" aria-label="鎖定的理由">${esc(c.note)}</textarea>
      <div class="lg-btns"><button class="btn quiet" id="lgNoteCancel">取消</button><button class="btn solid" id="lgNoteSave">儲存</button></div>`);
    s.querySelector('#lgNoteCancel').onclick = openPicker;
    s.querySelector('#lgNoteSave').onclick = () => { const c2 = cfg(); c2.note = s.querySelector('#lgNoteIn').value.trim(); saveCfg(c2); openPicker(); };
  }
  function askSwap(id, locked) {
    const c = cfg(), t = BY[id];
    if (c.active.length < c.max) { c.active.push(id); saveCfg(c); return go(id); }
    const s = sheet(`換成${t.name}`, `
      ${c.note ? `<div class="lg-note"><div class="lg-m">你鎖定時寫下的理由</div><b>「${esc(c.note)}」</b></div>` : ''}
      <p class="lg-m" style="margin:2px 0">要開始學${esc(t.name)}，得先暫停一個語言。暫停的語言進度都會保留。</p>
      ${c.active.map(a => row(BY[a], '<span class="pk-c">暫停它</span>', `data-off="${a}"`, true)).join('')}
      <div class="lg-btns"><button class="btn quiet" id="lgCancel">${locked ? '回到' + esc(BY[c.active[0]].name) : '先不要換'}</button></div>`, { locked });
    s.querySelectorAll('[data-off]').forEach(b => b.onclick = () => {
      const c2 = cfg(); c2.active = c2.active.filter(x => x !== b.dataset.off).concat(id); saveCfg(c2);
      if (id === CUR) { close(); flash(`已暫停${BY[b.dataset.off].name}`); } else go(id);
    });
    s.querySelector('#lgCancel').onclick = locked ? () => go(c.active[0]) : openPicker;
  }
  // 第一次使用：選要學的語言
  const waiting = [];
  function welcome() {
    // 整頁蓋住 App（後面的頁面看不到、也不能滑），選完才進去
    const w = document.createElement('div');
    w.className = 'lg-welcome'; w.setAttribute('role', 'dialog'); w.setAttribute('aria-modal', 'true'); w.setAttribute('aria-label', '你想學哪個語言？');
    w.innerHTML = `<div class="lg-w-in">
      <div class="lg-w-logo" aria-hidden="true">${LANGS.filter(l => l.ready).map(l => `<span>${esc(l.glyph)}</span>`).join('')}</div>
      <h1>你想學哪個語言？</h1>
      <p class="lg-m">先選一個開始。之後隨時可以點左上角的語言名稱換語言，或多加一個一起學。</p>
      <div class="lg-list">${LANGS.filter(l => l.ready).map(l => `<button class="pk-opt" data-pick="${l.id}"><span class="lg-g" aria-hidden="true">${esc(l.glyph)}</span><span class="pk-n lg-n"><span>${esc(l.name)} <small>${esc(l.sub)}</small></span><span class="lg-pg-t">${esc(l.desc)}</span></span></button>`).join('')}</div>
    </div>`;
    document.body.appendChild(w);
    w.querySelectorAll('[data-pick]').forEach(b => b.onclick = () => {
      const id = b.dataset.pick;
      saveCfg(Object.assign(cfg(), { active: [id] }));
      store.set('langs:welcome', 0); store.set('langs:last', id);
      if (id !== CUR) return location.replace(urlOf(id));
      w.remove(); AppLangs.welcome = false; lockCheck();
      waiting.splice(0).forEach(f => { try { f(); } catch (e) {} });
    });
  }

  // ---- 跳出面板（選單、單字詳細、導覽、選語言、突擊測驗）時，後面的頁面不能滑 ----
  // 面板是各頁自己建立的（ui.js、lang-app.js、導覽…），這裡統一看畫面上有沒有開著的面板
  const OPEN = '.pk-back:not([hidden]), .tour-card:not([hidden]), .lg-welcome, .pop-full';
  const SCROLLER = '.pk-list, .sheet-body, .lg-welcome, .tour-card, .pop-full';
  const isOpen = () => !!document.querySelector(OPEN);
  function lockCheck() { document.documentElement.classList.toggle('lg-lock', isOpen()); }
  // iPhone／iPad 的 Safari 有時不理 overflow:hidden：面板開著時，手指不在面板裡能捲動的區域就不讓頁面動
  let touchY = 0;
  document.addEventListener('touchstart', e => { touchY = e.touches[0] ? e.touches[0].clientY : 0; }, { passive: true });
  document.addEventListener('touchmove', e => {
    if (!document.documentElement.classList.contains('lg-lock') || e.touches.length > 1) return;
    const sc = e.target.closest && e.target.closest(SCROLLER);
    if (!sc) return e.preventDefault();
    // 面板裡捲到頂或底還繼續拉，也不要帶動後面的頁面
    const dy = (e.touches[0] ? e.touches[0].clientY : 0) - touchY;
    const canScroll = sc.scrollHeight > sc.clientHeight + 1;
    if (!canScroll || (dy > 0 && sc.scrollTop <= 0) || (dy < 0 && sc.scrollTop + sc.clientHeight >= sc.scrollHeight - 1)) e.preventDefault();
  }, { passive: false });

  function flash(msg) {
    const t = document.getElementById('toast');
    if (!t) return;
    t.textContent = msg; t.className = 'toast on';
    clearTimeout(flash.t); flash.t = setTimeout(() => { t.className = 'toast'; }, 2200);
  }

  function boot() {
    const st = document.createElement('style');
    st.textContent = `html{touch-action:manipulation}
      .goal span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;color:var(--fg);opacity:.85}
      .brand.lg-btn{cursor:pointer;display:inline-flex;align-items:center;gap:2px;border-radius:10px;padding:4px 6px;margin:-4px -6px;-webkit-tap-highlight-color:transparent}
      .brand.lg-btn:active{background:var(--pri-soft)}
      .brand.lg-btn .lg-chev{width:12px;height:12px;color:var(--muted);flex:none}
      .lg-list{gap:8px}
      .lg-h{font-size:13px;color:var(--muted);font-weight:600;margin:6px 2px 0}
      .lg-g{flex:none;width:34px;height:34px;border-radius:9px;background:var(--btn);color:var(--pri);display:inline-flex;align-items:center;justify-content:center;font-weight:800;font-size:17px}
      .pk-opt.on .lg-g{background:rgba(255,255,255,.2);color:var(--fill-ink)}
      .pk-opt small{font-weight:500;opacity:.75;margin-left:2px}
      .pk-opt[disabled]{opacity:.55;box-shadow:none;cursor:default}
      .lg-list .pk-opt{height:auto;min-height:56px;padding-top:14px!important;padding-bottom:14px!important}
      .lg-n{display:flex;flex-direction:column;align-items:stretch;gap:5px;flex:1;min-width:0;line-height:1.25}
      .lg-pg{display:block;height:6px;border-radius:3px;background:var(--line);overflow:hidden;max-width:180px}
      .lg-pg i{display:block;height:100%;border-radius:3px;background:var(--pri);min-width:0}
      .lg-pg-t{font-size:12px;font-weight:500;color:var(--muted)}
      .pk-opt.on .lg-pg{background:rgba(255,255,255,.28)}
      .pk-opt.on .lg-pg i{background:var(--fill-ink)}
      .pk-opt.on .lg-pg-t{color:var(--fill-ink);opacity:.85}
      .lg-set{margin-top:10px;border-top:1px solid var(--line);padding-top:6px;display:flex;flex-direction:column}
      .lg-line{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:10px 2px}
      .lg-line + .lg-line{border-top:1px solid var(--line)}
      .lg-line b{font-size:15px}
      .lg-m{font-size:13px;color:var(--muted)}
      .lg-note{background:var(--amb);border:1px solid var(--amb-edge);color:var(--amb-ink);border-radius:12px;padding:10px 12px;display:flex;flex-direction:column;gap:2px}
      .lg-note .lg-m{color:inherit;opacity:.85}
      .lg-btns{display:grid;grid-auto-flow:column;grid-auto-columns:1fr;gap:8px;margin-top:4px}`;
    st.textContent += `
      html.lg-lock,html.lg-lock body{overflow:hidden;overscroll-behavior:none}
      .pk-list,.sheet-body,.tour-card{overscroll-behavior:contain}
      .lg-welcome{position:fixed;inset:0;z-index:90;background:var(--bg);color:var(--fg);overflow-y:auto;-webkit-overflow-scrolling:touch;overscroll-behavior:contain;
        padding:max(28px,env(safe-area-inset-top,0px)) max(16px,env(safe-area-inset-right,0px)) max(24px,env(safe-area-inset-bottom,0px)) max(16px,env(safe-area-inset-left,0px))}
      .lg-w-in{max-width:480px;margin:0 auto;display:flex;flex-direction:column;gap:10px;min-height:100%;justify-content:center}
      .lg-w-in h1{margin:4px 2px 0;font-size:24px;line-height:1.3}
      .lg-w-in .lg-m{font-size:15px;margin:0 2px 6px}
      .lg-w-logo{display:flex;gap:6px;margin:0 2px}
      .lg-w-logo span{width:34px;height:34px;border-radius:9px;background:var(--fill);color:var(--fill-ink);display:inline-flex;align-items:center;justify-content:center;font-weight:800;font-size:16px}
      .lg-w-logo span:nth-child(even){background:var(--pri-soft);color:var(--pri)}
      .lg-welcome .lg-list{display:flex;flex-direction:column;gap:8px}`;
    document.head.appendChild(st);
    new MutationObserver(lockCheck).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden'] });
    lockCheck();
    const brand = document.querySelector('.brand');
    if (brand) {
      brand.classList.add('lg-btn');
      brand.setAttribute('role', 'button'); brand.setAttribute('tabindex', '0');
      brand.setAttribute('aria-label', `目前是${BY[CUR].name}，點一下切換語言`); brand.title = '切換語言';
      brand.insertAdjacentHTML('beforeend', '<svg class="lg-chev" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>');
      brand.addEventListener('click', openPicker);
      brand.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openPicker(); } });
    }
    // 直接打開了一個暫停中的語言：先決定要換進來還是回去
    if (WELCOME) return welcome();
    const c = cfg();
    if (c.lock && !c.active.includes(CUR)) setTimeout(() => askSwap(CUR, true), 300);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
  // 鍵盤收起來（例如按手機返回鍵）但輸入框還留著焦點時，底部分頁會一直藏著：偵測畫面高度恢復，就把分頁叫回來
  if (window.visualViewport) {
    const vv = window.visualViewport;
    let full = vv.height, timer = 0;
    const back = () => {
      const b = document.body;
      if (!b || !b.classList.contains('typing') || vv.height < full * 0.85) return;
      const a = document.activeElement;
      if (a && /^(INPUT|TEXTAREA)$/.test(a.tagName)) a.blur();
      b.classList.remove('typing');
    };
    vv.addEventListener('resize', () => {
      if (vv.height > full) full = vv.height;
      clearTimeout(timer);
      if (vv.height >= full * 0.85) timer = setTimeout(back, 400);
    });
    addEventListener('orientationchange', () => { full = 0; setTimeout(() => { full = vv.height; }, 600); });
  }
  // welcome：還在等使用者選語言；afterWelcome(fn)：選好（而且留在這一頁）之後再做（例如開始導覽）
  window.AppLangs = { open: openPicker, current: CUR, list: LANGS, stats(fn) { statFn = fn; saveStat(); }, welcome: WELCOME, afterWelcome(fn) { if (this.welcome) waiting.push(fn); else fn(); } };
})();

/* 有新版時自動更新
   電腦的分頁常常開著好幾天都沒重新整理，就一直停在舊版（手機 App 每次打開都會重新載入，所以比較少遇到）。
   - 回到這個分頁、或每 30 分鐘：請瀏覽器檢查 sw.js 有沒有變（有變＝網站有新版）
   - 新版的 sw.js 接手後：分頁在背景就直接重新整理；正在看的話，下方（分頁列上面）出現「有新版本」的按鈕，按了才重新整理（不打斷正在做的題目） */
(function () {
  'use strict';
  const sw = navigator.serviceWorker;
  if (!sw) return;
  let had = !!sw.controller, waiting = false, done = false;
  const reload = () => { if (done) return; done = true; location.reload(); };
  const check = () => { sw.getRegistration().then(r => r && r.update()).catch(() => {}); };
  const bar = () => {
    if (document.getElementById('appUpdate')) return;
    const en = document.documentElement.lang === 'en';
    const b = document.createElement('button');
    b.id = 'appUpdate'; b.type = 'button'; b.setAttribute('data-noi18n', '');
    b.textContent = en ? 'New version available — tap to update' : '有新版本，點這裡更新';
    b.style.cssText = 'position:fixed;left:50%;bottom:calc(var(--tabh,62px) + env(safe-area-inset-bottom,0px) + 12px);transform:translateX(-50%);z-index:9999;' +
      'padding:10px 18px;border-radius:999px;border:0;background:var(--pri,#1d4e96);color:var(--pri-ink,#fff);' +
      'font:600 15px var(--font-ui,system-ui,sans-serif);box-shadow:0 4px 14px rgba(0,0,0,.25);cursor:pointer;max-width:calc(100vw - 24px)';
    b.addEventListener('click', reload);
    (document.body || document.documentElement).appendChild(b);
    // 放在分頁列上面 12px：電腦版的分頁列有放大（zoom），量實際高度，不用固定的 --tabh；分頁列藏起來（打字中）時維持原本的位置
    const place = () => { const n = document.querySelector('.tabbar'), h = n ? n.getBoundingClientRect().height : 0; if (h) b.style.bottom = Math.ceil(h + 12) + 'px'; };
    place(); window.addEventListener('resize', place);
  };
  sw.addEventListener('controllerchange', () => {
    if (!had) { had = true; return; }   // 第一次安裝，不是更新
    waiting = true;
    if (document.hidden) reload(); else bar();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { if (waiting) reload(); }
    else check();
  });
  setInterval(() => { if (!document.hidden) check(); }, 30 * 60 * 1000);
  window.AppUpdate = { check };
})();
