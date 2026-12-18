// 공부 기록 앱 — 기록은 이 기기의 저장 공간(localStorage)에만 저장하고, 네트워크로는 아무것도 보내지 않아요.
{
const $ = id => document.getElementById(id);
const KEY = 'study-log.v1';
const PAL = ['#ff5a36','#f5a524','#12a594','#2d9cdb','#7b61ff','#e8508f','#5b6475','#8ac926'];
const GRAY = '#9aa1b2';
const PLAY = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4.5v15l13-7.5z" fill="currentColor"/></svg>';
const STOP = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor"/></svg>';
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
const okS = x => x && typeof x.a === 'number' && typeof x.b === 'number' && x.b > x.a && x.b - x.a <= 864e5 + 1000
  && typeof x.d === 'string' && /^\d{4}-\d\d-\d\d$/.test(x.d) && typeof x.sub === 'string';

/* 저장 */
function blank() { return { v: 1, goal: 6, run: null, subs: {}, months: {}, bak: 0 }; }
function norm(o) {
  const out = blank();
  if (!o || typeof o !== 'object') return out;
  if (typeof o.goal === 'number' && o.goal > 0 && o.goal <= 24) out.goal = o.goal;
  if (o.run && typeof o.run.a === 'number' && typeof o.run.sub === 'string') out.run = { sub: o.run.sub, a: o.run.a };
  if (o.subs && typeof o.subs === 'object') for (const [id, s] of Object.entries(o.subs)) {
    if (s && typeof s === 'object') out.subs[String(id)] = { name: String(s.name || '과목').slice(0, 20), color: col(s.color), order: Number(s.order) || 0, gone: !!s.gone };
  }
  if (o.months && typeof o.months === 'object') for (const [k, arr] of Object.entries(o.months)) {
    if (!/^\d{4}-\d\d$/.test(k) || !Array.isArray(arr)) continue;
    const list = arr.filter(okS).map(x => { const y = { i: String(x.i || rid()), sub: x.sub, d: x.d, a: x.a, b: x.b }; if (x.m) y.m = 1; return y; });
    if (list.length) out.months[k] = list;
  }
  if (typeof o.bak === 'number') out.bak = o.bak;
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

/* 합계 */
let totals = {}, bySub = {};
function compute() {
  totals = {}; bySub = {};
  for (const list of Object.values(S.months)) for (const x of list) {
    const sec = (x.b - x.a) / 1000;
    totals[x.d] = (totals[x.d] || 0) + sec;
    const o = bySub[x.d] || (bySub[x.d] = {}); o[x.sub] = (o[x.sub] || 0) + sec;
  }
}
function runPart(day) {
  if (!S.run) return 0;
  const a = Math.max(S.run.a, d0(day)), b = Math.min(Date.now(), nextDay(d0(day)));
  return Math.max(0, (b - a) / 1000);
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

/* 화면 */
let sel = ds(Date.now()), view = mk(sel), lastDay = sel, editing = false;
const dateText = () => { const d = new Date(); return (d.getMonth() + 1) + '월 ' + d.getDate() + '일 ' + WD[d.getDay()] + '요일'; };
function renderHero() {
  const today = ds(Date.now()), t = dayTot(today);
  $('total').textContent = hms(t);
  const pct = Math.min(100, Math.round(t / (S.goal * 3600) * 100));
  $('goalTxt').textContent = '하루 목표 ' + S.goal + '시간 · ' + pct + '%';
  $('goalBar').style.width = pct + '%';
  const n = streak();
  let h = S.run ? '<span class="pulse"></span><span>' + esc(subName(S.run.sub)) + ' 공부 중 · ' + clock(S.run.a) + '부터</span>'
    : '<span>과목의 시작 버튼을 누르면 시간이 쌓여요</span>';
  if (n > 0) h += '<span class="streak">연속 ' + n + '일째</span>';
  $('now').innerHTML = h;
}
function renderSubs() {
  const L = activeSubs(), today = ds(Date.now()), box = $('subs');
  $('empty').hidden = L.length > 0;
  $('editBtn').hidden = !L.length;
  $('editBtn').textContent = editing ? '완료' : '편집';
  if (editing && box.contains(document.activeElement) && document.activeElement.tagName === 'INPUT') return;
  box.innerHTML = L.map(([id, s]) => {
    const run = S.run && S.run.sub === id;
    if (editing) return '<li class="sub" data-id="' + esc(id) + '"><button type="button" class="sw" data-act="col" style="background:' + col(s.color) + '" aria-label="색 바꾸기"></button><input class="field rn" data-act="rn" value="' + esc(s.name) + '" maxlength="20" aria-label="과목 이름"><button type="button" class="del" data-act="del">삭제</button></li>';
    return '<li class="sub' + (run ? ' run' : '') + '" data-id="' + esc(id) + '"><span class="dot" style="background:' + col(s.color) + '"></span><span class="nm">' + esc(s.name) + '</span><span class="tm" data-tm="' + esc(id) + '">' + hms(daySub(today, id)) + '</span><button type="button" class="play" data-act="play" aria-label="' + esc(s.name) + (run ? ' 멈추기' : ' 시작') + '">' + (run ? STOP : PLAY) + '</button></li>';
  }).join('');
  const m = $('mSub'), cur = m.value;
  m.innerHTML = L.map(([id, s]) => '<option value="' + esc(id) + '">' + esc(s.name) + '</option>').join('');
  if (cur && S.subs[cur] && !S.subs[cur].gone) m.value = cur;
}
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
  let h = list.map(x => '<li><span class="dot" style="background:' + col(subCol(x.sub)) + '"></span><span>' + esc(subName(x.sub)) + '</span><span class="when">' + (x.m ? '직접 입력' : clock(x.a) + '–' + clock(x.b)) + '</span><span class="dur">' + hm((x.b - x.a) / 1000) + '</span><button type="button" class="x" data-i="' + esc(x.i) + '" aria-label="이 기록 삭제">×</button></li>').join('');
  if (S.run && runPart(sel) > 0) h += '<li><span class="dot" style="background:var(--hot)"></span><span>' + esc(subName(S.run.sub)) + '</span><span class="when">' + clock(Math.max(S.run.a, d0(sel))) + '– 진행 중</span><span class="dur" id="liveDur">' + hm(runPart(sel)) + '</span></li>';
  $('sessions').innerHTML = h || '<li class="none">이 날은 아직 기록이 없어요.</li>';
  $('mAdd').disabled = !activeSubs().length;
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
function renderBak() { $('lastBak').textContent = S.bak ? dlabel(ds(S.bak)) : '없음'; }
function renderAll() { renderHero(); renderSubs(); renderCal(); renderDay(); renderMonth(); renderBak(); }

function tick() {
  const today = ds(Date.now());
  if (today !== lastDay) {
    if (sel === lastDay) sel = today;
    if (view === mk(lastDay)) view = mk(today);
    lastDay = today; $('date').textContent = dateText(); renderAll(); return;
  }
  renderHero();
  if (!S.run) return;
  const el = document.querySelector('[data-tm="' + CSS.escape(S.run.sub) + '"]');
  if (el) el.textContent = hms(daySub(today, S.run.sub));
  const c = document.querySelector('#days button[data-d="' + today + '"]');
  if (c) { const t = dayTot(today); c.dataset.l = lvl(t); c.querySelector('em').textContent = t >= 60 ? hm(t) : ''; }
  if (sel === today) { $('dayTotal').textContent = hm(dayTot(today)); const l = $('liveDur'); if (l) l.textContent = hm(runPart(today)); }
}

/* 동작 */
function stop() {
  const r = S.run; if (!r) return;
  const now = Date.now(); S.run = null;
  if (now - r.a >= 10000) { // 10초보다 짧으면 실수로 누른 것으로 보고 남기지 않아요
    let cur = r.a;
    while (cur < now) {
      const e = Math.min(now, nextDay(cur)), d = ds(cur);
      (S.months[mk(d)] || (S.months[mk(d)] = [])).push({ i: rid(), sub: r.sub, d, a: cur, b: e });
      cur = e;
    }
  }
}
function start(id) { if (S.run) stop(); S.run = { sub: id, a: Date.now() }; }
function commit() { persist(); compute(); renderAll(); }
function addSub(name, color) {
  name = name.trim().slice(0, 20); if (!name) return;
  const id = rid(), order = Math.max(0, ...Object.values(S.subs).map(s => s.order)) + 1;
  S.subs[id] = { name, color: col(color), order, gone: false };
  const used = new Set(activeSubs().map(([, s]) => s.color)), nx = PAL.findIndex(c => !used.has(c));
  $('c' + (nx < 0 ? activeSubs().length % PAL.length : nx)).checked = true;
  commit();
}
let tt;
function toast(msg, fn, label, ms) {
  $('tmsg').textContent = msg;
  $('tbtn').hidden = !fn; $('tbtn').textContent = label || '되돌리기';
  $('tbtn').onclick = () => { $('toast').hidden = true; if (fn) fn(); };
  $('toast').hidden = false;
  clearTimeout(tt); tt = setTimeout(() => { $('toast').hidden = true; }, ms || 6000);
}

$('subs').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  const id = b.closest('li').dataset.id, s = S.subs[id]; if (!s) return;
  const a = b.dataset.act;
  if (a === 'play') { if (S.run && S.run.sub === id) stop(); else start(id); commit(); }
  else if (a === 'col') { s.color = PAL[(PAL.indexOf(s.color) + 1) % PAL.length]; b.style.background = s.color; persist(); renderDay(); renderMonth(); }
  else if (a === 'del') {
    if (!b.classList.contains('sure')) {
      b.classList.add('sure'); b.textContent = '정말 삭제';
      setTimeout(() => { if (b.isConnected) { b.classList.remove('sure'); b.textContent = '삭제'; } }, 4000);
      return;
    }
    if (S.run && S.run.sub === id) stop();
    s.gone = true; commit();
    toast('‘' + s.name + '’ 과목을 지웠어요. 지난 기록은 남아 있어요.', () => { s.gone = false; commit(); });
  }
});
$('subs').addEventListener('change', e => {
  const i = e.target; if (i.dataset.act !== 'rn') return;
  const s = S.subs[i.closest('li').dataset.id], v = i.value.trim().slice(0, 20);
  if (!s) return; if (!v) { i.value = s.name; return; }
  if (v !== s.name) { s.name = v; persist(); renderDay(); renderMonth(); }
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
$('days').addEventListener('click', e => {
  const b = e.target.closest('button[data-d]'); if (!b || b.disabled) return;
  sel = b.dataset.d; renderCal(); renderDay();
});
$('prev').addEventListener('click', () => { const [y, m] = view.split('-').map(Number); view = mk(ds(new Date(y, m - 2, 1).getTime())); renderCal(); renderMonth(); });
$('next').addEventListener('click', () => { const [y, m] = view.split('-').map(Number); view = mk(ds(new Date(y, m, 1).getTime())); renderCal(); renderMonth(); });
$('sessions').addEventListener('click', e => {
  const b = e.target.closest('button.x'); if (!b) return;
  const k = mk(sel), list = S.months[k]; if (!list) return;
  const x = list.find(s => s.i === b.dataset.i); if (!x) return;
  S.months[k] = list.filter(s => s !== x); if (!S.months[k].length) delete S.months[k];
  commit();
  toast(subName(x.sub) + ' ' + kor((x.b - x.a) / 1000) + ' 기록을 지웠어요.', () => { (S.months[k] || (S.months[k] = [])).push(x); commit(); });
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
$('goalBtn').addEventListener('click', () => { const f = $('goalForm'); f.classList.toggle('on'); if (f.classList.contains('on')) { $('goalIn').value = S.goal; $('goalIn').focus(); } });
$('goalForm').addEventListener('submit', e => {
  e.preventDefault();
  const v = Math.round(Number($('goalIn').value) * 2) / 2;
  if (!(v > 0 && v <= 24)) return;
  S.goal = v; persist(); $('goalForm').classList.remove('on'); renderHero();
});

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
const shareFile = () => new File([bakText()], bakName('txt'), { type: 'text/plain' });
try { $('shareBtn').hidden = !(navigator.canShare && navigator.canShare({ files: [new File(['{}'], 't.txt', { type: 'text/plain' })] })); } catch (e) { $('shareBtn').hidden = true; }
$('shareBtn').addEventListener('click', async () => {
  try { await navigator.share({ files: [shareFile()], title: '공부 기록 백업' }); markBak(); }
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
addEventListener('storage', e => { if (e.key === KEY) { load(); compute(); renderAll(); } });
document.addEventListener('visibilitychange', () => { if (!document.hidden) tick(); });
load(); compute();
$('date').textContent = dateText();
renderAll();
setInterval(tick, 1000);
}
