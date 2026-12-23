/* ══════════════════════════════════════════════════════════════
   시간가치 플래너 — app.js
   바닐라 JS 단일 파일 앱 (상태 · 계산 · 렌더링 · 이벤트)
   ══════════════════════════════════════════════════════════════ */
(function () {
  'use strict';

  // ───────────────────────── constants ─────────────────────────
  const STORAGE_KEY = 'time-planner-state-v1';
  const APP_VERSION = '1.0.0';
  const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];

  const ACCENTS = {
    cobalt: { name: '코발트', color: '#2A4BFF' },
    violet: { name: '바이올렛', color: '#6B3DFF' },
    coral: { name: '코랄', color: '#FF5636' },
    emerald: { name: '에메랄드', color: '#0B9E6B' },
    sun: { name: '썬플라워', color: '#EE9200' }
  };
  const FONTS = {
    pretendard: { name: '프리텐다드 (기본)', stack: "'Pretendard Variable', Pretendard, system-ui, sans-serif" },
    notosans: { name: '노토 산스 KR', stack: "'Noto Sans KR', system-ui, sans-serif" },
    notoserif: { name: '노토 세리프 KR', stack: "'Noto Serif KR', Georgia, serif" },
    gaegu: { name: '개구 손글씨 (Gaegu)', stack: "'Gaegu', 'Pretendard Variable', cursive" },
    nanumpen: { name: '나눔 펜 스크립트', stack: "'Nanum Pen Script', 'Pretendard Variable', cursive" }
  };
  const NEW_CAT_COLORS = ['#3D5AFE', '#00B26E', '#A855F7', '#0EA5E9', '#94C93D', '#FFB020', '#FF8A3D', '#FF5C5C', '#E11D48', '#C026D3'];

  const SQL_SNIPPET = [
    '-- Supabase 대시보드 → SQL Editor 에서 한 번 실행하세요.',
    'create table if not exists public.planner_state (',
    '  id text primary key,',
    '  state jsonb not null,',
    '  updated_at timestamptz not null default now()',
    ');',
    '',
    'alter table public.planner_state enable row level security;',
    '',
    'create policy "planner_state_anon_all"',
    '  on public.planner_state for all',
    '  to anon',
    '  using (true) with check (true);'
  ].join('\n');

  // ───────────────────────── icons (inline SVG) ─────────────────────────
  const S = 'fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"';
  const I = {
    clock: `<svg class="ico" viewBox="0 0 24 24" ${S}><circle cx="12" cy="12" r="9"/><path d="M12 7.5V12l3.2 2"/></svg>`,
    chevL: `<svg class="ico" viewBox="0 0 24 24" ${S}><path d="M15 5l-7 7 7 7"/></svg>`,
    chevR: `<svg class="ico" viewBox="0 0 24 24" ${S}><path d="M9 5l7 7-7 7"/></svg>`,
    plus: `<svg class="ico" viewBox="0 0 24 24" ${S}><path d="M12 5v14M5 12h14"/></svg>`,
    edit: `<svg class="ico" viewBox="0 0 24 24" ${S}><path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16v4z"/><path d="M13.5 6.5l4 4"/></svg>`,
    trash: `<svg class="ico" viewBox="0 0 24 24" ${S}><path d="M4 7h16M9 7V4.5h6V7M6.5 7l1 13h9l1-13M10 11v5M14 11v5"/></svg>`,
    check: `<svg class="ico" viewBox="0 0 24 24" ${S}><path d="M5 12.5l4.5 4.5L19 7"/></svg>`,
    x: `<svg class="ico" viewBox="0 0 24 24" ${S}><path d="M6 6l12 12M18 6L6 18"/></svg>`,
    sun: `<svg class="ico" viewBox="0 0 24 24" ${S}><circle cx="12" cy="12" r="4"/><path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M18.7 5.3l-1.6 1.6M6.9 17.1l-1.6 1.6"/></svg>`,
    moon: `<svg class="ico" viewBox="0 0 24 24" ${S}><path d="M20 14.5A8.5 8.5 0 0 1 9.5 4 8.5 8.5 0 1 0 20 14.5z"/></svg>`,
    monitor: `<svg class="ico" viewBox="0 0 24 24" ${S}><rect x="3" y="4" width="18" height="12" rx="2.5"/><path d="M8.5 20h7M12 16v4"/></svg>`,
    search: `<svg class="ico" viewBox="0 0 24 24" ${S}><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/></svg>`,
    download: `<svg class="ico" viewBox="0 0 24 24" ${S}><path d="M12 4v11M7.5 11L12 15.5 16.5 11M5 19.5h14"/></svg>`,
    upload: `<svg class="ico" viewBox="0 0 24 24" ${S}><path d="M12 16V5M7.5 9L12 4.5 16.5 9M5 19.5h14"/></svg>`,
    refresh: `<svg class="ico" viewBox="0 0 24 24" ${S}><path d="M20 11a8 8 0 0 0-14.5-4.5L4 8M4 4v4h4M4 13a8 8 0 0 0 14.5 4.5L20 16M20 20v-4h-4"/></svg>`,
    cloud: `<svg class="ico" viewBox="0 0 24 24" ${S}><path d="M7 18a4.5 4.5 0 0 1-.5-9A6 6 0 0 1 18 8.5a4 4 0 0 1 0 9.5H7z"/></svg>`,
    eye: `<svg class="ico" viewBox="0 0 24 24" ${S}><path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="2.8"/></svg>`,
    calendar: `<svg class="ico" viewBox="0 0 24 24" ${S}><rect x="3.5" y="5" width="17" height="15" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4"/></svg>`,
    list: `<svg class="ico" viewBox="0 0 24 24" ${S}><path d="M9 6.5h11M9 12h11M9 17.5h11"/><circle cx="4.5" cy="6.5" r="1.2" fill="currentColor" stroke="none"/><circle cx="4.5" cy="12" r="1.2" fill="currentColor" stroke="none"/><circle cx="4.5" cy="17.5" r="1.2" fill="currentColor" stroke="none"/></svg>`,
    chart: `<svg class="ico" viewBox="0 0 24 24" ${S}><path d="M3.5 20h17M6.5 20v-8M12 20V4.5M17.5 20v-6"/></svg>`,
    sliders: `<svg class="ico" viewBox="0 0 24 24" ${S}><path d="M4 7h8M16 7h4M4 17h4M12 17h8"/><circle cx="14" cy="7" r="2"/><circle cx="10" cy="17" r="2"/></svg>`,
    coin: `<svg class="ico" viewBox="0 0 24 24" ${S}><circle cx="12" cy="12" r="8.5"/><path d="M8.5 8.5l3.5 4 3.5-4M8.5 12.5h7M8.5 15.5h7M12 12.5v5"/></svg>`,
    sparkle: `<svg class="ico" viewBox="0 0 24 24" ${S}><path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/></svg>`,
    arrowRight: `<svg class="ico" viewBox="0 0 24 24" ${S}><path d="M5 12h14M13 6l6 6-6 6"/></svg>`,
    target: `<svg class="ico" viewBox="0 0 24 24" ${S}><circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="3.2"/></svg>`
  };

  // ───────────────────────── utilities ─────────────────────────
  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));
  const pad2 = n => String(n).padStart(2, '0');
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const clone = o => JSON.parse(JSON.stringify(o));

  function uid(prefix) {
    return `${prefix || 'id'}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
  }
  let lastTs = 0;
  function nowTs() {
    const t = Math.max(Date.now(), lastTs + 1);
    lastTs = t;
    return t;
  }

  // date helpers (local time)
  function toDateStr(d) { return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`; }
  function fromDateStr(s) { const p = String(s).split('-').map(Number); return new Date(p[0], (p[1] || 1) - 1, p[2] || 1); }
  function todayStr() { return toDateStr(new Date()); }
  function addDaysStr(s, n) { const d = fromDateStr(s); d.setDate(d.getDate() + n); return toDateStr(d); }
  function daysBetween(a, b) { return Math.round((fromDateStr(b) - fromDateStr(a)) / 86400000); }
  function formatShortDateKo(s) { const d = fromDateStr(s); return `${d.getMonth() + 1}월 ${d.getDate()}일 (${WEEKDAYS[d.getDay()]})`; }
  function formatLongDateKo(s) { const d = fromDateStr(s); return `${d.getFullYear()}년 ${d.getMonth() + 1}월 ${d.getDate()}일 ${WEEKDAYS[d.getDay()]}요일`; }

  // time helpers
  function toMin(hhmm) { const p = String(hhmm || '0:0').split(':').map(Number); return (p[0] || 0) * 60 + (p[1] || 0); }
  function minToHHMM(m) { m = ((m % 1440) + 1440) % 1440; return `${pad2(Math.floor(m / 60))}:${pad2(m % 60)}`; }
  function addMinutes(hhmm, n) { return minToHHMM(toMin(hhmm) + n); }
  function durationMinutes(start, end) {
    let d = toMin(end) - toMin(start);
    if (d < 0) d += 1440;
    return d; // 0 when equal
  }
  function formatDuration(mins) {
    mins = Math.max(0, Math.round(mins));
    const h = Math.floor(mins / 60), m = mins % 60;
    if (h && m) return `${h}시간 ${m}분`;
    if (h) return `${h}시간`;
    return `${m}분`;
  }
  function formatWon(v) {
    v = Math.round(v || 0);
    return `${v > 0 ? '+' : v < 0 ? '-' : ''}${Math.abs(v).toLocaleString('ko-KR')}원`;
  }
  function formatCompactWon(v) {
    v = Math.round(v || 0);
    if (!v) return '0';
    const sign = v > 0 ? '+' : '-', abs = Math.abs(v);
    if (abs >= 10000) {
      const man = abs / 10000;
      const num = man >= 10 ? Math.round(man) : Math.round(man * 10) / 10;
      return `${sign}${num}만`;
    }
    return `${sign}${abs.toLocaleString('ko-KR')}`;
  }
  function valueClass(v) { return v > 0 ? 'pos' : v < 0 ? 'neg' : 'zero'; }
  function formatAgo(ts) {
    if (!ts) return '';
    const diff = Math.max(0, Date.now() - ts);
    const m = Math.floor(diff / 60000);
    if (m < 1) return '방금 전';
    if (m < 60) return `${m}분 전`;
    const h = Math.floor(m / 60);
    if (h < 24) return `${h}시간 전`;
    const d = fromDateStr(toDateStr(new Date(ts)));
    return `${d.getMonth() + 1}월 ${d.getDate()}일`;
  }
  function contrastInk(hex) {
    try {
      const c = String(hex).replace('#', '');
      const r = parseInt(c.slice(0, 2), 16), g = parseInt(c.slice(2, 4), 16), b = parseInt(c.slice(4, 6), 16);
      const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
      return lum > 0.62 ? '#1B1710' : '#FFFFFF';
    } catch (e) { return '#FFFFFF'; }
  }

  // ───────────────────────── default data ─────────────────────────
  function defaultCategories(ts) {
    ts = ts || Date.now();
    const rows = [
      ['cat-deep', '핵심 작업·딥워크', 2, '#3D5AFE'],
      ['cat-fit', '운동·건강한 식사', 2, '#00B26E'],
      ['cat-study', '영어/자기계발', 2, '#A855F7'],
      ['cat-work', '일반 업무', 1, '#0EA5E9'],
      ['cat-rest', '휴식·산책', 1, '#94C93D'],
      ['cat-read', '독서', 1, '#FFB020'],
      ['cat-errand', '단순 이동·잡무', -1, '#FF8A3D'],
      ['cat-spend', '불필요한 소비', -1, '#FF5C5C'],
      ['cat-reels', '무의식적 릴스/쇼츠', -2, '#E11D48'],
      ['cat-late', '야식·후회 남는 행동', -2, '#C026D3']
    ];
    return rows.map(([id, name, weight, color]) => ({ id, name, weight, color, createdAt: ts, updatedAt: ts }));
  }
  function defaultHabits(ts) {
    return [
      { id: 'habit-english', name: '영어 10분', createdAt: ts, updatedAt: ts },
      { id: 'habit-exercise', name: '운동', createdAt: ts, updatedAt: ts },
      { id: 'habit-water', name: '물 마시기', createdAt: ts, updatedAt: ts }
    ];
  }
  function freshState() {
    const ts = Date.now();
    return {
      version: 1,
      settings: { hourlyRate: 50000, theme: 'light', accent: 'cobalt', font: 'pretendard' },
      settingsUpdatedAt: ts,
      categories: defaultCategories(ts),
      records: [],
      todos: [],
      habits: defaultHabits(ts),
      habitLogs: {},
      habitLogsResetAt: 0,
      tombstones: { categories: {}, records: {}, todos: {}, habits: {} },
      updatedAt: ts,
      deviceId: uid('dev')
    };
  }
  function normalizeState(raw) {
    const base = freshState();
    if (!raw || typeof raw !== 'object') return base;
    const s = Object.assign({}, base, raw);
    s.settings = Object.assign({}, base.settings, raw.settings || {});
    s.settings.hourlyRate = Math.round(Number(s.settings.hourlyRate));
    if (!isFinite(s.settings.hourlyRate) || s.settings.hourlyRate < 0) s.settings.hourlyRate = 50000;
    if (!['light', 'dark', 'system'].includes(s.settings.theme)) s.settings.theme = 'light';
    if (!ACCENTS[s.settings.accent]) s.settings.accent = 'cobalt';
    if (!FONTS[s.settings.font]) s.settings.font = 'pretendard';
    ['categories', 'records', 'todos', 'habits'].forEach(k => { if (!Array.isArray(s[k])) s[k] = base[k]; });
    if (!s.categories.length) s.categories = base.categories;
    s.categories = s.categories.filter(c => c && c.id).map(c => ({
      id: c.id, name: String(c.name || '이름 없음'), weight: isFinite(Number(c.weight)) ? Number(c.weight) : 0,
      color: /^#[0-9a-fA-F]{6}$/.test(c.color || '') ? c.color : '#9CA3AF', createdAt: c.createdAt || 0, updatedAt: c.updatedAt || 0
    }));
    if (!s.categories.length) s.categories = base.categories;
    s.records = s.records.filter(r => r && r.id && r.date && r.start && r.end).map(r => ({
      id: r.id, date: r.date, start: r.start, end: r.end, title: String(r.title || ''), categoryId: r.categoryId || '',
      memo: String(r.memo || ''), createdAt: r.createdAt || 0, updatedAt: r.updatedAt || 0, sourceTodoId: r.sourceTodoId || null
    }));
    s.todos = s.todos.filter(t => t && t.id).map(t => ({
      id: t.id, date: t.date || todayStr(), title: String(t.title || ''), categoryId: t.categoryId || '',
      done: !!t.done, linkedRecordId: t.linkedRecordId || null, createdAt: t.createdAt || 0, updatedAt: t.updatedAt || 0
    }));
    s.habits = s.habits.filter(h => h && h.id).map(h => ({ id: h.id, name: String(h.name || ''), createdAt: h.createdAt || 0, updatedAt: h.updatedAt || 0 }));
    if (!s.habitLogs || typeof s.habitLogs !== 'object') s.habitLogs = {};
    s.tombstones = Object.assign({ categories: {}, records: {}, todos: {}, habits: {} }, raw.tombstones || {});
    ['categories', 'records', 'todos', 'habits'].forEach(k => { if (!s.tombstones[k] || typeof s.tombstones[k] !== 'object') s.tombstones[k] = {}; });
    if (!s.updatedAt) s.updatedAt = Date.now();
    if (!s.settingsUpdatedAt) s.settingsUpdatedAt = 0;
    if (!s.habitLogsResetAt) s.habitLogsResetAt = 0;
    if (!s.deviceId) s.deviceId = uid('dev');
    return s;
  }
  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) return normalizeState(JSON.parse(raw));
    } catch (e) { console.warn('[planner] 저장된 데이터를 읽지 못했습니다', e); }
    return freshState();
  }
  let state = loadState();

  // ───────────────────────── ui state ─────────────────────────
  function defaultStartTime() {
    const n = new Date();
    const m = Math.floor((n.getHours() * 60 + n.getMinutes()) / 5) * 5;
    return minToHHMM(m);
  }
  function defaultComposer() {
    const start = defaultStartTime();
    const first = state.categories.find(c => c.id === 'cat-deep') || state.categories[0];
    return { date: ui.selectedDate, title: '', categoryId: first ? first.id : '', start, end: addMinutes(start, 30), memo: '' };
  }
  const ui = {
    view: 'today',
    selectedDate: todayStr(),
    calMonth: (() => { const d = new Date(); return { y: d.getFullYear(), m: d.getMonth() }; })(),
    composer: { date: todayStr(), title: '', categoryId: 'cat-deep', start: defaultStartTime(), end: addMinutes(defaultStartTime(), 30), memo: '' },
    editing: null,
    todoLink: null,
    report: { period: 'week', anchor: todayStr(), q: '' }
  };
  let deferredPrompt = null;
  let statsCache = new Map();

  // ───────────────────────── domain helpers ─────────────────────────
  function catOf(id) {
    const c = state.categories.find(x => x.id === id);
    return c || { id: id || '_none', name: '기타', weight: 0, color: '#9CA3AF' };
  }
  function recordValue(rec) {
    const cat = catOf(rec.categoryId);
    const w = Number(cat.weight) || 0;
    const mins = durationMinutes(rec.start, rec.end);
    return Math.round((Number(state.settings.hourlyRate) || 0) * w * mins / 60);
  }
  function getDayStats(date) {
    if (statsCache.has(date)) return statsCache.get(date);
    const recs = state.records.filter(r => r.date === date);
    let invest = 0, spend = 0, minutes = 0;
    recs.forEach(r => {
      const v = recordValue(r);
      if (v >= 0) invest += v; else spend += v;
      minutes += durationMinutes(r.start, r.end);
    });
    const out = { date, records: recs, invest, spend, net: invest + spend, minutes, count: recs.length };
    statsCache.set(date, out);
    return out;
  }
  function isHabitDone(date, habitId) {
    const day = state.habitLogs[date];
    const e = day && day[habitId];
    return !!(e && e.v);
  }
  function habitStreak(habitId, date) {
    let d = date;
    if (!isHabitDone(d, habitId)) d = addDaysStr(d, -1);
    let n = 0;
    while (isHabitDone(d, habitId) && n < 3650) { n++; d = addDaysStr(d, -1); }
    return n;
  }

  // ───────────────────────── persistence + mutation ─────────────────────────
  function persistLocal() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); }
    catch (e) { console.warn('[planner] 로컬 저장 실패', e); showToast('저장 공간이 부족해 저장하지 못했어요', { duration: 5000 }); }
  }
  function mutate(opts) {
    opts = opts || {};
    state.updatedAt = nowTs();
    persistLocal();
    statsCache = new Map();
    render();
    if (!opts.noSync && window.TimePlannerSync) window.TimePlannerSync.notifyChange();
  }
  function contentSig(s) {
    const arr = a => (a || []).slice().sort((x, y) => String(x.id).localeCompare(String(y.id)));
    const obj = o => { const out = {}; Object.keys(o || {}).sort().forEach(k => { out[k] = o[k]; }); return out; };
    const logs = {};
    Object.keys(s.habitLogs || {}).sort().forEach(d => { logs[d] = obj(s.habitLogs[d]); });
    return JSON.stringify({
      settings: s.settings, su: s.settingsUpdatedAt || 0,
      categories: arr(s.categories), records: arr(s.records), todos: arr(s.todos), habits: arr(s.habits),
      habitLogs: logs, hlr: s.habitLogsResetAt || 0,
      tombstones: {
        categories: obj(s.tombstones && s.tombstones.categories), records: obj(s.tombstones && s.tombstones.records),
        todos: obj(s.tombstones && s.tombstones.todos), habits: obj(s.tombstones && s.tombstones.habits)
      }
    });
  }
  function mergeStates(local, remote) {
    if (!remote) return clone(local);
    const out = clone(local);
    const tsOf = o => (o && o.updatedAt) || 0;
    const cutoff = Date.now() - 60 * 86400000;
    ['categories', 'records', 'todos', 'habits'].forEach(col => {
      const lmap = new Map((local[col] || []).map(x => [x.id, x]));
      const rmap = new Map((remote[col] || []).map(x => [x.id, x]));
      const tomb = {};
      const addTomb = src => { Object.entries(src || {}).forEach(([id, t]) => { if ((t || 0) < cutoff) return; tomb[id] = Math.max(tomb[id] || 0, t || 0); }); };
      addTomb(remote.tombstones && remote.tombstones[col]);
      addTomb(local.tombstones && local.tombstones[col]);
      const ids = new Set([...lmap.keys(), ...rmap.keys(), ...Object.keys(tomb)]);
      const items = [];
      ids.forEach(id => {
        const l = lmap.get(id), r = rmap.get(id);
        const dead = tomb[id] || 0;
        let pick = null;
        if (l && r) pick = tsOf(r) > tsOf(l) ? r : l;
        else pick = l || r;
        if (pick && tsOf(pick) >= dead) items.push(pick);
      });
      out[col] = items;
      out.tombstones[col] = tomb;
    });
    // habit logs: newer reset wins; per-entry newest t wins
    const resetAt = Math.max(local.habitLogsResetAt || 0, remote.habitLogsResetAt || 0);
    const logs = {};
    const dates = new Set([...Object.keys(local.habitLogs || {}), ...Object.keys(remote.habitLogs || {})]);
    dates.forEach(d => {
      const l = (local.habitLogs || {})[d] || {}, r = (remote.habitLogs || {})[d] || {};
      const ids = new Set([...Object.keys(l), ...Object.keys(r)]);
      const day = {};
      ids.forEach(id => {
        const a = l[id], b = r[id];
        let pick = null;
        if (!a) pick = b; else if (!b) pick = a; else pick = ((b.t || 0) > (a.t || 0)) ? b : a;
        if (pick && (pick.t || 0) >= resetAt) day[id] = pick;
      });
      if (Object.keys(day).length) logs[d] = day;
    });
    out.habitLogs = logs;
    out.habitLogsResetAt = resetAt;
    // settings: newer settingsUpdatedAt wins
    if ((remote.settingsUpdatedAt || 0) > (local.settingsUpdatedAt || 0)) {
      out.settings = clone(remote.settings);
      out.settingsUpdatedAt = remote.settingsUpdatedAt;
    }
    out.updatedAt = Math.max(local.updatedAt || 0, remote.updatedAt || 0);
    return out;
  }

  // ───────────────────────── theme / appearance ─────────────────────────
  function resolvedTheme() {
    const pref = state.settings.theme || 'light';
    if (pref === 'system') {
      return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    }
    return pref;
  }
  function applyAppearance() {
    const root = document.documentElement;
    root.dataset.theme = resolvedTheme();
    root.dataset.accent = ACCENTS[state.settings.accent] ? state.settings.accent : 'cobalt';
    root.dataset.font = FONTS[state.settings.font] ? state.settings.font : 'pretendard';
    const meta = $('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', resolvedTheme() === 'dark' ? '#0F0F15' : '#F3EDE0');
    const btn = $('#theme-toggle');
    if (btn) {
      btn.innerHTML = resolvedTheme() === 'dark' ? I.sun : I.moon;
      btn.setAttribute('aria-label', resolvedTheme() === 'dark' ? '라이트 모드로 전환' : '다크 모드로 전환');
    }
  }
  function setTheme(mode) {
    state.settings.theme = mode;
    state.settingsUpdatedAt = nowTs();
    mutate();
  }
  function setView(view) {
    if (!['today', 'plan', 'report', 'settings'].includes(view)) view = 'today';
    ui.view = view;
    document.documentElement.dataset.view = view;
    $$('.view').forEach(v => v.classList.toggle('active', v.id === 'view-' + view));
    $$('.top-tabs [data-action="nav"], .bottom-tabs [data-action="nav"]').forEach(b => {
      const on = b.dataset.view === view;
      b.classList.toggle('active', on);
      if (on) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
    });
    try { window.scrollTo({ top: 0, left: 0, behavior: 'instant' }); } catch (e) { window.scrollTo(0, 0); }
    try { history.replaceState(null, '', '#' + view); } catch (e) { /* file:// 등 */ }
  }

  // ───────────────────────── toast / modal ─────────────────────────
  let toastTimer = null, toastAction = null;
  function showToast(msg, opts) {
    opts = opts || {};
    const root = $('#toast-root');
    if (!root) return;
    clearTimeout(toastTimer);
    toastAction = opts.onAction || null;
    root.innerHTML = `<div class="toast" role="status"><span>${esc(msg)}</span>${opts.actionLabel ? `<button type="button" data-action="toast-action">${esc(opts.actionLabel)}</button>` : ''}</div>`;
    toastTimer = setTimeout(hideToast, opts.duration || 4200);
  }
  function hideToast() {
    clearTimeout(toastTimer);
    toastAction = null;
    const root = $('#toast-root');
    if (root) root.innerHTML = '';
  }
  let modalState = null;
  function showModal(opts) {
    modalState = { onConfirm: opts.onConfirm || null };
    const root = $('#modal-root');
    root.innerHTML = `<div class="modal-backdrop" data-action="modal-backdrop"><div class="modal" role="dialog" aria-modal="true" aria-label="${esc(opts.title)}">
      <h3>${esc(opts.title)}</h3><p>${opts.body || ''}</p>
      <div class="modal-actions">
        <button type="button" class="btn ghost" data-action="modal-close">${esc(opts.cancelLabel || '취소')}</button>
        <button type="button" class="btn ${opts.danger ? 'danger' : 'primary'}" data-action="modal-confirm">${esc(opts.confirmLabel || '확인')}</button>
      </div></div></div>`;
    document.body.classList.add('modal-open');
    const b = root.querySelector('[data-action="modal-confirm"]');
    if (b) b.focus();
  }
  function closeModal() {
    modalState = null;
    const root = $('#modal-root');
    if (root) root.innerHTML = '';
    document.body.classList.remove('modal-open');
  }

  // ───────────────────────── recording actions ─────────────────────────
  function resetComposerFresh() {
    const prevCat = ui.editing ? null : ui.composer.categoryId;
    const c = defaultComposer();
    if (prevCat && state.categories.some(x => x.id === prevCat)) c.categoryId = prevCat;
    ui.composer = c;
    ui.editing = null;
  }
  function selectDate(date, opts) {
    opts = opts || {};
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date || '')) return;
    ui.selectedDate = date;
    const d = fromDateStr(date);
    ui.calMonth = { y: d.getFullYear(), m: d.getMonth() };
    ui.todoLink = null;
    if (ui.editing) { resetComposerFresh(); } else { ui.composer.date = date; }
    render();
    if (opts.scrollTop) { try { window.scrollTo({ top: 0, left: 0, behavior: 'instant' }); } catch (e) { window.scrollTo(0, 0); } }
  }
  function openDate(date) {
    ui.selectedDate = date;
    const d = fromDateStr(date);
    ui.calMonth = { y: d.getFullYear(), m: d.getMonth() };
    ui.todoLink = null; ui.editing = null;
    ui.composer = defaultComposer();
    render();
    setView('today');
  }
  function shiftMonth(delta) {
    const d = new Date(ui.calMonth.y, ui.calMonth.m + delta, 1);
    ui.calMonth = { y: d.getFullYear(), m: d.getMonth() };
    renderCalendars();
  }
  function startEditRecord(id) {
    const rec = state.records.find(r => r.id === id);
    if (!rec) return;
    ui.editing = id;
    ui.selectedDate = rec.date;
    const d = fromDateStr(rec.date);
    ui.calMonth = { y: d.getFullYear(), m: d.getMonth() };
    ui.composer = { date: rec.date, title: rec.title, categoryId: rec.categoryId, start: rec.start, end: rec.end, memo: rec.memo || '' };
    ui.todoLink = null;
    render();
    setView('today');
    setTimeout(() => {
      const card = $('#slot-composer');
      if (card) card.scrollIntoView({ behavior: 'smooth', block: 'center' });
      const inp = $('#slot-composer [data-composer="title"]');
      if (inp && window.innerWidth > 799) inp.focus({ preventScroll: true });
    }, 60);
  }
  function deleteWithUndo(collection, id, label) {
    const arr = state[collection];
    if (!arr) return;
    const idx = arr.findIndex(x => x.id === id);
    if (idx < 0) return;
    const item = arr.splice(idx, 1)[0];
    const ts = nowTs();
    state.tombstones[collection][id] = ts;
    mutate();
    showToast(`${label} 삭제됨`, {
      actionLabel: '실행취소', duration: 6000,
      onAction: () => {
        delete state.tombstones[collection][id];
        if (!state[collection].some(x => x.id === id)) {
          state[collection].push(Object.assign({}, item, { updatedAt: nowTs() }));
        }
        mutate();
      }
    });
  }
  function deleteRecordWithUndo(id) {
    const rec = state.records.find(r => r.id === id);
    if (!rec) return;
    if (ui.editing === id) resetComposerFresh();
    deleteWithUndo('records', id, '기록');
  }
  function composerPreview() {
    const c = ui.composer;
    const cat = catOf(c.categoryId);
    const exists = state.categories.some(x => x.id === c.categoryId);
    const dur = durationMinutes(c.start, c.end);
    const weight = exists ? (Number(cat.weight) || 0) : 0;
    const rate = Number(state.settings.hourlyRate) || 0;
    const value = Math.round(rate * weight * dur / 60);
    const detail = dur > 0
      ? `${formatDuration(dur)} × ${weight > 0 ? '+' : ''}${weight}배 × ${rate.toLocaleString('ko-KR')}원/시`
      : '시작과 종료 시각이 같아요';
    return { dur, weight, rate, value, cat, exists, detail, tone: value > 0 ? 'pos' : value < 0 ? 'neg' : 'zero' };
  }
  function updateComposerPreview() {
    const box = $('#slot-composer');
    if (!box) return;
    const p = composerPreview();
    const v = box.querySelector('[data-preview="value"]');
    if (v) { v.textContent = p.dur > 0 ? formatWon(p.value) : '—'; v.className = 'val-' + p.tone; }
    const d = box.querySelector('[data-preview="detail"]');
    if (d) d.textContent = p.detail;
    const durEl = box.querySelector('[data-preview="duration"]');
    if (durEl) durEl.textContent = p.dur > 0 ? formatDuration(p.dur) : '0분';
    $$('[data-action="quick-duration"]', box).forEach(b => b.classList.toggle('active', Number(b.dataset.min) === p.dur));
    const submit = box.querySelector('[data-preview="submit"]');
    if (submit) submit.disabled = !(p.dur > 0 && p.exists);
    const previewBox = box.querySelector('[data-preview="box"]');
    if (previewBox) previewBox.dataset.tone = p.tone;
  }
  function syncComposerInputs() {
    const box = $('#slot-composer');
    if (!box) return;
    const active = document.activeElement;
    $$('[data-composer]', box).forEach(el => {
      const k = el.dataset.composer;
      if (el === active) return;
      el.value = ui.composer[k] == null ? '' : ui.composer[k];
    });
    const custom = box.querySelector('[data-action="custom-duration"]');
    if (custom && custom !== active) custom.value = '';
    updateComposerPreview();
  }
  function submitComposer() {
    const c = ui.composer;
    const title = String(c.title || '').trim();
    const catExists = state.categories.some(x => x.id === c.categoryId);
    const dur = durationMinutes(c.start, c.end);
    if (!title) { showToast('행동 제목을 먼저 적어 주세요'); const inp = $('#slot-composer [data-composer="title"]'); if (inp) inp.focus(); return; }
    if (!catExists) { showToast('카테고리를 선택해 주세요'); return; }
    if (dur <= 0) { showToast('시작과 종료 시각이 같아요. 시간을 조정해 주세요'); return; }
    const memo = String(c.memo || '').trim();
    if (ui.editing) {
      const rec = state.records.find(r => r.id === ui.editing);
      if (rec) {
        rec.title = title; rec.categoryId = c.categoryId; rec.start = c.start; rec.end = c.end; rec.memo = memo;
        rec.updatedAt = nowTs();
      }
      const prevEnd = c.end, prevCat = c.categoryId;
      ui.editing = null;
      ui.composer = { date: ui.selectedDate, title: '', categoryId: prevCat, start: prevEnd, end: addMinutes(prevEnd, dur || 30), memo: '' };
      mutate();
      showToast('기록을 수정했어요');
    } else {
      const rec = {
        id: uid('rec'), date: c.date || ui.selectedDate, start: c.start, end: c.end, title, categoryId: c.categoryId, memo,
        createdAt: nowTs(), updatedAt: nowTs(), sourceTodoId: null
      };
      state.records.push(rec);
      const prevEnd = c.end, prevCat = c.categoryId, keepDur = dur || 30;
      ui.composer = { date: ui.selectedDate, title: '', categoryId: prevCat, start: prevEnd, end: addMinutes(prevEnd, keepDur), memo: '' };
      mutate();
      showToast(`${formatDuration(dur)} 기록 · ${formatWon(recordValue(rec))}`, { duration: 3200 });
    }
  }

  // ───────────────────────── todo / habit actions ─────────────────────────
  function toggleTodo(id) {
    const todo = state.todos.find(t => t.id === id);
    if (!todo) return;
    todo.done = !todo.done;
    todo.updatedAt = nowTs();
    if (todo.done) ui.todoLink = todo.id;
    else if (ui.todoLink === todo.id) ui.todoLink = null;
    mutate();
  }
  function createRecordFromTodo(todo, minutes) {
    minutes = Math.max(1, Math.min(1439, Math.round(minutes)));
    const now = new Date();
    const endTime = `${pad2(now.getHours())}:${pad2(now.getMinutes())}`;
    const startTime = addMinutes(endTime, -minutes);
    const rec = {
      id: uid('rec'), date: todo.date, start: startTime, end: endTime, title: todo.title, categoryId: todo.categoryId,
      memo: '', createdAt: nowTs(), updatedAt: nowTs(), sourceTodoId: todo.id
    };
    state.records.push(rec);
    todo.linkedRecordId = rec.id;
    todo.updatedAt = nowTs();
    ui.todoLink = null;
    mutate();
    showToast(`${formatDuration(minutes)} 기록으로 연결 · ${formatWon(recordValue(rec))}`, { duration: 3600 });
  }
  function linkTodo(id, minutes) {
    const todo = state.todos.find(t => t.id === id);
    if (!todo) return;
    if (!state.categories.some(c => c.id === todo.categoryId)) {
      const first = state.categories[0];
      if (first) todo.categoryId = first.id;
    }
    createRecordFromTodo(todo, minutes);
  }
  function toggleHabit(id) {
    if (!state.habits.some(h => h.id === id)) return;
    const date = ui.selectedDate;
    if (!state.habitLogs[date]) state.habitLogs[date] = {};
    const cur = isHabitDone(date, id);
    state.habitLogs[date][id] = { v: !cur, t: nowTs() };
    mutate();
  }

  // ───────────────────────── settings actions ─────────────────────────
  function updateCategoryField(el) {
    const cat = state.categories.find(c => c.id === el.dataset.id);
    if (!cat) return;
    const field = el.dataset.catField;
    if (field === 'name') {
      const v = String(el.value || '').trim().slice(0, 30);
      if (!v) { el.value = cat.name; return; }
      cat.name = v;
    } else if (field === 'weight') {
      let v = parseFloat(el.value);
      if (!isFinite(v)) v = cat.weight;
      v = Math.max(-10, Math.min(10, Math.round(v * 10) / 10));
      cat.weight = v;
    } else if (field === 'color') {
      if (/^#[0-9a-fA-F]{6}$/.test(el.value)) cat.color = el.value;
    }
    cat.updatedAt = nowTs();
    mutate();
  }
  function askDeleteCategory(id) {
    const cat = state.categories.find(c => c.id === id);
    if (!cat) return;
    if (state.categories.length <= 1) { showToast('카테고리는 최소 1개가 필요해요'); return; }
    const used = state.records.filter(r => r.categoryId === id);
    const target = state.categories.find(c => c.id !== id);
    showModal({
      title: `‘${cat.name}’ 카테고리를 삭제할까요?`,
      body: used.length
        ? `이 카테고리를 쓰는 기록 <b>${used.length}개</b>는 ‘${esc(target.name)}’ 카테고리로 옮겨져요.`
        : '이 카테고리를 쓰는 기록은 없어요.',
      confirmLabel: '삭제', danger: true,
      onConfirm: () => {
        const ts = nowTs();
        used.forEach(r => { r.categoryId = target.id; r.updatedAt = ts; });
        state.categories = state.categories.filter(c => c.id !== id);
        state.tombstones.categories[id] = ts;
        if (ui.composer.categoryId === id) ui.composer.categoryId = target.id;
        mutate();
        showToast('카테고리를 삭제했어요');
      }
    });
  }
  function submitNewCat(form) {
    const name = String(form.querySelector('[name="cat-name"]').value || '').trim().slice(0, 30);
    if (!name) { showToast('새 카테고리 이름을 입력해 주세요'); return; }
    let weight = parseFloat(form.querySelector('[name="cat-weight"]').value);
    if (!isFinite(weight)) weight = 1;
    weight = Math.max(-10, Math.min(10, Math.round(weight * 10) / 10));
    let color = form.querySelector('[name="cat-color"]').value;
    if (!/^#[0-9a-fA-F]{6}$/.test(color)) color = NEW_CAT_COLORS[state.categories.length % NEW_CAT_COLORS.length];
    const ts = nowTs();
    state.categories.push({ id: uid('cat'), name, weight, color, createdAt: ts, updatedAt: ts });
    mutate();
    showToast(`‘${name}’ 카테고리를 추가했어요`);
  }
  function submitTodo(form) {
    const inp = form.querySelector('[name="todo-title"]');
    const sel = form.querySelector('[name="todo-cat"]');
    const title = String(inp.value || '').trim().slice(0, 80);
    if (!title) { showToast('할 일 내용을 입력해 주세요'); if (inp) inp.focus(); return; }
    let catId = sel ? sel.value : '';
    if (!state.categories.some(c => c.id === catId)) catId = state.categories[0] ? state.categories[0].id : '';
    const ts = nowTs();
    state.todos.push({ id: uid('todo'), date: ui.selectedDate, title, categoryId: catId, done: false, linkedRecordId: null, createdAt: ts, updatedAt: ts });
    mutate();
    showToast('할 일을 추가했어요');
  }
  function submitHabit(form) {
    const inp = form.querySelector('[name="habit-name"]');
    const name = String(inp.value || '').trim().slice(0, 30);
    if (!name) { showToast('습관 이름을 입력해 주세요'); if (inp) inp.focus(); return; }
    const ts = nowTs();
    state.habits.push({ id: uid('habit'), name, createdAt: ts, updatedAt: ts });
    mutate();
    showToast(`‘${name}’ 습관을 추가했어요`);
  }

  // ───────────────────────── sync / data actions ─────────────────────────
  async function submitSyncForm(form) {
    const url = String(form.querySelector('[name="sync-url"]').value || '').trim();
    const key = String(form.querySelector('[name="sync-key"]').value || '').trim();
    const code = String(form.querySelector('[name="sync-code"]').value || '').trim();
    if (!url) { showToast('Supabase Project URL을 입력해 주세요'); return; }
    if (!key) { showToast('Anon Key를 입력해 주세요'); return; }
    if (code.length < 4) { showToast('동기화 코드를 4자 이상 입력해 주세요'); return; }
    const btn = form.querySelector('button[type="submit"]');
    if (btn) { btn.disabled = true; btn.textContent = '연결하는 중…'; }
    try {
      await window.TimePlannerSync.setup({ url, anonKey: key, code });
      const st = window.TimePlannerSync.getStatus();
      render();
      if (st.mode === 'connected') showToast('클라우드 동기화를 연결했어요');
      else showToast('연결 실패: ' + (st.error || '알 수 없는 오류'), { duration: 6500 });
    } catch (err) {
      render();
      showToast('연결 실패: ' + (err && err.message ? err.message : err), { duration: 6500 });
    }
  }
  async function doSyncNow() {
    if (!window.TimePlannerSync || !window.TimePlannerSync.isConfigured()) { showToast('먼저 클라우드 동기화를 연결해 주세요'); return; }
    await window.TimePlannerSync.syncNow();
    const st = window.TimePlannerSync.getStatus();
    if (st.mode === 'connected') showToast('지금 동기화했어요');
    else showToast('동기화 실패: ' + (st.error || '알 수 없는 오류'), { duration: 6000 });
  }
  function askDisconnectSync() {
    showModal({
      title: '동기화 연결을 해제할까요?',
      body: '이 기기의 데이터는 그대로 남고, 클라우드와 자동으로 주고받지 않게 돼요. 다시 연결하면 같은 동기화 코드로 이어서 쓸 수 있어요.',
      confirmLabel: '연결 해제', danger: true,
      onConfirm: () => {
        window.TimePlannerSync.disconnect();
        render();
        showToast('동기화 연결을 해제했어요');
      }
    });
  }
  function toggleKeyVisibility(btn) {
    const wrap = btn.closest('.key-wrap');
    const input = wrap && wrap.querySelector('input');
    if (!input) return;
    const show = input.type === 'password';
    input.type = show ? 'text' : 'password';
    btn.setAttribute('aria-label', show ? '키 숨기기' : '키 보기');
  }
  async function copySql() {
    try {
      await navigator.clipboard.writeText(SQL_SNIPPET);
      showToast('SQL을 복사했어요');
    } catch (e) {
      const ta = document.createElement('textarea');
      ta.value = SQL_SNIPPET; ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      let ok = false;
      try { ok = document.execCommand('copy'); } catch (_) { ok = false; }
      ta.remove();
      showToast(ok ? 'SQL을 복사했어요' : '복사가 어려워요. 코드를 직접 선택해 주세요');
    }
  }
  function exportJson() {
    const payload = { app: 'time-planner', version: 1, exportedAt: new Date().toISOString(), state };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = `time-planner-backup-${todayStr()}.json`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2500);
    showToast('JSON 백업 파일을 내려받았어요');
  }
  function handleImportFile(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const data = JSON.parse(String(reader.result));
        const raw = data && data.state ? data.state : data;
        if (!raw || typeof raw !== 'object' || !Array.isArray(raw.records) || !Array.isArray(raw.categories)) {
          throw new Error('시간가치 플래너 백업 형식이 아니에요');
        }
        const check = normalizeState(raw);
        showModal({
          title: '가져온 데이터로 덮어쓸까요?',
          body: `기록 <b>${check.records.length}개</b> · 할 일 ${check.todos.length}개 · 습관 ${check.habits.length}개 · 카테고리 ${check.categories.length}개가 들어 있어요. 지금 데이터는 이 내용으로 바뀌어요.`,
          confirmLabel: '가져오기',
          onConfirm: () => applyImported(raw)
        });
      } catch (err) {
        showToast('가져오지 못했어요: ' + (err && err.message ? err.message : err), { duration: 5500 });
      }
    };
    reader.onerror = () => showToast('파일을 읽지 못했어요');
    reader.readAsText(file);
  }
  function applyImported(raw) {
    const ts = nowTs();
    const imported = normalizeState(raw);
    const oldTomb = {};
    ['categories', 'records', 'todos', 'habits'].forEach(k => {
      oldTomb[k] = Object.assign({}, state.tombstones[k] || {});
      const newIds = new Set((imported[k] || []).map(x => x.id));
      (state[k] || []).forEach(item => { if (!newIds.has(item.id)) oldTomb[k][item.id] = ts; });
      Object.keys(oldTomb[k]).forEach(id => { if (newIds.has(id)) delete oldTomb[k][id]; });
    });
    imported.tombstones = oldTomb;
    imported.habitLogsResetAt = ts;
    Object.keys(imported.habitLogs || {}).forEach(d => {
      Object.keys(imported.habitLogs[d]).forEach(id => {
        const e = imported.habitLogs[d][id];
        if (e && typeof e === 'object') e.t = Math.max(e.t || 0, ts);
      });
    });
    ['categories', 'records', 'todos', 'habits'].forEach(k => (imported[k] || []).forEach(item => { item.updatedAt = Math.max(item.updatedAt || 0, ts); }));
    imported.updatedAt = ts;
    imported.settingsUpdatedAt = Math.max(imported.settingsUpdatedAt || 0, ts);
    state = imported;
    afterDataReplaced();
    mutate();
    showToast('JSON 데이터를 불러왔어요');
  }
  function askResetAll() {
    const cloudNote = window.TimePlannerSync && window.TimePlannerSync.isConfigured() ? ' 연결된 클라우드 데이터도 함께 비워져요.' : '';
    showModal({
      title: '모든 데이터를 초기화할까요?',
      body: '기록·할 일·습관·카테고리와 설정이 처음 상태로 돌아가요. 이 작업은 되돌릴 수 없어요.' + cloudNote,
      confirmLabel: '전부 초기화', danger: true,
      onConfirm: resetAllData
    });
  }
  function resetAllData() {
    const ts = nowTs();
    const oldTomb = {};
    ['categories', 'records', 'todos', 'habits'].forEach(k => {
      oldTomb[k] = Object.assign({}, state.tombstones[k] || {});
      (state[k] || []).forEach(item => { oldTomb[k][item.id] = ts; });
    });
    const fresh = freshState();
    const ts2 = nowTs();
    ['categories', 'habits'].forEach(k => fresh[k].forEach(item => { item.updatedAt = ts2; item.createdAt = ts2; }));
    fresh.tombstones = oldTomb;
    fresh.habitLogsResetAt = ts;
    fresh.settings.theme = state.settings.theme;
    fresh.settings.accent = state.settings.accent;
    fresh.settings.font = state.settings.font;
    fresh.settings.hourlyRate = 50000;
    fresh.updatedAt = ts2;
    fresh.settingsUpdatedAt = ts2;
    state = normalizeState(fresh);
    afterDataReplaced();
    mutate();
    showToast('모든 데이터를 초기화했어요');
  }
  function afterDataReplaced() {
    ui.selectedDate = todayStr();
    const d = new Date();
    ui.calMonth = { y: d.getFullYear(), m: d.getMonth() };
    ui.editing = null; ui.todoLink = null;
    ui.report = { period: 'week', anchor: todayStr(), q: '' };
    ui.composer = defaultComposer();
  }
  async function doInstall() {
    if (!deferredPrompt) { showToast('브라우저 메뉴의 설치 항목을 이용해 주세요'); return; }
    try { deferredPrompt.prompt(); await deferredPrompt.userChoice; } catch (e) { /* noop */ }
    deferredPrompt = null;
    render();
  }

  // ───────────────────────── rendering: today ─────────────────────────
  function pickCheer(stats, isToday) {
    const d = fromDateStr(ui.selectedDate).getDate();
    if (!stats.count) return null;
    if (stats.net > 0) {
      const arr = ['시간을 잘 쓰고 있어요!', '좋은 흐름이에요 ✦', '오늘도 알차게 투자 중', '이대로만 가요!'];
      return arr[d % arr.length];
    }
    if (stats.net === 0) return '투자와 지출이 딱 균형이에요';
    const arr = ['괜찮아요, 다음 시간에 다시!', '쉬어가는 시간도 필요하죠', '내일은 더 잘 쓸 수 있어요'];
    return arr[d % arr.length];
  }
  function renderHero() {
    const el = $('#today-hero');
    if (!el) return;
    const date = ui.selectedDate;
    const d = fromDateStr(date);
    const isToday = date === todayStr();
    const stats = getDayStats(date);
    const wd = WEEKDAYS[d.getDay()];
    const cheer = pickCheer(stats, isToday);
    const whoLabel = isToday ? '오늘의' : '이 날의';
    el.innerHTML = `<div class="today-hero">
      <p class="eyebrow">${d.getFullYear()}년 ${d.getMonth() + 1}월 · ${wd}요일 ${isToday ? '<span class="pill-today" style="margin-left:6px">TODAY</span>' : ''}</p>
      <div class="hero-row">
        <div class="hero-datewrap">
          <button type="button" class="icon-btn sm" data-action="prev-day" aria-label="이전 날">${I.chevL}</button>
          <h1>${d.getMonth() + 1}월 ${d.getDate()}일<em>${wd}요일</em></h1>
          <button type="button" class="icon-btn sm" data-action="next-day" aria-label="다음 날">${I.chevR}</button>
        </div>
        ${!isToday ? `<button type="button" class="chip-btn" data-action="go-today">오늘로</button>` : ''}
      </div>
      <svg class="hero-squiggle" viewBox="0 0 220 12" width="220" height="12" aria-hidden="true"><path d="M3 8 C 24 1, 40 12, 62 6 S 100 1, 122 7 S 162 12, 184 5 S 208 4, 217 7"/></svg>
      ${stats.count
        ? `<p class="hero-line">${whoLabel} 순 시간 가치 <strong class="hero-net ${valueClass(stats.net)}">${formatWon(stats.net)}</strong> <span class="hand">— ${esc(cheer || '')}</span></p>`
        : `<p class="hero-line"><span class="hand" style="font-size:20px">아직 기록이 없어요 — 첫 시간을 남겨볼까요?</span></p>`}
    </div>`;
  }

  function renderComposer() {
    const el = $('#slot-composer');
    if (!el) return;
    const c = ui.composer;
    const p = composerPreview();
    const chips = state.categories.map(cat => {
      const active = cat.id === c.categoryId;
      const ink = contrastInk(cat.color);
      const w = Number(cat.weight) || 0;
      return `<button type="button" class="cat-chip ${active ? 'active' : ''}" role="radio" aria-checked="${active}" data-action="pick-category" data-id="${cat.id}" style="--cat:${cat.color};--cat-ink:${ink}"><span class="dot"></span>${esc(cat.name)}<span class="w">${w > 0 ? '+' : ''}${w}</span></button>`;
    }).join('');
    const now = new Date();
    const nowNote = ui.selectedDate === todayStr() ? `지금 ${pad2(now.getHours())}:${pad2(now.getMinutes())}` : formatShortDateKo(ui.selectedDate);
    el.innerHTML = `<section class="card composer ${ui.editing ? 'is-editing' : ''}">
      <div class="card-head">
        <div><p class="eyebrow">${ui.editing ? 'EDIT LOG' : 'QUICK LOG'}</p><h2>${ui.editing ? '기록 수정' : '시간 기록하기'}</h2></div>
        <span class="hand composer-date">${esc(formatShortDateKo(c.date))} · ${esc(nowNote)}</span>
      </div>
      <form data-form="composer" novalidate autocomplete="off">
        <input class="composer-title" type="text" data-composer="title" value="${esc(c.title)}" placeholder="무엇에 시간을 썼나요? 예: 로고 시안 정리" maxlength="80" enterkeyhint="done" aria-label="행동 제목">
        <div class="cat-chips" role="radiogroup" aria-label="행동 카테고리">${chips}</div>
        <div class="time-row">
          <label class="time-field"><span>시작</span><input type="time" data-composer="start" value="${esc(c.start)}" aria-label="시작 시각"></label>
          <span class="time-tilde">~</span>
          <label class="time-field"><span>종료</span><input type="time" data-composer="end" value="${esc(c.end)}" aria-label="종료 시각"></label>
          <span class="duration-badge" data-preview="duration">${p.dur > 0 ? formatDuration(p.dur) : '0분'}</span>
        </div>
        <div class="quick-row">
          <span class="quick-label">빠른 선택</span>
          ${[15, 30, 60].map(m => `<button type="button" class="chip-btn ${p.dur === m ? 'active' : ''}" data-action="quick-duration" data-min="${m}">${m === 60 ? '1시간' : m + '분'}</button>`).join('')}
          <span class="custom-dur"><input type="number" inputmode="numeric" min="1" max="1439" step="5" data-action="custom-duration" placeholder="직접" aria-label="직접 분 입력"><span>분</span></span>
        </div>
        <input class="memo-input" type="text" data-composer="memo" value="${esc(c.memo)}" placeholder="한 줄 메모 — 오늘의 느낌, 배운 점" maxlength="200" autocomplete="off" aria-label="한 줄 메모">
        <div class="composer-foot">
          <div class="value-preview" data-preview="box" data-tone="${p.tone}">
            <small>환산 가치</small>
            <strong data-preview="value" class="val-${p.tone}">${p.dur > 0 ? formatWon(p.value) : '—'}</strong>
            <span data-preview="detail">${esc(p.detail)}</span>
          </div>
          <div class="composer-actions">
            ${ui.editing ? `<button type="button" class="btn ghost" data-action="cancel-edit">취소</button>` : ''}
            <button type="submit" class="btn primary" data-preview="submit" ${!(p.dur > 0 && p.exists) ? 'disabled' : ''}>${ui.editing ? '수정 저장' : '기록 추가'}</button>
          </div>
        </div>
      </form>
    </section>`;
  }

  function recordHtml(rec) {
    const cat = catOf(rec.categoryId);
    const dur = durationMinutes(rec.start, rec.end);
    const val = recordValue(rec);
    const overnight = toMin(rec.end) <= toMin(rec.start) && toMin(rec.end) !== toMin(rec.start);
    return `<li class="rec ${ui.editing === rec.id ? 'is-editing' : ''}" style="--cat:${cat.color}">
      <div class="rec-time"><strong>${esc(rec.start)}</strong><span>~ ${esc(rec.end)}${overnight ? ' <sup>+1</sup>' : ''}</span><em>${formatDuration(dur)}</em></div>
      <div class="rec-body">
        <div class="rec-top"><span class="rec-title">${esc(rec.title)}</span><span class="rec-val ${valueClass(val)}">${formatWon(val)}</span></div>
        <div class="rec-meta">
          <span class="cat-tag" style="--cat:${cat.color}"><i></i>${esc(cat.name)} · ${cat.weight > 0 ? '+' : ''}${cat.weight}배</span>
          ${rec.memo ? `<p class="rec-memo">${esc(rec.memo)}</p>` : ''}
        </div>
      </div>
      <div class="rec-actions">
        <button type="button" class="icon-btn" data-action="edit-record" data-id="${rec.id}" aria-label="기록 수정">${I.edit}</button>
        <button type="button" class="icon-btn danger" data-action="delete-record" data-id="${rec.id}" aria-label="기록 삭제">${I.trash}</button>
      </div>
    </li>`;
  }
  function renderTimeline() {
    const el = $('#slot-timeline');
    if (!el) return;
    const stats = getDayStats(ui.selectedDate);
    const recs = stats.records.slice().sort((a, b) => toMin(a.start) - toMin(b.start) || toMin(a.end) - toMin(b.end));
    const isToday = ui.selectedDate === todayStr();
    const label = isToday ? '오늘의 타임라인' : `${formatShortDateKo(ui.selectedDate)} 타임라인`;
    el.innerHTML = `<section class="card">
      <div class="card-head"><div><p class="eyebrow">TIMELINE</p><h2>${esc(label)}</h2></div><span class="hand">${recs.length ? `${recs.length}개 · ${formatDuration(stats.minutes)}` : '아직 비어 있어요'}</span></div>
      ${recs.length
        ? `<ul class="timeline-list">${recs.map(recordHtml).join('')}</ul>`
        : `<div class="empty-state"><span class="hand">첫 기록을 남겨볼까요?</span>위에서 행동과 시간을 고르면 시간순으로 여기에 쌓여요.</div>`}
    </section>`;
  }

  function renderSummary() {
    const el = $('#slot-summary');
    if (!el) return;
    const s = getDayStats(ui.selectedDate);
    const rate = Number(state.settings.hourlyRate) || 0;
    const share = Math.round(s.minutes / 1440 * 100);
    const isToday = ui.selectedDate === todayStr();
    el.innerHTML = `<section class="card">
      <div class="card-head"><div><p class="eyebrow">HOURLY VALUE</p><h2>시급 요약</h2></div><button type="button" class="link-btn" data-action="nav" data-view="settings">시급 변경 ${I.arrowRight}</button></div>
      <div class="net-banner"><small>${isToday ? '오늘의 순 시간 가치' : '이 날의 순 시간 가치'}</small><strong class="${valueClass(s.net)}">${formatWon(s.net)}</strong></div>
      <div class="stat-grid">
        <div class="stat"><small>총 투자</small><strong class="pos">${formatWon(s.invest)}</strong><span>가치가 오른 시간</span></div>
        <div class="stat"><small>총 지출</small><strong class="${s.spend < 0 ? 'neg' : 'zero'}">${formatWon(s.spend)}</strong><span>지출로 남은 시간</span></div>
        <div class="stat"><small>기록 시간</small><strong>${formatDuration(s.minutes)}</strong><span>기록 ${s.count}개 · 하루의 ${share}%</span></div>
      </div>
      <p class="card-sub" style="margin-top:11px">기준 시급 <b style="color:var(--ink);font-weight:900">${rate.toLocaleString('ko-KR')}원/시</b> · 모든 기록은 지금 설정된 시급과 카테고리 배율로 자동 환산돼요.</p>
    </section>`;
  }

  // ───────────────────────── SVG donut ─────────────────────────
  function polar(cx, cy, r, deg) {
    const rad = (deg - 90) * Math.PI / 180;
    return [cx + r * Math.cos(rad), cy + r * Math.sin(rad)];
  }
  function donutArcPath(cx, cy, rIn, rOut, a0, a1) {
    const large = (a1 - a0) > 180 ? 1 : 0;
    const p0 = polar(cx, cy, rOut, a0), p1 = polar(cx, cy, rOut, a1);
    const p2 = polar(cx, cy, rIn, a1), p3 = polar(cx, cy, rIn, a0);
    return `M${p0[0].toFixed(2)} ${p0[1].toFixed(2)} A${rOut} ${rOut} 0 ${large} 1 ${p1[0].toFixed(2)} ${p1[1].toFixed(2)} L${p2[0].toFixed(2)} ${p2[1].toFixed(2)} A${rIn} ${rIn} 0 ${large} 0 ${p3[0].toFixed(2)} ${p3[1].toFixed(2)} Z`;
  }
  function donutSvg(date) {
    const stats = getDayStats(date);
    const recs = stats.records.slice().sort((a, b) => toMin(a.start) - toMin(b.start));
    const C = 160, R_OUT = 120, R_IN = 86;
    let paths = '';
    recs.forEach(rec => {
      const cat = catOf(rec.categoryId);
      let s = toMin(rec.start), e = toMin(rec.end);
      if (e <= s) e += 1440;
      const parts = e <= 1440 ? [[s, e]] : [[s, 1440], [0, e - 1440]];
      parts.forEach(([a, b]) => {
        if (b <= a) return;
        let a0 = (a / 1440) * 360, a1 = (b / 1440) * 360;
        const span = a1 - a0;
        const gap = span > 4 ? 0.6 : 0;
        a0 += gap; a1 -= gap;
        if (a1 - a0 < 0.15) return;
        paths += `<path class="donut-slice" d="${donutArcPath(C, C, R_IN, R_OUT, a0, a1)}" fill="${cat.color}"></path>`;
      });
    });
    let ticks = '';
    for (let h = 0; h < 24; h++) {
      const major = h % 6 === 0;
      const q1 = polar(C, C, major ? 130 : 132.5, h * 15);
      const q2 = polar(C, C, major ? 139 : 136.5, h * 15);
      ticks += `<line class="donut-tick ${major ? 'major' : ''}" x1="${q1[0].toFixed(1)}" y1="${q1[1].toFixed(1)}" x2="${q2[0].toFixed(1)}" y2="${q2[1].toFixed(1)}"></line>`;
    }
    const labels = [[0, '0'], [6, '6'], [12, '12'], [18, '18']].map(([h, t]) => {
      const q = polar(C, C, 150, h * 15);
      return `<text class="donut-hour" x="${q[0].toFixed(1)}" y="${(q[1] + 3.6).toFixed(1)}" text-anchor="middle">${t}</text>`;
    }).join('');
    let nowMark = '';
    if (date === todayStr()) {
      const n = new Date();
      const deg = ((n.getHours() * 60 + n.getMinutes()) / 1440) * 360;
      const q1 = polar(C, C, 126, deg), q2 = polar(C, C, 141, deg), q3 = polar(C, C, 133.5, deg);
      nowMark = `<line class="donut-now-line" x1="${q1[0].toFixed(1)}" y1="${q1[1].toFixed(1)}" x2="${q2[0].toFixed(1)}" y2="${q2[1].toFixed(1)}"></line><circle class="donut-now" cx="${q3[0].toFixed(1)}" cy="${q3[1].toFixed(1)}" r="4.2"></circle>`;
    }
    return `<svg viewBox="0 0 320 320" role="img" aria-label="24시간 원형 차트"><circle class="donut-track" cx="${C}" cy="${C}" r="103"></circle>${paths}${ticks}${labels}${nowMark}</svg>`;
  }
  function renderChart() {
    const el = $('#slot-chart');
    if (!el) return;
    const date = ui.selectedDate;
    const stats = getDayStats(date);
    const isToday = date === todayStr();
    const now = new Date();
    const headNote = isToday ? `지금 ${pad2(now.getHours())}:${pad2(now.getMinutes())}` : formatShortDateKo(date);
    const byCat = new Map();
    stats.records.forEach(r => {
      const k = r.categoryId;
      if (!byCat.has(k)) byCat.set(k, { id: k, minutes: 0, value: 0 });
      const o = byCat.get(k);
      o.minutes += durationMinutes(r.start, r.end);
      o.value += recordValue(r);
    });
    const legend = Array.from(byCat.values()).sort((a, b) => b.minutes - a.minutes).map(o => {
      const cat = catOf(o.id);
      return `<li><span class="dot" style="background:${cat.color}"></span><span class="name">${esc(cat.name)}</span><span class="time">${formatDuration(o.minutes)}</span><span class="val ${valueClass(o.value)}">${formatWon(o.value)}</span></li>`;
    }).join('');
    let centerNote = '';
    if (stats.count && stats.net > 0) centerNote = '<span class="hand">잘 쓰고 있어요!</span>';
    else if (stats.count && stats.net < 0) centerNote = '<span class="hand">내일 다시 해봐요</span>';
    el.innerHTML = `<section class="card">
      <div class="card-head"><div><p class="eyebrow">24H DONUT</p><h2>24시간 원형 차트</h2></div><span class="hand">${esc(headNote)}</span></div>
      <div class="donut-wrap">
        ${donutSvg(date)}
        <div class="donut-center">
          <small>${isToday ? '오늘의 순 가치' : '이 날의 순 가치'}</small>
          <strong class="${valueClass(stats.net)}">${stats.count ? formatWon(stats.net) : '—'}</strong>
          <em>${stats.count ? `${formatDuration(stats.minutes)} · ${stats.count}개 기록` : '아직 기록 없음'}</em>
          ${centerNote}
        </div>
      </div>
      ${stats.count
        ? `<ul class="legend">${legend}</ul>`
        : `<div class="empty-state"><span class="hand">24시간이 텅 비어 있어요</span>기록을 추가하면 카테고리 색으로 채워져요.</div>`}
    </section>`;
  }

  // ───────────────────────── calendar ─────────────────────────
  function buildMonthGrid(y, m) {
    const startDow = new Date(y, m, 1).getDay();
    const cells = [];
    for (let i = 0; i < 42; i++) {
      const d = new Date(y, m, 1 - startDow + i);
      cells.push({ date: toDateStr(d), day: d.getDate(), dow: d.getDay(), inMonth: d.getMonth() === m });
    }
    while (cells.length > 35 && cells.slice(-7).every(c => !c.inMonth)) cells.splice(-7, 7);
    return cells;
  }
  function calendarHtml(ctx) {
    const { y, m } = ui.calMonth;
    const cells = buildMonthGrid(y, m);
    const today = todayStr();
    const sel = ui.selectedDate;
    const cellHtml = cells.map(c => {
      const s = getDayStats(c.date);
      const cls = ['cal-cell'];
      if (!c.inMonth) cls.push('is-out');
      if (c.dow === 0) cls.push('is-sun');
      if (c.dow === 6) cls.push('is-sat');
      if (c.date === today) cls.push('is-today');
      if (c.date === sel) cls.push('is-selected');
      if (s.count > 0) cls.push(s.net > 0 ? 'has-pos' : s.net < 0 ? 'has-neg' : 'has-zero');
      const cats = [];
      s.records.forEach(r => { const id = r.categoryId; if (!cats.includes(id)) cats.push(id); });
      const dots = cats.slice(0, 4).map(id => `<i style="background:${catOf(id).color}"></i>`).join('');
      return `<button type="button" class="${cls.join(' ')}" data-action="pick-day" data-date="${c.date}" aria-label="${c.date} ${s.count ? '순 가치 ' + formatWon(s.net) : '기록 없음'}" aria-pressed="${c.date === sel}">
        <span class="cal-num">${c.day}</span>
        ${s.count > 0 ? `<span class="cal-net ${valueClass(s.net)}">${formatCompactWon(s.net)}</span><span class="cal-dots">${dots}</span>` : ''}
      </button>`;
    }).join('');
    const sd = getDayStats(sel);
    const selRecs = sd.records.slice().sort((a, b) => toMin(a.start) - toMin(b.start));
    const dayList = selRecs.length
      ? `<div class="cal-day-list">${selRecs.map(r => { const c = catOf(r.categoryId); const v = recordValue(r); return `<div class="cal-day-item"><span>${esc(r.start)}</span><strong><i style="display:inline-block;width:6px;height:6px;border-radius:50%;background:${c.color};margin-right:5px;vertical-align:middle"></i>${esc(r.title)}</strong><em class="${valueClass(v)}">${formatWon(v)}</em></div>`; }).join('')}</div>`
      : '';
    return `<section class="card cal-card">
      <div class="card-head"><div><p class="eyebrow">CALENDAR</p><h2>월간 캘린더</h2></div><span class="hand">날짜별 순 가치 한눈에</span></div>
      <div class="cal-head">
        <h3>${y}년 ${m + 1}월</h3>
        <div class="cal-nav">
          <button type="button" class="icon-btn sm" data-action="cal-prev" aria-label="이전 달">${I.chevL}</button>
          <button type="button" class="chip-btn" data-action="cal-today">오늘</button>
          <button type="button" class="icon-btn sm" data-action="cal-next" aria-label="다음 달">${I.chevR}</button>
        </div>
      </div>
      <div class="cal-dow">${WEEKDAYS.map(w => `<span>${w}</span>`).join('')}</div>
      <div class="cal-grid">${cellHtml}</div>
      <div class="cal-detail">
        <div class="cal-detail-head">
          <strong>${esc(formatShortDateKo(sel))}${sel === today ? ' · 오늘' : ''}</strong>
          ${ctx === 'plan' ? `<button type="button" class="link-btn" data-action="open-day" data-date="${sel}">이 날 기록 보기 ${I.arrowRight}</button>` : ''}
        </div>
        <div class="cal-detail-stats">
          <span>기록 <b>${sd.count}개</b></span><span>기록 시간 <b>${formatDuration(sd.minutes)}</b></span><span>순 가치 <b class="${valueClass(sd.net)}">${formatWon(sd.net)}</b></span>
        </div>
        ${dayList}
      </div>
    </section>`;
  }
  function renderTodayCalendar() {
    const el = $('#slot-today-calendar');
    if (el) el.innerHTML = calendarHtml('today');
  }
  function renderPlanCalendar() {
    const el = $('#slot-plan-calendar');
    if (el) el.innerHTML = calendarHtml('plan');
  }
  function renderCalendars() {
    renderTodayCalendar();
    renderPlanCalendar();
  }

  // ───────────────────────── todos & habits cards ─────────────────────────
  function todoHtml(t) {
    const cat = catOf(t.categoryId);
    const rec = t.linkedRecordId ? state.records.find(r => r.id === t.linkedRecordId) : null;
    let zone = '';
    if (t.done) {
      if (rec) {
        const dur = durationMinutes(rec.start, rec.end), v = recordValue(rec);
        zone = `<div class="todo-link-zone"><span class="todo-linkdone">${I.check}<span>${formatDuration(dur)} 기록됨 · ${formatWon(v)}</span><button type="button" data-action="edit-record" data-id="${rec.id}">수정</button></span></div>`;
      } else if (ui.todoLink === t.id) {
        zone = `<div class="todo-link-zone"><div class="todo-linkbar" data-todo-link="${t.id}">
          <span class="hand">몇 분 썼나요?</span>
          ${[15, 30, 60].map(m => `<button type="button" class="chip-btn" data-action="link-todo" data-id="${t.id}" data-min="${m}">${m === 60 ? '1시간' : m + '분'}</button>`).join('')}
          <input type="number" inputmode="numeric" min="1" max="1439" placeholder="직접" aria-label="직접 분 입력">
          <button type="button" class="chip-btn" data-action="link-todo-custom" data-id="${t.id}">기록</button>
          <button type="button" class="chip-btn" data-action="close-todo-link" aria-label="닫기">${I.x}</button>
        </div></div>`;
      } else {
        zone = `<div class="todo-link-zone"><button type="button" class="todo-linkopen" data-action="open-todo-link" data-id="${t.id}">${I.plus} 시간 기록으로 연결하기</button></div>`;
      }
    }
    return `<li class="todo-item ${t.done ? 'done' : ''}">
      <div class="todo-row">
        <button type="button" class="tick" role="checkbox" aria-checked="${t.done ? 'true' : 'false'}" aria-label="${esc(t.title)} 완료" data-action="toggle-todo" data-id="${t.id}">${I.check}</button>
        <span class="todo-title">${esc(t.title)}</span>
        <span class="todo-cat" style="--cat:${cat.color}"><i></i>${esc(cat.name)}</span>
        <button type="button" class="icon-btn sm" data-action="delete-todo" data-id="${t.id}" aria-label="할 일 삭제">${I.trash}</button>
      </div>
      ${zone}
    </li>`;
  }
  function todosCardHtml(ctx) {
    const date = ui.selectedDate;
    const isToday = date === todayStr();
    const todos = state.todos.filter(t => t.date === date).sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));
    const title = ctx === 'today' ? '오늘의 할 일' : (isToday ? '오늘의 할 일' : `${formatShortDateKo(date)} 할 일`);
    const defCat = state.categories.find(c => c.id === 'cat-work') || state.categories[0];
    const options = state.categories.map(c => `<option value="${c.id}" ${defCat && c.id === defCat.id ? 'selected' : ''}>${esc(c.name)}</option>`).join('');
    const doneCount = todos.filter(t => t.done).length;
    return `<section class="card">
      <div class="card-head"><div><p class="eyebrow">TO-DO</p><h2>${esc(title)}</h2></div><span class="hand">${todos.length ? `${doneCount}/${todos.length} 완료 · 체크 → 기록 연결` : '작은 할 일부터'}</span></div>
      <form class="todo-add" data-form="todo-add" autocomplete="off">
        <input type="text" name="todo-title" placeholder="할 일을 적어 보세요" maxlength="80" aria-label="할 일 내용">
        <select name="todo-cat" aria-label="할 일 카테고리">${options}</select>
        <button type="submit" class="btn primary sm">${I.plus} 추가</button>
      </form>
      ${todos.length
        ? `<ul class="todo-list">${todos.map(todoHtml).join('')}</ul>`
        : `<div class="empty-state"><span class="hand">할 일을 적어 두고, 끝나면 체크해 보세요</span>체크하는 순간 몇 분 썼는지 물어보고 시간 기록으로 이어드려요.</div>`}
    </section>`;
  }
  function habitsCardHtml(ctx) {
    const date = ui.selectedDate;
    const isToday = date === todayStr();
    const title = ctx === 'today' ? '오늘의 습관' : '습관 트래커';
    const days = [];
    for (let i = 6; i >= 0; i--) days.push(addDaysStr(date, -i));
    const rows = state.habits.map(h => {
      const done = isHabitDone(date, h.id);
      const dots = days.map(d => `<i class="${isHabitDone(d, h.id) ? 'on' : ''} ${d === date ? 'today' : ''}" title="${d}"></i>`).join('');
      const streak = habitStreak(h.id, date);
      return `<li class="habit-item">
        <button type="button" class="tick" role="checkbox" aria-checked="${done ? 'true' : 'false'}" aria-label="${esc(h.name)} 완료" data-action="toggle-habit" data-id="${h.id}">${I.check}</button>
        <span class="habit-name">${esc(h.name)}</span>
        <span class="habit-dots" aria-label="최근 7일 기록">${dots}</span>
        <span class="habit-streak">${streak ? `${streak}일` : '—'}</span>
        <button type="button" class="icon-btn sm" data-action="delete-habit" data-id="${h.id}" aria-label="${esc(h.name)} 삭제">${I.trash}</button>
      </li>`;
    }).join('');
    return `<section class="card">
      <div class="card-head"><div><p class="eyebrow">HABITS</p><h2>${esc(title)}</h2></div><span class="hand">${isToday ? '매일 작게, 꾸준히' : formatShortDateKo(date) + ' 기준'}</span></div>
      ${state.habits.length ? `<ul class="habit-list">${rows}</ul>` : `<div class="empty-state"><span class="hand">아직 습관이 없어요</span>매일 지키고 싶은 습관을 아래에서 추가해 보세요.</div>`}
      <form class="habit-add" data-form="habit-add" autocomplete="off">
        <input type="text" name="habit-name" placeholder="새 습관 (예: 영어 10분, 운동, 물 마시기)" maxlength="30" aria-label="새 습관 이름">
        <button type="submit" class="btn primary sm">${I.plus} 추가</button>
      </form>
      <p class="habit-hint">점 7개는 선택한 날까지 최근 7일 기록이에요. 오른쪽 숫자는 이어서 지킨 연속 일수.</p>
    </section>`;
  }
  function renderTodayTodos() { const el = $('#slot-today-todos'); if (el) el.innerHTML = todosCardHtml('today'); }
  function renderTodayHabits() { const el = $('#slot-today-habits'); if (el) el.innerHTML = habitsCardHtml('today'); }
  function renderPlanHero() {
    const el = $('#plan-hero');
    if (!el) return;
    el.innerHTML = `<div class="view-head">
      <div><p class="eyebrow">PLAN</p><h1>캘린더 · 할 일 · 습관</h1></div>
      <span class="plan-date-badge">${I.calendar} ${esc(formatShortDateKo(ui.selectedDate))}${ui.selectedDate === todayStr() ? ' · 오늘' : ''}</span>
    </div>`;
  }
  function renderPlanTodos() { const el = $('#slot-plan-todos'); if (el) el.innerHTML = todosCardHtml('plan'); }
  function renderPlanHabits() { const el = $('#slot-plan-habits'); if (el) el.innerHTML = habitsCardHtml('plan'); }

  // ───────────────────────── report ─────────────────────────
  function periodRange() {
    const anchor = fromDateStr(ui.report.anchor || todayStr());
    if (ui.report.period === 'month') {
      const y = anchor.getFullYear(), m = anchor.getMonth();
      const last = new Date(y, m + 1, 0).getDate();
      const days = [];
      for (let d = 1; d <= last; d++) days.push(toDateStr(new Date(y, m, d)));
      return { days, label: `${y}년 ${m + 1}월`, unit: 'month' };
    }
    const dow = (anchor.getDay() + 6) % 7; // Mon = 0
    const start = new Date(anchor.getFullYear(), anchor.getMonth(), anchor.getDate() - dow);
    const days = [];
    for (let i = 0; i < 7; i++) days.push(toDateStr(new Date(start.getFullYear(), start.getMonth(), start.getDate() + i)));
    const a = fromDateStr(days[0]), b = fromDateStr(days[6]);
    let label;
    if (a.getFullYear() !== b.getFullYear()) label = `${a.getFullYear()}년 ${a.getMonth() + 1}월 ${a.getDate()}일 – ${b.getFullYear()}년 ${b.getMonth() + 1}월 ${b.getDate()}일`;
    else if (a.getMonth() !== b.getMonth()) label = `${a.getFullYear()}년 ${a.getMonth() + 1}월 ${a.getDate()}일 – ${b.getMonth() + 1}월 ${b.getDate()}일`;
    else label = `${a.getFullYear()}년 ${a.getMonth() + 1}월 ${a.getDate()}일 – ${b.getDate()}일`;
    return { days, label, unit: 'week' };
  }
  function shiftReport(dir) {
    if (ui.report.period === 'month') {
      const a = fromDateStr(ui.report.anchor || todayStr());
      const d = new Date(a.getFullYear(), a.getMonth() + dir, 1);
      ui.report.anchor = toDateStr(d);
    } else {
      ui.report.anchor = addDaysStr(ui.report.anchor || todayStr(), dir * 7);
    }
    renderReport();
  }
  function periodStats(range) {
    let invest = 0, spend = 0, minutes = 0, count = 0, activeDays = 0;
    let invMin = 0, spdMin = 0, neuMin = 0;
    const catMap = new Map();
    const daily = [];
    range.days.forEach(day => {
      const s = getDayStats(day);
      daily.push({ date: day, net: s.net, count: s.count, minutes: s.minutes });
      invest += s.invest; spend += s.spend; minutes += s.minutes; count += s.count;
      if (s.count > 0) activeDays++;
      s.records.forEach(r => {
        const cat = catOf(r.categoryId);
        const w = Number(cat.weight) || 0;
        const dur = durationMinutes(r.start, r.end);
        if (w > 0) invMin += dur; else if (w < 0) spdMin += dur; else neuMin += dur;
        if (!catMap.has(r.categoryId)) catMap.set(r.categoryId, { id: r.categoryId, minutes: 0, value: 0, count: 0 });
        const o = catMap.get(r.categoryId);
        o.minutes += dur; o.value += recordValue(r); o.count++;
      });
    });
    return { invest, spend, net: invest + spend, minutes, count, activeDays, invMin, spdMin, neuMin, cats: Array.from(catMap.values()), daily };
  }
  function searchMatches(q) {
    q = String(q || '').trim().toLowerCase();
    if (!q) return [];
    return state.records.filter(r => {
      const cat = catOf(r.categoryId);
      return String(r.title).toLowerCase().includes(q) || String(r.memo || '').toLowerCase().includes(q) || String(cat.name).toLowerCase().includes(q);
    }).sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : toMin(b.start) - toMin(a.start)));
  }
  function searchResultsHtml() {
    const q = ui.report.q || '';
    if (!q.trim()) return { meta: '행동 제목 · 한 줄 메모 · 카테고리 이름으로 전체 기간의 기록을 찾아볼 수 있어요.', html: '' };
    const results = searchMatches(q);
    const shown = results.slice(0, 50);
    const html = shown.map(r => {
      const cat = catOf(r.categoryId);
      const v = recordValue(r);
      return `<button type="button" class="search-item" data-action="open-date" data-date="${r.date}">
        <span class="search-date">${formatShortDateKo(r.date)}<br>${esc(r.start)}~${esc(r.end)}</span>
        <span class="search-body">
          <span class="search-title">${esc(r.title)}</span>
          ${r.memo ? `<span class="search-memo">${esc(r.memo)}</span>` : ''}
          <span class="search-meta-line" style="color:${cat.color}">● ${esc(cat.name)} · ${formatDuration(durationMinutes(r.start, r.end))}</span>
        </span>
        <span class="search-val ${valueClass(v)}">${formatWon(v)}</span>
      </button>`;
    }).join('');
    return {
      meta: `‘${esc(q.trim())}’ 검색 결과 ${results.length}개${results.length > 50 ? ' (최근 50개 표시)' : ''}`,
      html: results.length ? html : `<div class="empty-state"><span class="hand">찾는 기록이 없어요</span>다른 키워드로 검색해 보세요.</div>`
    };
  }
  function renderSearchResults() {
    const metaEl = $('#search-meta'), resEl = $('#search-results');
    if (!metaEl || !resEl) return;
    const r = searchResultsHtml();
    metaEl.innerHTML = r.meta;
    resEl.innerHTML = r.html;
  }
  function renderReport() {
    const el = $('#slot-report');
    if (!el) return;
    const range = periodRange();
    const ps = periodStats(range);
    const n = range.days.length;
    const maxAbs = Math.max(1, ...ps.daily.map(d => Math.abs(d.net)));
    const today = todayStr();
    const barsHtml = ps.daily.map((d, i) => {
      const dd = fromDateStr(d.date);
      const abs = Math.abs(d.net);
      const h = d.net === 0 ? 0 : Math.max(4, Math.round(abs / maxAbs * 100));
      const showLabel = range.unit === 'week' || dd.getDate() === 1 || dd.getDate() % 5 === 0 || dd.getDate() === dd.getDate() && i === n - 1 || d.date === today;
      const cls = ['bar-col'];
      if (d.date === today) cls.push('is-today');
      const top = d.net > 0 ? `<em class="bar-val">${formatCompactWon(d.net)}</em><i class="bar pos" style="height:${h}%"></i>` : (d.net === 0 && d.count ? `<i class="bar zero-bar"></i>` : '');
      const bottom = d.net < 0 ? `<i class="bar neg" style="height:${h}%"></i><em class="bar-val">${formatCompactWon(d.net)}</em>` : '';
      return `<div class="${cls.join(' ')}" title="${d.date} · ${d.count ? formatWon(d.net) : '기록 없음'}">
        <div class="bar-half top"><div class="bar-inner top">${top}</div></div>
        <div class="bar-half bottom"><div class="bar-inner bottom">${bottom}</div></div>
        <div class="bar-label ${showLabel ? 'show' : ''}"><strong>${WEEKDAYS[dd.getDay()]}</strong><span>${dd.getDate()}</span></div>
      </div>`;
    }).join('');
    const totalMin = ps.minutes || 0;
    const pct = v => totalMin ? Math.round(v / totalMin * 100) : 0;
    const catsHtml = ps.cats.slice().sort((a, b) => b.minutes - a.minutes).map(o => {
      const cat = catOf(o.id);
      const share = totalMin ? Math.round(o.minutes / totalMin * 100) : 0;
      return `<div class="bd-row" style="--cat:${cat.color}">
        <div class="bd-top"><span class="bd-dot"></span><span class="bd-name">${esc(cat.name)}</span><span class="bd-weight">${cat.weight > 0 ? '+' : ''}${cat.weight}배</span></div>
        <span class="bd-val ${valueClass(o.value)}">${formatWon(o.value)}</span>
        <span class="bd-bar"><i style="width:${Math.max(2, share)}%"></i></span>
        <span class="bd-time">${formatDuration(o.minutes)} · ${share}% · ${o.count}회</span>
      </div>`;
    }).join('');
    const avgPerActive = ps.activeDays ? Math.round(ps.net / ps.activeDays) : 0;
    const search = searchResultsHtml();
    el.innerHTML = `<div class="view-head">
        <div><p class="eyebrow">REPORT</p><h1>시간 리포트</h1></div>
        <span class="sub">시간을 얼마나 잘 썼는지 돌아보기</span>
      </div>
      <div class="report-controls">
        <div class="seg" role="tablist" aria-label="기간 선택">
          <button type="button" class="${ui.report.period === 'week' ? 'active' : ''}" data-action="report-period" data-period="week">주간</button>
          <button type="button" class="${ui.report.period === 'month' ? 'active' : ''}" data-action="report-period" data-period="month">월간</button>
        </div>
        <div class="period-nav">
          <button type="button" class="icon-btn sm" data-action="report-prev" aria-label="이전 기간">${I.chevL}</button>
          <span class="period-label">${esc(range.label)}</span>
          <button type="button" class="icon-btn sm" data-action="report-next" aria-label="다음 기간">${I.chevR}</button>
        </div>
        <button type="button" class="chip-btn" data-action="report-reset">이번 ${ui.report.period === 'week' ? '주' : '달'}</button>
      </div>

      <div class="report-stats">
        <div class="rstat hero"><small>순 시간 가치</small><strong>${formatWon(ps.net)}</strong><span>투자 ${formatWon(ps.invest)} · 지출 ${formatWon(ps.spend)}</span></div>
        <div class="rstat"><small>총 투자</small><strong class="pos">${formatWon(ps.invest)}</strong><span>가치가 오른 시간</span></div>
        <div class="rstat"><small>총 지출</small><strong class="${ps.spend < 0 ? 'neg' : 'zero'}">${formatWon(ps.spend)}</strong><span>지출로 남은 시간</span></div>
        <div class="rstat"><small>기록 시간</small><strong>${formatDuration(ps.minutes)}</strong><span>기록 ${ps.count}개 · 기록한 날 ${ps.activeDays}일</span></div>
      </div>

      <div class="card" style="margin-bottom:22px">
        <div class="card-head"><div><p class="eyebrow">DAILY NET</p><h2>일별 순 가치</h2></div><span class="hand">${ps.activeDays ? `기록한 날 하루 평균 ${formatWon(avgPerActive)}` : '기록이 없어요'}</span></div>
        <div class="bars ${range.unit === 'month' ? 'many' : ''}" style="--n:${n}">${barsHtml}</div>
        <div class="bar-note"><span><i style="background:var(--pos)"></i>투자 우세</span><span><i style="background:var(--neg)"></i>지출 우세</span><span style="margin-left:auto">0선 기준 위아래로 표시</span></div>
      </div>

      <div class="report-2col">
        <section class="card">
          <div class="card-head"><div><p class="eyebrow">TIME BALANCE</p><h2>시간의 균형</h2></div><span class="hand">${formatDuration(ps.minutes)} 기록</span></div>
          ${totalMin ? `<div class="balance-bar" aria-hidden="true">
              <i style="width:${pct(ps.invMin)}%;background:var(--pos)"></i><i style="width:${pct(ps.neuMin)}%;background:var(--line-2)"></i><i style="width:${pct(ps.spdMin)}%;background:var(--neg)"></i>
            </div>
            <div class="balance-legend">
              <div><small>● 투자 시간</small><strong class="pos">${formatDuration(ps.invMin)}</strong><small>${pct(ps.invMin)}%</small></div>
              <div><small>● 중립 시간</small><strong>${formatDuration(ps.neuMin)}</strong><small>${pct(ps.neuMin)}%</small></div>
              <div><small>● 지출 시간</small><strong class="neg">${formatDuration(ps.spdMin)}</strong><small>${pct(ps.spdMin)}%</small></div>
            </div>
            <p class="card-sub" style="margin-top:12px">${ps.invMin + ps.spdMin > 0 ? (ps.invMin >= ps.spdMin ? `이 기간에는 투자 시간이 지출 시간보다 ${formatDuration(Math.abs(ps.invMin - ps.spdMin))} 더 많아요.` : `이 기간에는 지출 시간이 투자 시간보다 ${formatDuration(Math.abs(ps.invMin - ps.spdMin))} 더 많아요. 다음 기간에는 조금 더 투자해 볼까요?`) : '배율이 0인 시간만 기록되어 있어요.'}</p>`
            : `<div class="empty-state"><span class="hand">이 기간에는 기록이 없어요</span>기간을 옮기거나 기록을 남겨 보세요.</div>`}
        </section>
        <section class="card">
          <div class="card-head"><div><p class="eyebrow">BY CATEGORY</p><h2>카테고리별 분석</h2></div><span class="hand">${ps.cats.length}개 카테고리</span></div>
          ${ps.cats.length ? `<div class="breakdown">${catsHtml}</div>` : `<div class="empty-state"><span class="hand">아직 분석할 기록이 없어요</span>기록이 쌓이면 카테고리별 시간과 가치를 보여드려요.</div>`}
        </section>
      </div>

      <section class="card">
        <div class="card-head"><div><p class="eyebrow">SEARCH</p><h2>기록 검색</h2></div><span class="hand">메모와 행동으로 찾기</span></div>
        <div class="search-box">${I.search}<input class="search-input" type="search" data-report-search value="${esc(ui.report.q || '')}" placeholder="예: 릴스, 영어, 로고, 클라이언트…" aria-label="기록 검색"></div>
        <p class="search-meta" id="search-meta">${search.meta}</p>
        <div class="search-results" id="search-results">${search.html}</div>
      </section>`;
  }

  // ───────────────────────── settings ─────────────────────────
  function syncBannerHtml(st) {
    const cfg = window.TimePlannerSync ? window.TimePlannerSync.getConfig() : null;
    const mode = st.mode || 'local';
    let title = '로컬 모드', desc = '이 기기(브라우저)에만 저장하고 있어요. 아래에 Supabase 정보를 넣으면 기기끼리 자동으로 동기화돼요.';
    if (cfg) {
      if (mode === 'connected') {
        title = '클라우드 동기화 연결됨';
        desc = st.lastSyncAt ? `마지막 동기화 ${formatAgo(st.lastSyncAt)} · 바뀐 내용은 자동으로 주고받아요.` : '연결됐어요. 첫 동기화를 준비하고 있어요.';
      } else if (mode === 'syncing') { title = '동기화 중…'; desc = '클라우드와 주고받는 중이에요.'; }
      else if (mode === 'offline') { title = '오프라인'; desc = '인터넷에 연결되면 자동으로 동기화를 다시 시도해요.'; }
      else if (mode === 'error') { title = '동기화 오류'; desc = `${st.error || '알 수 없는 오류'} · Project URL · Anon Key · 테이블을 확인해 주세요.`; }
    }
    return `<span class="sync-dot"></span><div><strong>${esc(title)}</strong>${esc(desc)}</div>`;
  }
  function updateStatusUI() {
    if (!window.TimePlannerSync) return;
    const st = window.TimePlannerSync.getStatus();
    const cfg = window.TimePlannerSync.getConfig();
    let label = '로컬 모드', mode = 'local';
    if (cfg) {
      const map = { connected: '동기화됨', syncing: '동기화 중', error: '동기화 오류', offline: '오프라인', local: '로컬 모드' };
      label = map[st.mode] || '동기화됨';
      mode = st.mode || 'connected';
    }
    $$('[data-sync-chip]').forEach(el => {
      el.dataset.mode = mode;
      el.innerHTML = `<span class="sync-dot"></span><span>${esc(label)}</span>`;
    });
    $$('[data-sync-banner]').forEach(el => {
      el.dataset.mode = st.mode || 'local';
      el.innerHTML = syncBannerHtml(st);
    });
  }
  function renderSettings() {
    const el = $('#slot-settings');
    if (!el) return;
    const rate = Number(state.settings.hourlyRate) || 0;
    const st = window.TimePlannerSync ? window.TimePlannerSync.getStatus() : { mode: 'local' };
    const cfg = window.TimePlannerSync ? window.TimePlannerSync.getConfig() : null;
    const catRows = state.categories.map(c => {
      const w = Number(c.weight) || 0;
      return `<div class="cat-edit-row" data-cat-id="${c.id}">
        <input class="cat-color" type="color" value="${c.color}" data-cat-field="color" data-id="${c.id}" aria-label="${esc(c.name)} 색상">
        <div class="cat-name-col">
          <input class="cat-name-input" type="text" value="${esc(c.name)}" maxlength="30" data-cat-field="name" data-id="${c.id}" aria-label="카테고리 이름">
          <span class="cat-rate-hint">시간당 ${formatWon(Math.round(rate * w))} · ${w > 0 ? '+' : ''}${w}배</span>
        </div>
        <span class="cat-weight-wrap"><input type="number" step="0.5" min="-10" max="10" value="${c.weight}" data-cat-field="weight" data-id="${c.id}" aria-label="${esc(c.name)} 배율"><span>배</span></span>
        <button type="button" class="icon-btn sm" data-action="delete-cat" data-id="${c.id}" aria-label="${esc(c.name)} 삭제">${I.trash}</button>
      </div>`;
    }).join('');
    const newColor = NEW_CAT_COLORS[state.categories.length % NEW_CAT_COLORS.length];
    const fontCards = Object.entries(FONTS).map(([k, f]) => `<button type="button" class="font-card ${state.settings.font === k ? 'active' : ''}" data-action="set-font" data-font="${k}">
        <span class="fc-sample" style="font-family:${f.stack}">시간가치 플래너 Aa 123</span>
        <span class="fc-name">${esc(f.name)}</span>
      </button>`).join('');
    const accentSwatches = Object.entries(ACCENTS).map(([k, a]) => `<button type="button" class="accent-swatch ${state.settings.accent === k ? 'active' : ''}" style="--sw:${a.color}" data-action="set-accent" data-accent="${k}" aria-label="${a.name}" title="${a.name}">${state.settings.accent === k ? I.check : ''}</button>`).join('');
    const themeCards = [['light', '라이트', I.sun], ['dark', '다크', I.moon], ['system', '시스템', I.monitor]].map(([m, l, ic]) => `<button type="button" class="opt-card ${state.settings.theme === m ? 'active' : ''}" data-action="set-theme" data-mode="${m}">${ic}${l}</button>`).join('');
    el.innerHTML = `<div class="view-head">
        <div><p class="eyebrow">SETTINGS</p><h1>설정</h1></div>
        <span class="sub">나에게 맞게 조정하는 나의 기준</span>
      </div>
      <div class="settings-wrap">

        <section class="card">
          <div class="card-head"><div><p class="eyebrow">MY RATE</p><h2>나의 기준 시급</h2></div><span class="hand">시간 1시간의 가치</span></div>
          <div class="set-row">
            <label class="rate-field"><input type="text" inputmode="numeric" id="rate-input" value="${rate.toLocaleString('ko-KR')}" aria-label="기준 시급"><span>원 / 시간</span></label>
            <div class="preset-row">${[30000, 50000, 100000, 150000].map(v => `<button type="button" class="chip-btn ${rate === v ? 'active' : ''}" data-action="rate-preset" data-rate="${v}">${v / 10000}만원</button>`).join('')}</div>
          </div>
          <div class="rate-examples">
            <p><span>핵심 작업·딥워크 (+2배) 30분</span><b class="pos">${formatWon(Math.round(rate * 2 * 0.5))}</b></p>
            <p><span>일반 업무 (+1배) 1시간</span><b class="pos">${formatWon(Math.round(rate * 1))}</b></p>
            <p><span>무의식적 릴스·쇼츠 (-2배) 30분</span><b class="neg">${formatWon(Math.round(rate * -2 * 0.5))}</b></p>
          </div>
        </section>

        <section class="card">
          <div class="card-head"><div><p class="eyebrow">CATEGORIES</p><h2>행동 카테고리 · 배율</h2></div><span class="hand">양수는 투자, 음수는 지출</span></div>
          <div class="cat-edit-list">${catRows}</div>
          <form class="new-cat-form" data-form="new-cat" autocomplete="off">
            <input class="cat-color" type="color" name="cat-color" value="${newColor}" aria-label="새 카테고리 색상">
            <input class="cat-name-input" type="text" name="cat-name" placeholder="새 카테고리 이름 (예: 클라이언트 미팅)" maxlength="30">
            <span class="cat-weight-wrap"><input type="number" name="cat-weight" step="0.5" min="-10" max="10" value="1" aria-label="새 카테고리 배율"><span>배</span></span>
            <button type="submit" class="btn primary sm">${I.plus} 추가</button>
          </form>
          <p class="data-note">배율은 시간당 가치에 곱해져요. 예: +2배 카테고리 30분 = 시급 × 2 × 0.5시간. 이름 · 색상 · 배율은 입력칸에서 바로 고칠 수 있고, 바꾸면 모든 기록이 새 기준으로 다시 환산돼요.</p>
        </section>

        <section class="card">
          <div class="card-head"><div><p class="eyebrow">APPEARANCE</p><h2>테마 &amp; 폰트</h2></div><span class="hand">취향대로 꾸미기</span></div>
          <p class="card-sub" style="margin-bottom:8px">모드</p>
          <div class="theme-options">${themeCards}</div>
          <p class="card-sub" style="margin:16px 0 8px">포인트 컬러</p>
          <div class="accent-row">${accentSwatches}</div>
          <p class="card-sub" style="margin:16px 0 8px">폰트</p>
          <div class="font-cards">${fontCards}</div>
        </section>

        <section class="card">
          <div class="card-head"><div><p class="eyebrow">CLOUD SYNC</p><h2>클라우드 동기화 (Supabase)</h2></div><span class="hand">여러 기기에서 이어 쓰기</span></div>
          <div class="sync-banner" data-sync-banner data-mode="${st.mode || 'local'}">${syncBannerHtml(st)}</div>
          <form class="sync-form" data-form="sync-form" autocomplete="off" novalidate>
            <div class="sync-field full"><label for="sync-url">Supabase Project URL</label><input id="sync-url" name="sync-url" type="text" inputmode="url" placeholder="https://xxxx.supabase.co" value="${esc(cfg ? cfg.url : '')}"></div>
            <div class="sync-field full"><label for="sync-key">Anon Key</label><div class="key-wrap"><input id="sync-key" name="sync-key" type="password" placeholder="eyJ... 또는 sb_publishable_..." value="${esc(cfg ? cfg.anonKey : '')}"><button type="button" class="icon-btn" data-action="toggle-key" aria-label="키 보기">${I.eye}</button></div></div>
            <div class="sync-field full"><label for="sync-code">동기화 코드 (여러 기기에 같은 코드 입력)</label><input id="sync-code" name="sync-code" type="text" placeholder="예: sumin-planner-2026" value="${esc(cfg ? cfg.code : '')}"></div>
            <div class="sync-actions" style="grid-column:1 / -1">
              <button type="submit" class="btn primary sm">${I.cloud} 연결 및 동기화</button>
              ${cfg ? `<button type="button" class="btn ghost sm" data-action="sync-now">${I.refresh} 지금 동기화</button><button type="button" class="btn ghost sm" data-action="sync-disconnect">연결 해제</button>` : ''}
            </div>
          </form>
          <details class="sql-help">
            <summary>Supabase 테이블 만들기 (SQL 복사)</summary>
            <p>Supabase 대시보드 → SQL Editor 에서 아래 SQL을 한 번 실행한 뒤, 이 화면에 Project URL · Anon Key · 동기화 코드를 입력하세요. 동기화 코드는 이 기기에서 SHA-256 해시로 바뀌어 행 ID로만 저장되므로, 서버에는 코드 원문이 남지 않아요. 큰 JSON이 오가면 표 형식은 그대로 두고 RLS로 anon 접근을 허용합니다 — 개인용으로는 이 설정 그대로 쓸 수 있고, 더 강한 보안이 필요하면 Supabase Auth 로그인과 사용자별 정책을 추가하면 됩니다.</p>
            <div class="code-block"><pre>${esc(SQL_SNIPPET)}</pre><button type="button" class="btn" data-action="copy-sql">${I.check} 복사</button></div>
          </details>
        </section>

        <section class="card">
          <div class="card-head"><div><p class="eyebrow">DATA</p><h2>백업 &amp; 복원</h2></div><span class="hand">JSON으로 안전하게</span></div>
          <div class="data-actions">
            <button type="button" class="btn ghost sm" data-action="export-json">${I.download} JSON 내보내기</button>
            <button type="button" class="btn ghost sm" data-action="import-json">${I.upload} JSON 가져오기</button>
            <button type="button" class="btn ghost sm" data-action="reset-all" style="color:var(--neg);border-color:color-mix(in srgb, var(--neg) 40%, transparent)">${I.trash} 전체 초기화</button>
          </div>
          <p class="data-note">기록 ${state.records.length}개 · 할 일 ${state.todos.length}개 · 습관 ${state.habits.length}개 · 카테고리 ${state.categories.length}개. 기록은 이 브라우저(localStorage)에 즉시 저장되고, 내보낸 JSON 파일로 다른 기기에서 그대로 복원할 수 있어요.</p>
        </section>

        <section class="card">
          <div class="card-head"><div><p class="eyebrow">INSTALL</p><h2>홈 화면에 추가</h2></div><span class="hand">단독 앱처럼 쓰기</span></div>
          <p class="card-sub">이 주소를 https 또는 localhost로 열면, 아래 방법으로 홈 화면에 추가해 전체 화면 앱처럼 쓸 수 있어요. 한 번 열어 두면 인터넷이 없어도 기록돼요.</p>
          ${deferredPrompt ? `<button type="button" class="btn primary sm" data-action="install-app" style="margin-top:10px">${I.download} 앱으로 설치</button>` : ''}
          <div class="install-steps">
            <div><strong>iPhone · iPad (Safari)</strong>공유 버튼을 누르고 → ‘홈 화면에 추가’를 선택하세요.</div>
            <div><strong>Android · 크롬</strong>주소창 오른쪽 메뉴(⋮) → ‘앱 설치’ 또는 ‘홈 화면에 추가’.</div>
            <div><strong>데스크톱 크롬 · 엣지</strong>주소창 오른쪽의 설치 아이콘을 누르면 앱 창으로 열려요.</div>
            <div><strong>Mac Safari</strong>파일 → ‘Dock에 추가’로 앱처럼 고정할 수 있어요.</div>
          </div>
          <p class="about-line">시간가치 플래너 v${APP_VERSION} · 오프라인에서도 기록되고, 클라우드를 연결하면 기기끼리 자동으로 동기화돼요.</p>
        </section>
      </div>`;
    updateStatusUI();
  }

  // ───────────────────────── master render ─────────────────────────
  function render() {
    applyAppearance();
    document.documentElement.dataset.view = ui.view;
    $$('.view').forEach(v => v.classList.toggle('active', v.id === 'view-' + ui.view));
    $$('.top-tabs [data-action="nav"], .bottom-tabs [data-action="nav"]').forEach(b => {
      const on = b.dataset.view === ui.view;
      b.classList.toggle('active', on);
      if (on) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
    });
    const activeEl = document.activeElement;
    const activeKey = activeEl && activeEl.dataset ? activeEl.dataset.composer : null;
    const selStart = activeEl && activeEl.setSelectionRange && (activeEl.type === 'text' || activeEl.type === 'search') ? (() => { try { return [activeEl.selectionStart, activeEl.selectionEnd]; } catch (e) { return null; } })() : null;
    renderHero();
    renderComposer();
    renderTimeline();
    renderTodayTodos();
    renderTodayHabits();
    renderSummary();
    renderChart();
    renderTodayCalendar();
    renderPlanHero();
    renderPlanCalendar();
    renderPlanTodos();
    renderPlanHabits();
    renderReport();
    renderSettings();
    updateStatusUI();
    // restore composer input focus (e.g. after sync re-render)
    if (activeKey) {
      const el = $(`#slot-composer [data-composer="${activeKey}"]`);
      if (el) {
        el.focus({ preventScroll: true });
        if (selStart && el.setSelectionRange) { try { el.setSelectionRange(selStart[0], selStart[1]); } catch (e) { /* noop */ } }
      }
    }
  }

  // ───────────────────────── events ─────────────────────────
  function handleClick(e) {
    const el = e.target.closest('[data-action]');
    if (!el) return;
    const action = el.dataset.action;
    const id = el.dataset.id;
    switch (action) {
      case 'nav': setView(el.dataset.view); break;
      case 'toggle-theme': setTheme(resolvedTheme() === 'dark' ? 'light' : 'dark'); break;
      case 'prev-day': selectDate(addDaysStr(ui.selectedDate, -1)); break;
      case 'next-day': selectDate(addDaysStr(ui.selectedDate, 1)); break;
      case 'go-today': selectDate(todayStr(), { scrollTop: false }); break;
      case 'pick-category': ui.composer.categoryId = id; renderComposer(); break;
      case 'quick-duration': ui.composer.end = addMinutes(ui.composer.start, Number(el.dataset.min)); syncComposerInputs(); break;
      case 'cancel-edit': resetComposerFresh(); render(); break;
      case 'edit-record': startEditRecord(id); break;
      case 'delete-record': deleteRecordWithUndo(id); break;
      case 'toggle-todo': toggleTodo(id); break;
      case 'delete-todo': deleteWithUndo('todos', id, '할 일'); break;
      case 'open-todo-link': ui.todoLink = id; render(); break;
      case 'close-todo-link': ui.todoLink = null; render(); break;
      case 'link-todo': linkTodo(id, Number(el.dataset.min)); break;
      case 'link-todo-custom': {
        const bar = el.closest('[data-todo-link]');
        const inp = bar && bar.querySelector('input');
        const v = inp ? parseInt(inp.value, 10) : NaN;
        if (!isFinite(v) || v < 1) { showToast('분을 숫자로 입력해 주세요'); if (inp) inp.focus(); break; }
        linkTodo(id, Math.min(1439, v));
        break;
      }
      case 'toggle-habit': toggleHabit(id); break;
      case 'delete-habit': deleteWithUndo('habits', id, '습관'); break;
      case 'cal-prev': shiftMonth(-1); break;
      case 'cal-next': shiftMonth(1); break;
      case 'cal-today': selectDate(todayStr()); break;
      case 'pick-day': selectDate(el.dataset.date); break;
      case 'open-day': openDate(el.dataset.date || ui.selectedDate); break;
      case 'report-period': ui.report.period = el.dataset.period; ui.report.anchor = ui.report.anchor || todayStr(); renderReport(); break;
      case 'report-prev': shiftReport(-1); break;
      case 'report-next': shiftReport(1); break;
      case 'report-reset': ui.report.anchor = todayStr(); renderReport(); break;
      case 'open-date': openDate(el.dataset.date); break;
      case 'set-theme': setTheme(el.dataset.mode); break;
      case 'set-accent': state.settings.accent = el.dataset.accent; state.settingsUpdatedAt = nowTs(); mutate(); break;
      case 'set-font': state.settings.font = el.dataset.font; state.settingsUpdatedAt = nowTs(); mutate(); break;
      case 'rate-preset': state.settings.hourlyRate = Number(el.dataset.rate); state.settingsUpdatedAt = nowTs(); mutate(); break;
      case 'delete-cat': askDeleteCategory(id); break;
      case 'sync-now': doSyncNow(); break;
      case 'sync-disconnect': askDisconnectSync(); break;
      case 'copy-sql': copySql(); break;
      case 'toggle-key': toggleKeyVisibility(el); break;
      case 'export-json': exportJson(); break;
      case 'import-json': { const f = $('#import-file'); if (f) { f.value = ''; f.click(); } break; }
      case 'reset-all': askResetAll(); break;
      case 'install-app': doInstall(); break;
      case 'toast-action': { const fn = toastAction; hideToast(); if (fn) fn(); break; }
      case 'modal-close': closeModal(); break;
      case 'modal-confirm': { const fn = modalState && modalState.onConfirm; closeModal(); if (fn) fn(); break; }
      case 'modal-backdrop': if (e.target === el) closeModal(); break;
      default: break;
    }
  }
  function handleInput(e) {
    const t = e.target;
    if (!t || !t.dataset) return;
    if (t.dataset.composer === 'title') { ui.composer.title = t.value; }
    else if (t.dataset.composer === 'memo') { ui.composer.memo = t.value; }
    else if (t.hasAttribute('data-report-search')) { ui.report.q = t.value; renderSearchResults(); }
  }
  function handleChange(e) {
    const t = e.target;
    if (!t || !t.dataset) return;
    if (t.id === 'rate-input') {
      const digits = String(t.value).replace(/[^\d]/g, '');
      if (!digits) { t.value = state.settings.hourlyRate.toLocaleString('ko-KR'); return; }
      const n = Number(digits);
      if (!isFinite(n) || n < 0) { t.value = state.settings.hourlyRate.toLocaleString('ko-KR'); return; }
      const clamped = Math.min(10000000, Math.round(n));
      if (clamped === state.settings.hourlyRate) { t.value = clamped.toLocaleString('ko-KR'); return; }
      state.settings.hourlyRate = clamped;
      state.settingsUpdatedAt = nowTs();
      mutate();
    } else if (t.dataset.catField) {
      updateCategoryField(t);
    } else if (t.dataset.composer === 'start') {
      const prevDur = durationMinutes(ui.composer.start, ui.composer.end);
      const newStart = t.value || ui.composer.start;
      ui.composer.start = newStart;
      if (prevDur > 0) ui.composer.end = addMinutes(newStart, prevDur);
      syncComposerInputs();
    } else if (t.dataset.composer === 'end') {
      ui.composer.end = t.value || ui.composer.end;
      syncComposerInputs();
    } else if (t.dataset.action === 'custom-duration') {
      const n = parseInt(t.value, 10);
      if (isFinite(n) && n >= 1 && n <= 1439) {
        ui.composer.end = addMinutes(ui.composer.start, n);
        syncComposerInputs();
      } else {
        t.value = '';
        updateComposerPreview();
      }
    } else if (t.id === 'import-file') {
      const f = t.files && t.files[0];
      if (f) handleImportFile(f);
      t.value = '';
    }
  }
  function handleSubmit(e) {
    const form = e.target;
    if (!form || !form.dataset || !form.dataset.form) return;
    e.preventDefault();
    const name = form.dataset.form;
    if (name === 'composer') submitComposer();
    else if (name === 'todo-add') submitTodo(form);
    else if (name === 'habit-add') submitHabit(form);
    else if (name === 'new-cat') submitNewCat(form);
    else if (name === 'sync-form') submitSyncForm(form);
  }
  function handleKeydown(e) {
    if (e.key === 'Escape') {
      if (modalState) closeModal();
      else if (toastAction) hideToast();
    }
  }

  // ───────────────────────── service worker ─────────────────────────
  function registerSW() {
    if (!('serviceWorker' in navigator)) return;
    const host = location.hostname;
    const secure = location.protocol === 'https:' || host === 'localhost' || host === '127.0.0.1';
    if (!secure) return;
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js').catch(err => console.warn('[planner] 서비스워커 등록 실패', err));
    });
  }

  // ───────────────────────── init ─────────────────────────
  function init() {
    // sync adapter
    if (window.TimePlannerSync) {
      window.TimePlannerSync.init({
        getState: () => state,
        applyState: merged => { state = normalizeState(merged); persistLocal(); statsCache = new Map(); render(); },
        mergeStates: (local, remote) => mergeStates(local, remote),
        contentSig: s => contentSig(s),
        onStatus: () => updateStatusUI()
      });
    }
    // deep link (#plan / #report / #settings)
    const hash = (location.hash || '').replace('#', '');
    if (['today', 'plan', 'report', 'settings'].includes(hash)) ui.view = hash;

    document.addEventListener('click', handleClick);
    document.addEventListener('input', handleInput);
    document.addEventListener('change', handleChange);
    document.addEventListener('submit', handleSubmit);
    document.addEventListener('keydown', handleKeydown);

    window.addEventListener('storage', e => {
      if (e.key === STORAGE_KEY && e.newValue) {
        try {
          state = normalizeState(JSON.parse(e.newValue));
          statsCache = new Map();
          render();
        } catch (err) { /* noop */ }
      }
    });

    const mq = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
    if (mq) {
      const onMq = () => { if (state.settings.theme === 'system') applyAppearance(); };
      if (mq.addEventListener) mq.addEventListener('change', onMq); else if (mq.addListener) mq.addListener(onMq);
    }

    window.addEventListener('beforeinstallprompt', e => {
      e.preventDefault();
      deferredPrompt = e;
      if (ui.view === 'settings') renderSettings();
    });
    window.addEventListener('appinstalled', () => { deferredPrompt = null; showToast('앱이 설치되었어요'); });

    render();
    setView(ui.view);
    registerSW();
  }

  // expose a tiny debug surface for automated verification (read-only helpers)
  window.__timePlanner = {
    getState: () => state,
    getUi: () => ui,
    recordValue,
    durationMinutes,
    mergeStates,
    contentSig,
    formatWon,
    formatDuration
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
