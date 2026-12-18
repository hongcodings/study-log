// 공부 기록 앱 v1.1 — 기록은 이 기기의 저장 공간(localStorage)에만 저장하고, 네트워크로는 아무것도 보내지 않아요.
{
const $ = id => document.getElementById(id);
const KEY = 'study-log.v1';
const PAL = ['#ff5a36','#f5a524','#12a594','#2d9cdb','#7b61ff','#e8508f','#5b6475','#8ac926'];
const GRAY = '#9aa1b2';
const PRESETS = ['국어','영어','수학','사회','과학','한국사'];
const I = {
  play: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z" fill="currentColor"/></svg>',
  pause: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6.5" y="5" width="4" height="14" rx="1.2" fill="currentColor"/><rect x="13.5" y="5" width="4" height="14" rx="1.2" fill="currentColor"/></svg>',
  stop: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor"/></svg>'
};
const WD = ['일','월','화','수','목','금','토'];
const pad = n => String(n).padStart(2, '0');
const ds = t => { const d = new Date(t); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
const mk = d => d.slice(0, 7);
const d0 = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d).getTime(); };
const nextDay = t => { const d = new Date(t); return new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1).getTime(); };
const hms = s => { s = Math.max(0, Math.floor(s)); return Math.floor(s / 3600) + ':' + pad(Math.floor(s % 3600 / 60)) + ':' + pad(s % 60); };
const hm = s => { s = Math.max(0, Math.floor(s)); return Math.floor(s / 3600) + ':' + pad(Math.floor(s % 3600 / 60)); };
const kor = s => { const t = Math.max(0, Math.round(s / 60)), h = Math.floor(t / 60), m = t % 60; return h ? (m ? h + '시간 ' + m + '분' : h + '시간') : m + '분'; };
const clock = t => { const d = new Date(t); return pad(d.getHours()) + ':' + pad(d.getMinutes()); };
const esc = v => String(v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const col = c => PAL.includes(c) ? c : GRAY;
const rid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const dlabel = s => { const t = new Date(d0(s)); return (t.getMonth() + 1) + '월 ' + t.getDate() + '일 (' + WD[t.getDay()] + ')'; };
const mdlabel = s => { const t = new Date(d0(s)); return (t.getMonth() + 1) + '/' + t.getDate(); };
const secOf = x => typeof x.t === 'number' ? x.t : (x.b - x.a) / 1000;
const okS = x => x && typeof x.a === 'number' && typeof x.b === 'number' && x.b > x.a && x.b - x.a <= 864e5 + 1000
  && typeof x.d === 'string' && /^\d{4}-\d\d-\d\d$/.test(x.d) && typeof x.sub === 'string'
  && (x.t === undefined || (typeof x.t === 'number' && x.t > 0 && x.t <= (x.b - x.a) / 1000 + 1));
const okSeg = s => Array.isArray(s) && typeof s[0] === 'number' && typeof s[1] === 'number' && s[1] > s[0];

/* 저장 */
function blank() { return { v: 1, run: null, subs: {}, months: {}, bak: 0, wake: true }; }
function norm(o) {
  const out = blank();
  if (!o || typeof o !== 'object') return out;
  if (o.run && typeof o.run.sub === 'string') {
    const segs = Array.isArray(o.run.segs) ? o.run.segs.filter(okSeg).map(s => [s[0], s[1]]) : [];
    const a = typeof o.run.a === 'number' ? o.run.a : null; // 1.0 버전의 {sub, a} 형식도 그대로 읽어요
    if (a !== null || segs.length) out.run = { sub: o.run.sub, segs, a };
  }
  if (o.subs && typeof o.subs === 'object') for (const [id, s] of Object.entries(o.subs)) {
    if (s && typeof s === 'object') out.subs[String(id)] = { name: String(s.name || '과목').slice(0, 20), color: col(s.color), order: Number(s.order) || 0, gone: !!s.gone };
  }
  if (o.months && typeof o.months === 'object') for (const [k, arr] of Object.entries(o.months)) {
    if (!/^\d{4}-\d\d$/.test(k) || !Array.isArray(arr)) continue;
    const list = arr.filter(okS).map(x => { const y = { i: String(x.i || rid()), sub: x.sub, d: x.d, a: x.a, b: x.b }; if (typeof x.t === 'number') y.t = x.t; if (x.m) y.m = 1; return y; });
    if (list.length) out.months[k] = list;
  }
  if (typeof o.bak === 'number') out.bak = o.bak;
  out.wake = o.wake !== false;
  return out;
}
let S = blank(), canSave = true;
function load() {
  try { const raw = localStorage.getItem(KEY); S = raw ? norm(JSON.parse(raw)) : blank(); }
  catch (e) { S = blank(); note('저장된 기록을 읽지 못했어요.'); }
}
function persist() {
  if (!canSave) return;
  try { localStorage.setItem(KEY, JSON.stringify(S)); }
  catch (e) { note('기록을 저장하지 못했어요. 폰의 저장 공간을 확인해 주세요.'); }
}
function note(t) { $('note').textContent = t; $('note').hidden = !t; }

/* 진행 중인 공부 (일시정지한 구간은 segs에, 지금 도는 구간은 a에) */
const running = () => !!(S.run && S.run.a !== null);
const paused = () => !!(S.run && S.run.a === null);
function sessionSegs(now) { if (!S.run) return []; const s = S.run.segs.slice(); if (S.run.a !== null) s.push([S.run.a, now || Date.now()]); return s; }
const sessionSec = () => sessionSegs().reduce((n, [a, b]) => n + (b - a) / 1000, 0);
function runPart(day) {
  if (!S.run) return 0;
  const lo = d0(day), hi = nextDay(lo); let n = 0;
  for (const [a, b] of sessionSegs()) n += Math.max(0, Math.min(b, hi) - Math.max(a, lo));
  return n / 1000;
}
// 정지: 지나간 시간을 날짜별로 나눠 그 날짜의 기록으로 저장해요
function finish() {
  const r = S.run; if (!r) return null;
  const segs = sessionSegs(); S.run = null;
  const total = segs.reduce((n, [a, b]) => n + (b - a) / 1000, 0);
  if (total < 10) return { r, segs, total, added: [] };
  const byDay = {};
  for (const [a, b] of segs) {
    let cur = a;
    while (cur < b) {
      const e = Math.min(b, nextDay(cur)), d = ds(cur);
      const g = byDay[d] || (byDay[d] = { a: cur, b: e, t: 0 });
      g.a = Math.min(g.a, cur); g.b = Math.max(g.b, e); g.t += (e - cur) / 1000; cur = e;
    }
  }
  const added = [];
  for (const d of Object.keys(byDay).sort()) {
    const g = byDay[d]; if (g.t < 1) continue;
    const rec = { i: rid(), sub: r.sub, d, a: g.a, b: g.b };
    if ((g.b - g.a) / 1000 - g.t > 1) rec.t = Math.round(g.t);
    (S.months[mk(d)] || (S.months[mk(d)] = [])).push(rec); added.push(rec);
  }
  return { r, segs, total, added };
}
function savedWhere(added) {
  const days = [...new Set(added.map(x => x.d))];
  return days.length === 1 && days[0] === ds(Date.now()) ? '오늘' : days.map(dlabel).join(', ');
}

/* 합계 */
let totals = {}, bySub = {};
function compute() {
  totals = {}; bySub = {};
  for (const list of Object.values(S.months)) for (const x of list) {
    const sec = secOf(x);
    totals[x.d] = (totals[x.d] || 0) + sec;
    const o = bySub[x.d] || (bySub[x.d] = {}); o[x.sub] = (o[x.sub] || 0) + sec;
  }
}
const dayTot = d => (totals[d] || 0) + runPart(d);
const daySub = (d, id) => ((bySub[d] && bySub[d][id]) || 0) + (S.run && S.run.sub === id ? runPart(d) : 0);
const subName = id => S.subs[id] ? S.subs[id].name : '삭제된 과목';
const subCol = id => S.subs[id] ? S.subs[id].color : GRAY;
const lvl = s => { const h = s / 3600; return s <= 0 ? 0 : h < 1 ? 1 : h < 3 ? 2 : h < 5 ? 3 : h < 8 ? 4 : 5; };
const activeSubs = () => Object.entries(S.subs).filter(([, s]) => !s.gone).sort((a, b) => a[1].order - b[1].order);
function streak() {
  const d = new Date(d0(ds(Date.now()))); let n = 0;
  if (dayTot(ds(d.getTime())) <= 0) d.setDate(d.getDate() - 1);
  while (dayTot(ds(d.getTime())) > 0) { n++; d.setDate(d.getDate() - 1); }
  return n;
}

/* 화면: 홈 */
let sel = ds(Date.now()), view = mk(sel), lastDay = sel, editing = false, tab = 'home';
const dateText = () => { const d = new Date(); return (d.getMonth() + 1) + '월 ' + d.getDate() + '일 ' + WD[d.getDay()] + '요일'; };
function renderHome() {
  const today = ds(Date.now());
  $('total').textContent = hms(dayTot(today));
  const n = streak(); $('streak').hidden = !n; $('streak').textContent = '연속 ' + n + '일째';
  $('runBar').hidden = !S.run;
  if (S.run) {
    $('rbTxt').textContent = subName(S.run.sub) + (running() ? ' 공부 중' : ' 일시정지');
    $('rbTime').textContent = hms(sessionSec());
    $('runBar').classList.toggle('pz', paused());
  }
  renderSubs();
}
function renderSubs() {
  const L = activeSubs(), today = ds(Date.now()), box = $('subs');
  $('editBtn').textContent = editing ? '완료' : '편집';
  $('editBtn').disabled = !L.length && !editing;
  $('emptyMsg').hidden = L.length > 0;
  const names = new Set(L.map(([, s]) => s.name));
  const left = PRESETS.filter(p => !names.has(p));
  $('presetBox').hidden = !left.length || editing;
  $('chips').innerHTML = left.map(p => '<button type="button">' + esc(p) + '</button>').join('');
  if (!(editing && box.contains(document.activeElement) && document.activeElement.tagName === 'INPUT')) {
    box.innerHTML = L.map(([id, s]) => {
      if (editing) return '<li class="sub edit" data-id="' + esc(id) + '"><button type="button" class="sw" data-act="col" style="background:' + col(s.color) + '" aria-label="색 바꾸기"></button><input class="field rn" data-act="rn" value="' + esc(s.name) + '" maxlength="20" aria-label="과목 이름"><button type="button" class="del" data-act="del">삭제</button></li>';
      const act = S.run && S.run.sub === id, run = act && running();
      return '<li class="sub' + (act ? (run ? ' run' : ' pz') : '') + '" data-id="' + esc(id) + '"><button type="button" class="play" data-act="btn" aria-label="' + esc(s.name) + (run ? ' 일시정지' : act ? ' 계속하기' : ' 시작') + '">' + (run ? I.pause : I.play) + '</button><span class="dot" style="background:' + col(s.color) + '"></span><span class="nm">' + esc(s.name) + '</span><span class="tm" data-tm="' + esc(id) + '">' + hms(daySub(today, id)) + '</span></li>';
    }).join('');
  }
  const m = $('mSub'), cur = m.value;
  m.innerHTML = L.map(([id, s]) => '<option value="' + esc(id) + '">' + esc(s.name) + '</option>').join('');
  if (cur && S.subs[cur] && !S.subs[cur].gone) m.value = cur;
}

/* 화면: 통계 */
function renderCal() {
  const [y, m] = view.split('-').map(Number), today = ds(Date.now());
  $('calTitle').textContent = y + '년 ' + m + '월';
  const first = new Date(y, m - 1, 1).getDay(), n = new Date(y, m, 0).getDate();
  let h = '';
  for (let i = 0; i < first; i++) h += '<span></span>';
  for (let d = 1; d <= n; d++) {
    const k = y + '-' + pad(m) + '-' + pad(d), t = dayTot(k);
    h += '<button type="button" data-d="' + k + '" data-l="' + lvl(t) + '" class="' + (k === today ? 'today ' : '') + (k === sel ? 'sel' : '') + '"' + (k > today ? ' disabled' : '') + ' aria-label="' + m + '월 ' + d + '일 ' + (t > 0 ? kor(t) : '기록 없음') + '"><b>' + d + '</b><em>' + (t >= 60 ? hm(t) : '') + '</em></button>';
  }
  $('days').innerHTML = h;
  $('next').disabled = view >= mk(today);
}
function renderDay() {
  const today = ds(Date.now());
  $('dayTitle').textContent = (sel === today ? '오늘 · ' : '') + dlabel(sel);
  const t = dayTot(sel);
  $('dayTotal').textContent = hm(t);
  const ids = new Set(Object.keys(bySub[sel] || {})); if (S.run && runPart(sel) > 0) ids.add(S.run.sub);
  const rows = [...ids].map(id => [id, daySub(sel, id)]).filter(r => r[1] > 0).sort((a, b) => b[1] - a[1]);
  $('dayBars').innerHTML = rows.map(([id, s]) => '<div class="bl"><span class="nm">' + esc(subName(id)) + '</span><span class="tr"><i style="width:' + (t ? Math.max(2, s / t * 100) : 0).toFixed(1) + '%;background:' + col(subCol(id)) + '"></i></span><span>' + kor(s) + '</span></div>').join('');
  const list = (S.months[mk(sel)] || []).filter(x => x.d === sel).sort((a, b) => a.a - b.a);
  let h = list.map(x => '<li><span class="dot" style="background:' + col(subCol(x.sub)) + '"></span><span>' + esc(subName(x.sub)) + '</span><span class="when">' + (x.m ? '직접 입력' : clock(x.a) + '–' + clock(x.b) + (typeof x.t === 'number' ? ' (일시정지 제외)' : '')) + '</span><span class="dur">' + hm(secOf(x)) + '</span><button type="button" class="x" data-i="' + esc(x.i) + '" aria-label="이 기록 삭제">×</button></li>').join('');
  if (S.run && runPart(sel) > 0) h += '<li><span class="dot" style="background:var(--hot)"></span><span>' + esc(subName(S.run.sub)) + '</span><span class="when">' + (running() ? '진행 중' : '일시정지') + '</span><span class="dur" id="liveDur">' + hm(runPart(sel)) + '</span></li>';
  $('sessions').innerHTML = h || '<li class="none">이 날은 아직 기록이 없어요.</li>';
  $('mAdd').disabled = !activeSubs().length;
}
function weekDays() {
  const t = new Date(d0(sel)); t.setDate(t.getDate() - (t.getDay() + 6) % 7);
  return Array.from({ length: 7 }, (_, i) => { const x = new Date(t); x.setDate(t.getDate() + i); return ds(x.getTime()); });
}
function renderWeek() {
  const days = weekDays(), today = ds(Date.now()), vals = days.map(dayTot);
  const max = Math.max(3600, ...vals), tot = vals.reduce((a, b) => a + b, 0);
  $('wTitle').textContent = days.includes(today) ? '이번 주' : mdlabel(days[0]) + ' – ' + mdlabel(days[6]);
  $('wTot').textContent = hm(tot);
  $('week').innerHTML = days.map((k, i) => {
    const v = vals[i];
    return '<button type="button" data-d="' + k + '"' + (k > today ? ' disabled' : '') + ' class="' + (k === sel ? 'sel' : '') + '" aria-label="' + dlabel(k) + ' ' + (v > 0 ? kor(v) : '기록 없음') + '"><small>' + (v >= 60 ? hm(v) : '') + '</small><span class="bw"><i style="height:' + (v > 0 ? Math.max(3, v / max * 100) : 0).toFixed(1) + '%"></i></span><b>' + '월화수목금토일'[i] + '</b></button>';
  }).join('');
}
function renderMonth() {
  const [y, m] = view.split('-').map(Number), n = new Date(y, m, 0).getDate();
  $('mTitle').textContent = (view === mk(ds(Date.now())) ? '이번 달' : m + '월') + ' 통계';
  let tot = 0, days = 0, best = 0, bestD = ''; const per = {};
  for (let d = 1; d <= n; d++) {
    const k = y + '-' + pad(m) + '-' + pad(d), t = dayTot(k);
    if (t > 0) { tot += t; days++; if (t > best) { best = t; bestD = k; } }
    const o = bySub[k] || {}; for (const id in o) per[id] = (per[id] || 0) + o[id];
    if (S.run && runPart(k) > 0) per[S.run.sub] = (per[S.run.sub] || 0) + runPart(k);
  }
  $('kTot').textContent = hm(tot);
  $('kDays').textContent = days + '일';
  $('kAvg').textContent = days ? hm(tot / days) : '0:00';
  $('kBest').textContent = best ? hm(best) : '–';
  $('kBestD').textContent = best ? dlabel(bestD) : '';
  const rows = Object.entries(per).filter(r => r[1] > 0).sort((a, b) => b[1] - a[1]);
  $('mBars').innerHTML = rows.map(([id, s]) => '<div class="bl"><span class="nm">' + esc(subName(id)) + '</span><span class="tr"><i style="width:' + Math.max(2, s / rows[0][1] * 100).toFixed(1) + '%;background:' + col(subCol(id)) + '"></i></span><span>' + hm(s) + '</span></div>').join('');
}
function renderStats() { renderCal(); renderDay(); renderWeek(); renderMonth(); }
function renderBak() { $('lastBak').textContent = S.bak ? dlabel(ds(S.bak)) : '없음'; }

/* 화면: 타이머 */
function renderTimer() {
  if ($('timer').hidden || !S.run) return;
  $('tName').textContent = subName(S.run.sub);
  $('tDot').style.background = col(subCol(S.run.sub));
  $('tTime').textContent = hms(sessionSec());
  $('tToday').textContent = '오늘 ' + hms(dayTot(ds(Date.now())));
  $('tState').textContent = running() ? '공부 중' : '일시정지';
  $('timer').classList.toggle('paused', paused());
  $('tPause').innerHTML = running() ? I.pause : I.play;
  $('tPause').setAttribute('aria-label', running() ? '일시정지' : '계속하기');
  $('tPauseLab').textContent = running() ? '일시정지' : '계속';
  $('wakeIn').checked = S.wake;
}
function openTimer() {
  if (!S.run) return;
  $('timer').hidden = false; document.body.classList.add('lock');
  if (history.state !== 'timer') history.pushState('timer', '');
  renderTimer(); syncWake();
}
function closeTimer(fromBack) {
  if ($('timer').hidden) return;
  $('timer').hidden = true; document.body.classList.remove('lock'); syncWake();
  if (!fromBack && history.state === 'timer') history.back();
}
addEventListener('popstate', () => closeTimer(true)); // 폰의 뒤로 가기 버튼으로 타이머를 내려요

function renderAll() { renderHome(); renderStats(); renderBak(); renderTimer(); }
function commit() { persist(); compute(); renderAll(); }

/* 화면 켜두기 */
let wl = null;
async function syncWake() {
  const want = S.wake && !$('timer').hidden && running() && document.visibilityState === 'visible';
  try {
    if (want && !wl && navigator.wakeLock) { wl = await navigator.wakeLock.request('screen'); wl.addEventListener('release', () => { wl = null; }); }
    else if (!want && wl) { const w = wl; wl = null; await w.release(); }
  } catch (e) { wl = null; }
}
$('wakeRow').hidden = !('wakeLock' in navigator);
$('tStop').innerHTML = I.stop;

/* 매초 갱신 */
function tick() {
  const today = ds(Date.now());
  if (today !== lastDay) {
    if (sel === lastDay) sel = today;
    if (view === mk(lastDay)) view = mk(today);
    lastDay = today; $('date').textContent = dateText(); renderAll(); return;
  }
  if (!running()) return;
  $('total').textContent = hms(dayTot(today));
  $('rbTime').textContent = hms(sessionSec());
  const el = document.querySelector('[data-tm="' + CSS.escape(S.run.sub) + '"]');
  if (el) el.textContent = hms(daySub(today, S.run.sub));
  renderTimer();
  if (tab === 'stats') {
    if (sel === today) { $('dayTotal').textContent = hm(dayTot(today)); const l = $('liveDur'); if (l) l.textContent = hm(runPart(today)); }
    if (new Date().getSeconds() === 0) renderStats();
  }
}

/* 동작 */
let tt;
function toast(msg, fn, label, ms) {
  $('tmsg').textContent = msg;
  $('tbtn').hidden = !fn; $('tbtn').textContent = label || '되돌리기';
  $('tbtn').onclick = () => { $('toast').hidden = true; if (fn) fn(); };
  $('toast').hidden = false;
  clearTimeout(tt); tt = setTimeout(() => { $('toast').hidden = true; }, ms || 6000);
}
function undoFinish(res) {
  return () => {
    for (const x of res.added) { const k = mk(x.d); S.months[k] = (S.months[k] || []).filter(y => y !== x); if (!S.months[k].length) delete S.months[k]; }
    if (S.run && S.run.sub !== res.r.sub) finish(); // 그사이 시작한 다른 공부는 먼저 저장해요
    S.run = { sub: res.r.sub, segs: res.segs, a: null };
    commit(); openTimer();
  };
}
function startSub(id) {
  let msg = '';
  if (S.run && S.run.sub !== id) {
    const res = finish();
    if (res && res.added.length) msg = subName(res.r.sub) + ' ' + kor(res.total) + ' 저장 · ' + S.subs[id].name + ' 시작';
  }
  if (!S.run) S.run = { sub: id, segs: [], a: Date.now() };
  else if (paused()) S.run.a = Date.now();
  commit(); openTimer();
  if (msg) toast(msg);
}
function pauseResume() {
  if (!S.run) return;
  if (running()) { S.run.segs.push([S.run.a, Date.now()]); S.run.a = null; }
  else S.run.a = Date.now();
  commit(); syncWake();
}
function stopSession() {
  if (!S.run) return;
  const res = finish(); closeTimer(); commit();
  if (!res.added.length) { toast('10초보다 짧아서 저장하지 않았어요.'); return; }
  toast(subName(res.r.sub) + ' ' + kor(res.total) + '을 ' + savedWhere(res.added) + ' 기록으로 저장했어요.', undoFinish(res), '되돌리기', 8000);
}
function addSub(name, color) {
  name = name.trim().slice(0, 20); if (!name) return;
  const id = rid(), order = Math.max(0, ...Object.values(S.subs).map(s => s.order)) + 1;
  S.subs[id] = { name, color: col(color), order, gone: false };
  const used = new Set(activeSubs().map(([, s]) => s.color)), nx = PAL.findIndex(c => !used.has(c));
  $('c' + (nx < 0 ? activeSubs().length % PAL.length : nx)).checked = true;
  commit();
}

$('subs').addEventListener('click', e => {
  const li = e.target.closest('li'); if (!li) return;
  const id = li.dataset.id, s = S.subs[id]; if (!s) return;
  if (editing) {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.act === 'col') { s.color = PAL[(PAL.indexOf(s.color) + 1) % PAL.length]; b.style.background = s.color; persist(); renderStats(); }
    else if (b.dataset.act === 'del') {
      if (!b.classList.contains('sure')) {
        b.classList.add('sure'); b.textContent = '정말 삭제';
        setTimeout(() => { if (b.isConnected) { b.classList.remove('sure'); b.textContent = '삭제'; } }, 4000);
        return;
      }
      if (S.run && S.run.sub === id) finish();
      s.gone = true; commit();
      toast('‘' + s.name + '’ 과목을 지웠어요. 지난 기록은 남아 있어요.', () => { s.gone = false; commit(); });
    }
    return;
  }
  const act = S.run && S.run.sub === id;
  if (act && e.target.closest('button[data-act=btn]')) pauseResume(); // 진행 중인 과목의 버튼: 일시정지 / 계속
  else if (act) openTimer();                                          // 진행 중인 과목의 나머지 부분: 타이머 열기
  else startSub(id);                                                  // 다른 과목: 시작 (진행 중이던 과목은 저장)
});
$('subs').addEventListener('change', e => {
  const i = e.target; if (i.dataset.act !== 'rn') return;
  const s = S.subs[i.closest('li').dataset.id], v = i.value.trim().slice(0, 20);
  if (!s) return; if (!v) { i.value = s.name; return; }
  if (v !== s.name) { s.name = v; persist(); renderStats(); }
});
$('editBtn').addEventListener('click', () => { editing = !editing; if (document.activeElement) document.activeElement.blur(); renderSubs(); });
$('addForm').addEventListener('submit', e => {
  e.preventDefault();
  const c = document.querySelector('input[name=col]:checked');
  addSub($('newName').value, c ? c.value : PAL[0]); $('newName').value = '';
});
$('chips').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  const used = new Set(activeSubs().map(([, s]) => s.color));
  addSub(b.textContent, PAL.find(c => !used.has(c)) || PAL[0]);
});
$('runBar').addEventListener('click', openTimer);
$('tClose').addEventListener('click', () => closeTimer());
$('tPause').addEventListener('click', pauseResume);
$('tStop').addEventListener('click', stopSession);
$('wakeIn').addEventListener('change', () => { S.wake = $('wakeIn').checked; persist(); syncWake(); });

$('days').addEventListener('click', e => {
  const b = e.target.closest('button[data-d]'); if (!b || b.disabled) return;
  sel = b.dataset.d; renderCal(); renderDay(); renderWeek();
});
$('week').addEventListener('click', e => {
  const b = e.target.closest('button[data-d]'); if (!b || b.disabled) return;
  sel = b.dataset.d; view = mk(sel); renderStats();
});
$('prev').addEventListener('click', () => { const [y, m] = view.split('-').map(Number); view = mk(ds(new Date(y, m - 2, 1).getTime())); renderCal(); renderMonth(); });
$('next').addEventListener('click', () => { const [y, m] = view.split('-').map(Number); view = mk(ds(new Date(y, m, 1).getTime())); renderCal(); renderMonth(); });
$('sessions').addEventListener('click', e => {
  const b = e.target.closest('button.x'); if (!b) return;
  const k = mk(sel), list = S.months[k]; if (!list) return;
  const x = list.find(s => s.i === b.dataset.i); if (!x) return;
  S.months[k] = list.filter(s => s !== x); if (!S.months[k].length) delete S.months[k];
  commit();
  toast(subName(x.sub) + ' ' + kor(secOf(x)) + ' 기록을 지웠어요.', () => { (S.months[k] || (S.months[k] = [])).push(x); commit(); });
});
$('manual').addEventListener('submit', e => {
  e.preventDefault();
  const id = $('mSub').value, h = Number($('mH').value) || 0, mi = Number($('mM').value) || 0, dur = h * 3600 + mi * 60;
  const err = t => { $('mErr').textContent = t; $('mErr').hidden = !t; };
  if (!S.subs[id]) return err('과목을 먼저 골라 주세요.');
  if (h < 0 || mi < 0 || mi > 59) return err('시간과 분을 다시 확인해 주세요.');
  if (dur <= 0) return err('시간이나 분을 입력해 주세요.');
  if (dur > 86400) return err('한 번에 24시간까지 넣을 수 있어요.');
  err('');
  const a = d0(sel) + 1;
  (S.months[mk(sel)] || (S.months[mk(sel)] = [])).push({ i: rid(), sub: id, d: sel, a, b: a + dur * 1000, m: 1 });
  $('mH').value = ''; $('mM').value = ''; commit();
});

/* 하단 메뉴 */
function setTab(t) {
  tab = t;
  for (const v of ['home', 'stats', 'set']) $('v-' + v).hidden = v !== t;
  document.querySelectorAll('.tabs button').forEach(b => b.setAttribute('aria-current', b.dataset.tab === t ? 'page' : 'false'));
  if (t === 'stats') renderStats();
  scrollTo(0, 0);
}
document.querySelector('.tabs').addEventListener('click', e => { const b = e.target.closest('button[data-tab]'); if (b) setTab(b.dataset.tab); });

/* 백업 */
const bakName = ext => '공부기록-백업-' + ds(Date.now()) + '.' + ext;
const bakText = () => { const data = Object.assign({}, S); delete data.bak; return JSON.stringify({ app: 'study-log', v: 1, exported: new Date().toISOString(), data }); };
function markBak() { S.bak = Date.now(); persist(); renderBak(); }
$('expBtn').addEventListener('click', () => {
  const url = URL.createObjectURL(new Blob([bakText()], { type: 'application/json' }));
  const a = document.createElement('a'); a.href = url; a.download = bakName('json');
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 5000);
  markBak(); toast('백업 파일을 만들었어요. 다운로드 폴더에 저장돼요.');
});
try { $('shareBtn').hidden = !(navigator.canShare && navigator.canShare({ files: [new File(['{}'], 't.txt', { type: 'text/plain' })] })); } catch (e) { $('shareBtn').hidden = true; }
$('shareBtn').addEventListener('click', async () => {
  try { await navigator.share({ files: [new File([bakText()], bakName('txt'), { type: 'text/plain' })], title: '공부 기록 백업' }); markBak(); }
  catch (e) { if (!e || e.name !== 'AbortError') toast('보내지 못했어요. ‘백업 파일 만들기’를 써 주세요.'); }
});
let incoming = null;
$('impIn').addEventListener('change', async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  if (f.size > 5e6) return toast('파일이 너무 커요.');
  let o; try { o = JSON.parse(await f.text()); } catch (_) { return toast('백업 파일을 읽지 못했어요.'); }
  if (!o || o.app !== 'study-log' || !o.data) return toast('공부 기록 백업 파일이 아니에요.');
  incoming = norm(o.data);
  const cnt = Object.values(incoming.months).reduce((n, l) => n + l.length, 0);
  const subsN = Object.values(incoming.subs).filter(s => !s.gone).length;
  const when = Date.parse(o.exported);
  $('impMsg').textContent = (isNaN(when) ? '' : dlabel(ds(when)) + '에 만든 ') + '백업: 과목 ' + subsN + '개, 기록 ' + cnt + '개. 불러오면 지금 이 폰의 기록 대신 이 기록으로 바뀌어요.';
  $('impBox').hidden = false;
});
$('impOk').addEventListener('click', () => {
  if (!incoming) return;
  const prev = S; S = Object.assign(incoming, { bak: S.bak }); incoming = null;
  $('impBox').hidden = true; sel = ds(Date.now()); view = mk(sel); commit();
  toast('백업을 불러왔어요.', () => { S = prev; commit(); }, '되돌리기', 10000);
});
$('impNo').addEventListener('click', () => { incoming = null; $('impBox').hidden = true; });

/* 앱 설치와 업데이트 */
let installEv = null;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEv = e; $('installBtn').hidden = false; });
addEventListener('appinstalled', () => { installEv = null; $('installBtn').hidden = true; });
$('installBtn').addEventListener('click', async () => {
  if (!installEv) return;
  installEv.prompt(); try { await installEv.userChoice; } catch (e) {}
  installEv = null; $('installBtn').hidden = true;
});
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  const had = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.register('./sw.js').catch(() => {});
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (had) toast('새 버전이 준비됐어요.', () => location.reload(), '적용', 20000); });
}

/* 시작 */
try { localStorage.setItem('__t', '1'); localStorage.removeItem('__t'); }
catch (e) { canSave = false; note('이 브라우저에서는 기록을 저장할 수 없어요. 시크릿 모드라면 일반 모드로 열어 주세요.'); }
if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
addEventListener('storage', e => { if (e.key === KEY) { load(); compute(); if (!S.run) closeTimer(); renderAll(); } });
document.addEventListener('visibilitychange', () => { if (!document.hidden) tick(); syncWake(); });
load(); compute();
$('date').textContent = dateText();
renderAll();
if (S.run) openTimer();
setInterval(tick, 1000);
}
