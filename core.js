/* 資料與複習規則（所有語言頁共用）
   日文頁（index.html）和語言頁（lang-app.js）寫的是同一份進度 n5:progress，
   所以作答怎麼算、複習間隔、備份碼、合併紀錄一定要一模一樣：全部放在這裡，只改一個地方。
   這個檔在 <head> 載入（sync.js 後面），裡面的東西都是全域的，頁面直接用。

   紀錄 rec：{ s:'new'|'queued'|'learned'|'excluded', n:作答次數, w:{mc,fill,kana,dict} 1＝錯題／2＝以前錯過,
              lv:複習等級, due:到期日, st:連續答對（假名）, t:最後修改時間, q:開始學的時間, sb:大約能記幾天, hd:難度（錯越多越大）, rv:{模式:上次錯題複習時間}, dd:今天做過到期複習 }
   source：'learn'（學習中／待考）| 'wrong'（錯題）| 'review'（錯題複習）| 'due'（到期複習）| 'learned'（複習已學會）| 'all' */
'use strict';

// ---- 日期 ----
function ymd(d = new Date()) {
  const y = d.getFullYear(), m = String(d.getMonth() + 1).padStart(2, '0'), dd = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${dd}`;
}
const today = () => ymd();
function addDays(dateStr, n) {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d + n, 12);
  return ymd(dt);
}
function shuffle(a) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

// ---- 連勝 ----
// 一天的題數（days[日期]，所有語言加總，單選不算）達到 STREAK_MIN 就算「有練」。
// 休息日：沒練的一天如果前一天有練、而且前 6 天內沒用過休息日，連勝不會斷（也不加天數）；連兩天沒練就歸零。
// 今天還沒練到不算斷（還有機會）。回傳 { cur 目前連勝, best 最長紀錄, today 今天練到了沒, rest 用掉休息日的日期, marks: {日期: 'done'|'rest'} }
const STREAK_MIN = 5;
function streakOf(days, todayStr, min = STREAK_MIN) {
  days = days || {};
  const done = d => (days[d] || 0) >= min;
  const keys = Object.keys(days).filter(d => days[d] > 0 && d <= todayStr).sort();
  const out = { cur: 0, best: 0, today: done(todayStr), rest: [], marks: {} };
  if (!keys.length) return out;
  let cur = 0, lastRest = '', prevRest = false;
  for (let d = keys[0]; d <= todayStr; d = addDays(d, 1)) {
    if (done(d)) { cur++; prevRest = false; out.marks[d] = 'done'; }
    else if (d === todayStr) break;                                     // 今天還可以練
    else if (cur > 0 && !prevRest && (!lastRest || addDays(lastRest, 7) <= d)) { lastRest = d; prevRest = true; out.rest.push(d); out.marks[d] = 'rest'; }
    else { cur = 0; prevRest = false; }
    if (cur > out.best) out.best = cur;
  }
  if (cur === 0) out.rest = [];
  out.cur = cur;
  return out;
}

// ---- 進度規則 ----
// 複習間隔（天）；7 天以上加 ±15% 隨機，同一天學的字之後才不會全部擠在同一天到期
const SRS = [1, 3, 7, 14, 30, 60];
const spread = n => n < 7 ? n : Math.max(1, n + Math.round((Math.random() * 0.3 - 0.15) * n));
// ---- 遺忘曲線（2026-12-29 使用者要求：照錯的次數和大腦的遺忘機制排複習） ----
// sb：這個字大約能記幾天（過了 sb 天，還記得的機率剛好降到 90%，這天就到期）。答對變長、答錯變短。
// hd：難度 0～12。填空（五十音）答錯 +2、單選和聽寫答錯 +1、到期複習答對 -1；越難的字，每次答對拉長得越少。
// 從沒錯過、準時複習的字大約是 1 → 3 → 7 → 14 → 30 → 60 天，和以前的固定間隔一樣；差別在錯過的字和晚複習的字。
// lv 還是會跟著算（單字庫的「第 N 級」、舊版 App、舊備份碼要用）；lv 和 sb 對不起來時（別處直接改了 lv）以 lv 為準。
const SB_MAX = 180, HD_MAX = 12;
const lvOf = sb => { let i = 0; while (i < SRS.length - 1 && SRS[i + 1] <= sb * 1.15) i++; return i; };
const sbOf = rec => { const lv = Math.min(rec.lv || 0, SRS.length - 1); return rec.sb > 0 && lvOf(rec.sb) === lv ? rec.sb : SRS[lv]; };
// 還沒有 hd 的舊紀錄：用現有的錯題記號估
const hdOf = rec => { if (rec.hd != null) return rec.hd; const w = rec.w || {}; return (w.fill === 1 ? 3 : w.fill ? 2 : 0) + (w.kana ? 2 : 0) + (w.mc ? 1 : 0) + (w.dict ? 1 : 0); };
const easeOf = hd => (11 - Math.min(10, 3 + 0.7 * hd)) / 8;   // 1＝沒錯過 … 0.125＝一直錯
// 過了幾天、還記得的機率（0～1）
const recallAt = (days, sb) => Math.pow(1 + (19 / 81) * Math.max(0, days) / sb, -0.5);
const daysBetween = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);
// 上次複習到現在幾天（到期日往回推 sb 天）
const sinceReview = (rec, today) => rec.due ? Math.max(0, sbOf(rec) + daysBetween(rec.due, today)) : 0;
const recallNow = (rec, today) => recallAt(sinceReview(rec, today), sbOf(rec));
// 答對：快忘記的時候想起來，記得更牢，所以越晚答對拉得越長（最多 4 倍，或實際隔了多久就算多久）
function sbRight(rec, today) {
  const sb = sbOf(rec), gone = sinceReview(rec, today), r = recallAt(gone, sb);
  const up = 1 + 1.7 * easeOf(hdOf(rec)) * Math.pow(sb, -0.14) * (Math.exp(1.05 * (1 - r)) - 1) / 0.1107;
  return Math.min(SB_MAX, Math.max(sb + 1, Math.min(sb * up, Math.max(sb * 4, gone))));
}
// 答錯：不是從頭來。以前記得越久，剩下的越多；越難的字剩越少
function sbWrong(rec, today) {
  const sb = sbOf(rec), r = recallNow(rec, today);
  return Math.max(1, Math.min(sb, 2.3 * (Math.pow(sb + 1, 0.32) - 1) * Math.exp(1.5 * (1 - r)) * (0.5 + 0.5 * easeOf(hdOf(rec)))));
}
function setSb(rec, sb) { rec.sb = Math.round(sb * 10) / 10; rec.lv = lvOf(rec.sb); }
function blankRec() { return { s: 'new', n: 0, w: {}, lv: 0, due: '', st: 0, t: 0 }; }
// 只有填空（日文還有五十音）答對才算學會；到期複習答對才延長間隔；學會的字答錯會縮短（上面的遺忘曲線）
// opt.slow：想很久才答對（見 isSlow）。到期複習時不延長，照同樣的間隔再考一次
// opt.again：這一輪答錯過、又再考一次的字（見 redoLater）。第一次答錯已經縮短了，再考又錯不會一直縮短，難度也不再加
function applyAnswer(rec, mode, correct, source, today, now, opt = {}) {
  rec = JSON.parse(JSON.stringify(rec || blankRec()));
  rec.w = rec.w || {};
  rec.n = (rec.n || 0) + 1;
  if (!correct && opt.cf) rec.cf = [opt.cf, ...(rec.cf || []).filter(x => x !== opt.cf)].slice(0, 3);   // 單選選錯成哪個字：之後拿它當選項
  rec.t = now;
  // w：1＝錯題（現在還不會）、2＝以前錯過（錯題複習會輪流抽）
  // 答錯 → 錯題；答對一次 → 離開錯題，留在錯題複習；錯題複習答錯 → 回到錯題
  // 填空例外（2026-11-15 使用者要求）：只有在「填空錯題」答對才離開錯題；在待考、到期複習、突擊測驗答對不會順便清掉錯題
  const w = rec.w[mode] || 0;
  // 變化錯題（w.form，俄文填空，2026-12-28 使用者要求）：詞對、變化錯了（opt.form）。算答錯，但只記在這裡，不進填空錯題；
  // 在「變化錯題」答對兩次才移掉（1 → 2 → 沒有），答錯後同一輪再考的（opt.again）不算
  const formMiss = !correct && !!opt.form;
  const hd0 = hdOf(rec);   // 要在改 rec.w 之前算
  rec.hd = !correct && !formMiss && !opt.again ? Math.min(HD_MAX, hd0 + (mode === 'fill' || mode === 'kana' ? 2 : 1)) : hd0;
  if (formMiss) rec.w.form = 1;
  else if (!correct) rec.w[mode] = 1;
  else if (w === 1 && (mode !== 'fill' || source === 'wrong')) rec.w[mode] = 2;
  if (!rec.w[mode]) delete rec.w[mode];
  if (correct && source === 'form' && !opt.again) { if (rec.w.form === 1) rec.w.form = 2; else delete rec.w.form; }
  if (source === 'review') { rec.rv = rec.rv || {}; rec.rv[mode] = now; }   // 上次在錯題複習出現的時間，用來輪流抽
  if (source === 'due') rec.dd = today;                                    // 今天做過到期複習（算每日上限）

  const learn = () => { rec.s = 'learned'; setSb(rec, SRS[0]); rec.due = addDays(today, SRS[0]); };
  const next = () => { rec.due = addDays(today, spread(Math.max(1, Math.round(rec.sb)))); };
  // 到期複習答對：延長（想很久的不延長），難度減一點
  const up = slow => { setSb(rec, slow ? sbOf(rec) : sbRight(rec, today)); next(); if (!slow && !opt.again) rec.hd = Math.max(0, rec.hd - 1); };
  const reset = () => { if (opt.again) return; setSb(rec, sbWrong(rec, today)); next(); };
  // 學會的字在單選、聽寫答錯：可能快忘了，下次複習提早一半
  if (!correct && (mode === 'mc' || mode === 'dict') && rec.s === 'learned' && !opt.again && rec.due > today) rec.due = addDays(today, Math.ceil(daysBetween(today, rec.due) / 2));

  if (mode === 'fill') {
    if (correct) {
      if (rec.s === 'learned') {
        if (source === 'due' && rec.due && rec.due <= today) up(opt.slow);
      } else if (rec.s !== 'excluded') learn();
    } else if (rec.s === 'learned') {
      // 變化錯了＝字還記得：不降級；到期複習的明天再考一次
      if (!formMiss) reset(); else if (source === 'due' && !opt.again) rec.due = addDays(today, 1);
    }
  }
  if (mode === 'kana') {
    if (correct) {
      rec.st = (rec.st || 0) + 1;
      if (rec.s === 'learned') {
        if (source === 'due' && rec.due && rec.due <= today) up(false);
      } else if (rec.st >= 2 || source === 'review') learn();
    } else {
      rec.st = 0;
      if (rec.s === 'learned') reset();
    }
  }
  return rec;
}

// ---- 想太久 ----
// 填空從題目出現到開始打字超過 SLOW_MS 算想很久（打字時間不算）；超過 SLOW_MAX 多半是去做別的事，不算
const SLOW_MS = 10000, SLOW_MAX = 90000;
const isSlow = (ms, away) => !away && ms >= SLOW_MS && ms <= SLOW_MAX;

// ---- 今天要做的到期複習 ----
// 做不完時誰先：看「晚了幾天」佔原本間隔的比例。剛學的字（間隔 1 天）晚一天就快忘光，間隔 60 天的字晚一天幾乎沒差，
// 所以剛學的先出；間隔長的晚太久，比例變大後也會輪到，不會永遠排不到。同分時到期早的先出
function dueUrgency(rec, today) {
  const late = Math.max(0, daysBetween(rec.due, today));
  return (late + 1) / sbOf(rec) * (1 + 0.05 * hdOf(rec));   // 一樣急的話，常錯的先
}
function sortDue(list, getRec, today) {
  return list.map(w => { const r = getRec(w.id); return { w, u: dueUrgency(r, today), due: r.due }; })
    .sort((a, b) => b.u - a.u || (a.due < b.due ? -1 : a.due > b.due ? 1 : 0)).map(x => x.w);
}

// ---- 出題：先錯題，再來是學會的字裡最可能忘記的、待考的字裡作答次數少的，同分隨機；選好再打亂 ----
// randomOnly（錯題複習）：越久沒出現、錯越多次的越先抽
function pickRound(items, getRec, mode, size, randomOnly) {
  if (randomOnly) {
    const now = Date.now(), wait = new Map(items.map(it => { const r = getRec(it.id) || {}; return [it, (now - ((r.rv || {})[mode] || 0)) * (1 + 0.3 * hdOf(r))]; }));
    return shuffle(shuffle(items).sort((a, b) => wait.get(b) - wait.get(a)).slice(0, size));
  }
  const t = today();
  const scored = items.map(it => { const r = getRec(it.id) || blankRec(); return { it, wrong: (r.w && r.w[mode]) ? 0 : 1, n: r.s === 'learned' && r.due ? 3 + 10 * recallNow(r, t) + Math.random() * 0.3 : Math.min(r.n || 0, 20), rnd: Math.random() }; });
  scored.sort((a, b) => a.wrong - b.wrong || a.n - b.n || a.rnd - b.rnd);
  return shuffle(scored.slice(0, size).map(x => x.it));
}

// ---- 答錯的字，同一輪隔幾題再考 ----
// 答錯後插到 3～5 題之後（剩下的題目不夠就排最後），直到答對為止；同一個字一輪最多再考 REDO_MAX 次，免得卡住。
// R.first：這一輪原本幾題（成績用第一次作答算）；R.redo[id]：答錯幾次
const REDO_MAX = 3;
const isRedo = (R, id) => !!(R.redo && R.redo[id]);
function redoLater(R, item) {
  R.first = R.first || R.queue.length;
  R.redo = R.redo || {};
  const n = R.redo[item.id] = (R.redo[item.id] || 0) + 1;
  if (n > REDO_MAX) return false;
  R.queue.splice(Math.min(R.idx + 4 + Math.floor(Math.random() * 3), R.queue.length), 0, item);
  return true;
}

// ---- 單選的錯誤選項：挑容易搞混的 ----
// 兩個寫法有多像（0～1）：改幾個字母會變成對方
function likeness(a, b) {
  if (!a || !b) return 0;
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let prev = row[0]; row[0] = i;
    for (let j = 1; j <= b.length; j++) { const t = row[j]; row[j] = Math.min(t + 1, row[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1)); prev = t; }
  }
  return 1 - row[b.length] / Math.max(a.length, b.length);
}
const KANJI = /[\u3400-\u9fff々]/;
// 回傳最多 max 個「最容易和 target 搞混」的字：以前選錯過的（rec.cf）優先，再來是長得像或讀音像的；學過的字加一點分。
// forms(w)：拿來比的寫法（日文：漢字和假名；其他語言：去掉重音的字）；usable(w)：可以當選項（意思不能相同或包含）
const HARD_MIN = 0.5;
function hardOptions(target, words, getRec, { forms, usable, max = 2 }) {
  const cf = (getRec(target.id) || {}).cf || [], tf = forms(target);
  const seen = w => { const s = (getRec(w.id) || {}).s; return s === 'queued' || s === 'learned'; };
  const out = cf.map(id => words.find(w => w.id === id)).filter(w => w && w.id !== target.id && usable(w));
  const scored = [];
  for (const w of words) {
    if (w.id === target.id || w.pg !== target.pg || cf.includes(w.id)) continue;
    const f = forms(w);
    let s = 0;
    tf.forEach((x, i) => { s = Math.max(s, likeness(x, f[i])); });
    if (s < 0.6 && [...tf[0]].some(c => KANJI.test(c) && f[0].includes(c))) s = 0.6;   // 有一樣的漢字
    if (s >= HARD_MIN && usable(w)) scored.push({ w, s: s + (seen(w) ? 0.2 : 0) + Math.random() * 0.25 });
  }
  scored.sort((a, b) => b.s - a.s);
  return out.concat(scored.map(x => x.w)).slice(0, max);
}
// 一個意思包含另一個（讀／讀完、開／打開）：當選項會模稜兩可
const meaningOverlap = (A, B) => A.some(x => B.some(y => x.includes(y) || y.includes(x)));

// 「錯題・全部」混著單選錯和填空錯的字：不能照某一種模式排優先（另一種會一直抽不到），整堆隨機抽
function pickMixed(items, size) { return shuffle(shuffle(items.slice()).slice(0, size)); }

// ---- 合併兩份進度（每個字留修改時間比較新的那筆；每日題數見 sync.js 的 SyncDays）----
function mergeState(a, b) {
  const out = { items: {}, days: {} };
  const ia = (a && a.items) || {}, ib = (b && b.items) || {};
  for (const id of new Set([...Object.keys(ia), ...Object.keys(ib)])) {
    const x = ia[id], y = ib[id];
    out.items[id] = !x ? y : !y ? x : ((y.t || 0) > (x.t || 0) ? y : x);
  }
  return SyncDays.merge(out, a, b);   // 每日題數：各裝置加總（sync.js）
}

// ---- 精簡備份碼 ----
// 格式：N5.<最近7天題數>~<紀錄;紀錄;...>，日文頁和語言頁同一種格式，同一串碼兩邊都能匯入（各自只取自己的字）
// 每筆紀錄：<4碼代號><狀態>,<作答次數>,<錯題>,<等級>,<到期日>,<連對>,<修改時間>,<開始學>,<能記幾天×10>,<難度+1>（尾端空欄省略，數字用 36 進位）
const PACK_EPOCH = Date.UTC(2026, 0, 1);
const ST2C = { new: 'n', queued: 'q', learned: 'l', excluded: 'x' }, C2ST = { n: 'new', q: 'queued', l: 'learned', x: 'excluded' };
function shortKey(id) {
  let h = 0x811c9dc5;
  for (const ch of id) { h ^= ch.codePointAt(0); h = Math.imul(h, 0x01000193) >>> 0; }
  return (h % 1679616).toString(36).padStart(4, '0');
}
function dayNum(d) { const [y, m, dd] = d.split('-').map(Number); return Math.round((Date.UTC(y, m - 1, dd) - PACK_EPOCH) / 864e5); }
function numDay(n) { const d = new Date(PACK_EPOCH + n * 864e5); return d.getUTCFullYear() + '-' + String(d.getUTCMonth() + 1).padStart(2, '0') + '-' + String(d.getUTCDate()).padStart(2, '0'); }
function packState(st, todayStr) {
  const b36 = n => (n ? Math.max(0, Math.round(n)).toString(36) : '');
  const days = Object.keys(st.days || {}).filter(d => d > addDays(todayStr, -7) && st.days[d] > 0).sort()
    .map(d => b36(dayNum(d)) + ':' + b36(st.days[d])).join(',');
  const recs = [];
  for (const id in st.items || {}) {
    const r = st.items[id]; if (!r) continue;
    const w = r.w || {};
    const blank = (r.s || 'new') === 'new' && !r.n && !w.mc && !w.fill && !w.kana && !w.dict && !w.form;
    if (blank && !r.t) continue;
    const wc = (w.mc || 0) + 3 * (w.fill || 0) + 9 * (w.kana || 0) + 27 * (w.dict || 0) + 81 * (w.form || 0);   // 後來加的放最高位，舊的備份碼照樣能讀
    const f = [b36(r.n), wc ? wc.toString(36) : '', b36(r.lv), r.due ? b36(dayNum(r.due) + 1) : '', b36(r.st), b36((r.t || 0) - PACK_EPOCH > 0 ? ((r.t - PACK_EPOCH) / 6e4) : 0), b36((r.q || 0) - PACK_EPOCH > 0 ? ((r.q - PACK_EPOCH) / 6e4) : 0), b36((r.sb || 0) * 10), r.hd != null ? b36(r.hd + 1) : ''];
    while (f.length && f[f.length - 1] === '') f.pop();
    recs.push(shortKey(id) + (ST2C[r.s] || 'n') + f.join(','));
  }
  return 'N5.' + days + '~' + recs.join(';');
}
function unpackState(code, allIds) {
  code = String(code).replace(/\s+/g, '');
  const m = code.match(/^N5\.([^~]*)~(.*)$/);
  if (!m) return null;
  const byKey = {}; for (const id of allIds) byKey[shortKey(id)] = id;
  const p = x => (x ? parseInt(x, 36) : 0);
  const days = {};
  if (m[1]) for (const part of m[1].split(',')) { const [d, n] = part.split(':'); days[numDay(p(d))] = p(n); }
  const items = {}; let unknown = 0;
  if (m[2]) for (const rec of m[2].split(';')) {
    const id = byKey[rec.slice(0, 4)];
    if (!id || !C2ST[rec[4]]) { unknown++; continue; }
    const [n, wc, lv, due, st, t, q, sb, hd] = rec.slice(5).split(',');
    const wv = p(wc), w = {};
    if (wv % 3) w.mc = wv % 3; if (Math.floor(wv / 3) % 3) w.fill = Math.floor(wv / 3) % 3; if (Math.floor(wv / 9) % 3) w.kana = Math.floor(wv / 9) % 3; if (Math.floor(wv / 27) % 3) w.dict = Math.floor(wv / 27) % 3; if (Math.floor(wv / 81) % 3) w.form = Math.floor(wv / 81) % 3;
    items[id] = { s: C2ST[rec[4]], n: p(n), w, lv: p(lv), due: due ? numDay(p(due) - 1) : '', st: p(st), t: t ? PACK_EPOCH + p(t) * 6e4 : 0 };
    if (q) items[id].q = PACK_EPOCH + p(q) * 6e4;
    if (sb) items[id].sb = p(sb) / 10;
    if (hd) items[id].hd = p(hd) - 1;
  }
  return { items, days, unknown };
}
// 備份碼太長時用 deflate 壓縮成 N5Z.…（瀏覽器不支援就用原本的碼）
async function zipCode(code) {
  try {
    if (typeof CompressionStream === 'undefined') return code;
    const buf = await new Response(new Blob([code]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer();
    let bin = ''; const u8 = new Uint8Array(buf);
    for (let i = 0; i < u8.length; i++) bin += String.fromCharCode(u8[i]);
    const z = 'N5Z.' + btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    return z.length < code.length ? z : code;
  } catch (e) { return code; }
}
async function unzipCode(z) {
  if (typeof DecompressionStream === 'undefined') throw new Error('nozip');
  let b = z.slice(4).replace(/-/g, '+').replace(/_/g, '/'); while (b.length % 4) b += '=';
  const bin = atob(b), u8 = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
  return await new Response(new Blob([u8]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text();
}
