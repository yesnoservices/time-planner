/* ══════════════════════════════════════════════════════════════
   yesno planner v2.6.1 — app.js
   블랙 앤 화이트 yesno planner · 바닐라 JS 단일 파일 앱
   (상태 · 계산 · 렌더링 · 이벤트 · 15분 단위 기록 시간/지속 시간 · 타임블록 연동)
   v2.4.1: 새로고침·업데이트 후 설정 화면의 동기화 설정(URL·Anon Key·동기화 코드)이
           첫 렌더부터 채워지도록 동기화 설정을 화면 렌더보다 먼저 복원한다
   v2.5.0: 일간 탭 — 상단 '오늘의 할 일 (To-Do)' 카드 신설(체크 시 진행률 바 ·
           실행 타임블록 연동) · 왼쪽 '시간별 메모 · 감상'에서 타임블록 중복 제거
           (hBlocks 렌더 제거, 순수 메모·감상·사진만) · state.dayTodos + tombstones.dayTodos 동기화 호환
   v2.6.0: 일간 탭 — 계획(Plan) 컬럼·'계획 → 실행 가져오기' 버튼 제거(plan 데이터는 유지),
           '오늘 메모' + 시간별 실행 블록을 하나의 '실행 타임라인' 카드로 통합 ·
           타임블록에 memo·photoId 추가(모달 메모/사진 첨부 · 카드에 메모 요약·썸네일·라이트박스) ·
           To-Do '⏱️ 실행 기록' 모달에서도 자주 쓰는 블록(템플릿) 칩 불러오기
   v2.6.1: 기본 카테고리 '문화'(영화·음악·전시 등 영감 기록용 · cat-culture · 휴식·회복 · 톤 5)
           추가 · normalizeState가 기존 상태(localStorage·Supabase·v1 이전·백업 가져오기)에
           '문화'가 없고 삭제 tombstone에도 없으면 자동 보완(중복 추가 금지 · 기존 카테고리 유지)
   ══════════════════════════════════════════════════════════════ */
(function () {
  'use strict';

  // ───────────────────────── constants ─────────────────────────
  const STORAGE_KEY = 'time-planner-state-v2';
  const LEGACY_KEY = 'time-planner-state-v1';
  const APP_VERSION = '2.6.1';
  const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];
  const MONTHS_FULL = ['JANUARY', 'FEBRUARY', 'MARCH', 'APRIL', 'MAY', 'JUNE', 'JULY', 'AUGUST', 'SEPTEMBER', 'OCTOBER', 'NOVEMBER', 'DECEMBER'];
  const MONTHS_SHORT = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];

  const FONTS = {
    pretendard: { name: '프리텐다드 (기본)', stack: "'Pretendard Variable', Pretendard, system-ui, sans-serif" },
    notosans: { name: '노토 산스 KR', stack: "'Noto Sans KR', system-ui, sans-serif" },
    notoserif: { name: '노토 세리프 KR', stack: "'Noto Serif KR', Georgia, serif" },
    gaegu: { name: '개구 손글씨 (Gaegu)', stack: "'Gaegu', 'Pretendard Variable', cursive" },
    nanumpen: { name: '나눔 펜 스크립트', stack: "'Nanum Pen Script', 'Pretendard Variable', cursive" }
  };

  const AREAS = [
    { id: 'work', name: '일·작업' },
    { id: 'learn', name: '성장·배움' },
    { id: 'health', name: '건강·운동' },
    { id: 'people', name: '관계·소통' },
    { id: 'rest', name: '휴식·회복' },
    { id: 'life', name: '정리·생활' }
  ];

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
    chevL: `<svg class="ico" viewBox="0 0 24 24" ${S}><path d="M14.5 5l-7 7 7 7"/></svg>`,
    chevR: `<svg class="ico" viewBox="0 0 24 24" ${S}><path d="M9.5 5l7 7-7 7"/></svg>`,
    plus: `<svg class="ico" viewBox="0 0 24 24" ${S}><path d="M12 5v14M5 12h14"/></svg>`,
    edit: `<svg class="ico" viewBox="0 0 24 24" ${S}><path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16v4z"/><path d="M13.5 6.5l4 4"/></svg>`,
    trash: `<svg class="ico" viewBox="0 0 24 24" ${S}><path d="M4 7h16M9 7V4.5h6V7M6.5 7l1 13h9l1-13M10 11v5M14 11v5"/></svg>`,
    x: `<svg class="ico" viewBox="0 0 24 24" ${S}><path d="M6 6l12 12M18 6L6 18"/></svg>`,
    check: `<svg class="ico" viewBox="0 0 24 24" ${S}><path d="M5 12.5l4.5 4.5L19 7"/></svg>`,
    search: `<svg class="ico" viewBox="0 0 24 24" ${S}><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/></svg>`,
    sun: `<svg class="ico" viewBox="0 0 24 24" ${S}><circle cx="12" cy="12" r="4"/><path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M18.7 5.3l-1.6 1.6M6.9 17.1l-1.6 1.6"/></svg>`,
    moon: `<svg class="ico" viewBox="0 0 24 24" ${S}><path d="M20 14.5A8.5 8.5 0 0 1 9.5 4 8.5 8.5 0 1 0 20 14.5z"/></svg>`,
    monitor: `<svg class="ico" viewBox="0 0 24 24" ${S}><rect x="3" y="4" width="18" height="12" rx="2.5"/><path d="M8.5 20h7M12 16v4"/></svg>`,
    cloud: `<svg class="ico" viewBox="0 0 24 24" ${S}><path d="M7 18a4.5 4.5 0 0 1-.5-9A6 6 0 0 1 18 8.5a4 4 0 0 1 0 9.5H7z"/></svg>`,
    download: `<svg class="ico" viewBox="0 0 24 24" ${S}><path d="M12 4v11M7.5 11L12 15.5 16.5 11M5 19.5h14"/></svg>`,
    upload: `<svg class="ico" viewBox="0 0 24 24" ${S}><path d="M12 16V5M7.5 9L12 4.5 16.5 9M5 19.5h14"/></svg>`,
    refresh: `<svg class="ico" viewBox="0 0 24 24" ${S}><path d="M20 11a8 8 0 0 0-14.5-4.5L4 8M4 4v4h4M4 13a8 8 0 0 0 14.5 4.5L20 16M20 20v-4h-4"/></svg>`,
    eye: `<svg class="ico" viewBox="0 0 24 24" ${S}><path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="2.8"/></svg>`,
    photo: `<svg class="ico" viewBox="0 0 24 24" ${S}><rect x="3.5" y="5" width="17" height="14" rx="3"/><circle cx="8.5" cy="10" r="1.6"/><path d="M5 17l4.5-4 3.5 3 2.5-2.2L20 17"/></svg>`,
    target: `<svg class="ico" viewBox="0 0 24 24" ${S}><circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="3.2"/></svg>`,
    star: `<svg class="ico" viewBox="0 0 24 24" ${S}><path d="M12 3.8l2.5 5.1 5.6.8-4 3.9.9 5.6L12 16.5l-5 2.7.9-5.6-4-3.9 5.6-.8z"/></svg>`
  };

  // ───────────────────────── utilities ─────────────────────────
  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));
  const pad2 = n => String(n).padStart(2, '0');
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const clone = o => JSON.parse(JSON.stringify(o));
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const clampShade = s => clamp(Math.round(Number(s) || 0), 0, 7);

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
  function startOfWeekSun(s) { const d = fromDateStr(s); d.setDate(d.getDate() - d.getDay()); return toDateStr(d); }
  function startOfWeekMon(s) { const d = fromDateStr(s); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return toDateStr(d); }
  function fmtDot(s) { return String(s || '').replace(/-/g, '.'); }
  function fmtMD(s) { const d = fromDateStr(s); return `${d.getMonth() + 1}.${d.getDate()}`; }
  function fmtMDW(s) { const d = fromDateStr(s); return `${d.getMonth() + 1}.${d.getDate()} (${WEEKDAYS[d.getDay()]})`; }
  function fmtKoLong(s) { const d = fromDateStr(s); return `${d.getFullYear()}년 ${d.getMonth() + 1}월 ${d.getDate()}일 ${WEEKDAYS[d.getDay()]}요일`; }
  function monthGrid(y, m) {
    const first = new Date(y, m, 1);
    const start = new Date(y, m, 1 - first.getDay());
    const out = [];
    for (let i = 0; i < 42; i++) { const d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i); out.push(toDateStr(d)); }
    return out;
  }

  // time helpers
  function toMin(hhmm) {
    const p = String(hhmm || '0:0').split(':').map(Number);
    return (p[0] || 0) * 60 + (p[1] || 0);
  }
  function minToHHMM(m) {
    if (m >= 1440) return '24:00';
    m = ((Math.round(m) % 1440) + 1440) % 1440;
    return `${pad2(Math.floor(m / 60))}:${pad2(m % 60)}`;
  }
  function addMinutes(hhmm, n) { return minToHHMM(Math.min(1440, toMin(hhmm) + n)); }
  function durationMin(start, end) {
    let d = toMin(end) - toMin(start);
    if (d < 0) d += 1440;
    return d;
  }
  function blockStartMin(b) { return toMin(b.start); }
  function blockEndMin(b) { let s = toMin(b.start), e = toMin(b.end); if (e < s) e += 1440; return e; }
  function formatDuration(mins) {
    mins = Math.max(0, Math.round(mins));
    const h = Math.floor(mins / 60), m = mins % 60;
    if (h && m) return `${h}시간 ${m}분`;
    if (h) return `${h}시간`;
    return `${m}분`;
  }

  // v2.4.0 — 기록(entry)의 15분 단위 시작/종료 시간과 지속 시간
  // 구버전 기록(entry.hour만 있음)은 hour * 60분으로 자연스럽게 읽는다.
  const ENTRY_STEP_MIN = 15;
  const ENTRY_DAY_START_MIN = 6 * 60;
  function isQuarterMin(v) {
    return typeof v === 'number' && isFinite(v) && v >= 0 && v <= 1440 && v % ENTRY_STEP_MIN === 0;
  }
  function entryStartMin(e) {
    if (!e) return null;
    if (e.startMin != null && isFinite(Number(e.startMin))) return clamp(Math.round(Number(e.startMin)), 0, 1440);
    if (e.hour != null && isFinite(Number(e.hour))) return clamp(Math.round(Number(e.hour)) * 60, 0, 1440);
    return null;
  }
  function entryEndMin(e) {
    if (!e || e.endMin == null || !isFinite(Number(e.endMin))) return null;
    const sm = entryStartMin(e), em = clamp(Math.round(Number(e.endMin)), 0, 1440);
    return sm != null && em > sm ? em : null;
  }
  function entryDurationMin(e) {
    const sm = entryStartMin(e), em = entryEndMin(e);
    return (sm != null && em != null && em > sm) ? em - sm : 0;
  }
  function entryTimeLabel(e, opts) {
    opts = opts || {};
    const sm = entryStartMin(e);
    if (sm == null) return '';
    const em = entryEndMin(e);
    if (opts.range && em != null) return `${minToHHMM(sm)}–${minToHHMM(em)} (${formatDuration(em - sm)})`;
    return minToHHMM(sm);
  }
  function sortEntriesByTime(a, b) {
    const am = entryStartMin(a), bm = entryStartMin(b);
    const av = am == null ? 99999 : am, bv = bm == null ? 99999 : bm;
    if (av !== bv) return av - bv;
    return (a.createdAt || 0) - (b.createdAt || 0);
  }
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

  // ───────────────────────── default data ─────────────────────────
  // v2.6.1 — 기본 카테고리 '문화': 영화 · 음악 · 전시 등 영감 기록을 분류하는 카테고리.
  // 기존 상태에도 normalizeState가 자동으로 보완한다.
  const CULTURE_CATEGORY = { id: 'cat-culture', name: '문화', area: 'rest', shade: 5 };
  function isCultureCategory(c) {
    if (!c) return false;
    return c.id === CULTURE_CATEGORY.id || c.id === 'culture' || String(c.name || '').trim() === CULTURE_CATEGORY.name;
  }
  function defaultCategories(ts) {
    ts = ts || Date.now();
    const rows = [
      ['cat-deep', '핵심 작업', 'work', 0],
      ['cat-work', '일반 업무', 'work', 1],
      ['cat-study', '자기계발·공부', 'learn', 2],
      ['cat-read', '독서', 'learn', 3],
      [CULTURE_CATEGORY.id, CULTURE_CATEGORY.name, CULTURE_CATEGORY.area, CULTURE_CATEGORY.shade],
      ['cat-fit', '운동·건강', 'health', 4],
      ['cat-people', '관계·소통', 'people', 5],
      ['cat-rest', '휴식·산책', 'rest', 6],
      ['cat-life', '정리·생활', 'life', 7]
    ];
    return rows.map(([id, name, area, shade]) => ({ id, name, area, shade, createdAt: ts, updatedAt: ts }));
  }
  function defaultActions(ts) {
    ts = ts || Date.now();
    return [
      { id: 'act-english', name: '영어 공부 15분', subitems: [{ id: 'sub-eng-1', text: '단어 10개 복습' }, { id: 'sub-eng-2', text: '표현 3개 정리' }], createdAt: ts, updatedAt: ts },
      { id: 'act-water', name: '물 1.5L 마시기', subitems: [{ id: 'sub-w-1', text: '오전 500ml' }, { id: 'sub-w-2', text: '점심 500ml' }, { id: 'sub-w-3', text: '저녁 500ml' }], createdAt: ts + 1, updatedAt: ts + 1 },
      { id: 'act-exercise', name: '운동 30분', subitems: [], createdAt: ts + 2, updatedAt: ts + 2 },
      { id: 'act-diary', name: '일기 쓰기', subitems: [], createdAt: ts + 3, updatedAt: ts + 3 },
      { id: 'act-sleep', name: '화면 끄고 자기', subitems: [], createdAt: ts + 4, updatedAt: ts + 4 }
    ];
  }
  function emptyTombstones() {
    return { categories: {}, entries: {}, blocks: {}, actions: {}, goals: {}, actionLogs: {}, photos: {}, blockTemplates: {}, dayTodos: {} };
  }
  function freshState() {
    const ts = nowTs();
    return {
      version: 2,
      settings: { theme: 'light', font: 'pretendard' },
      settingsUpdatedAt: ts,
      categories: defaultCategories(ts),
      entries: [],
      blocks: [],
      blockTemplates: [],
      dayTodos: [],
      actions: defaultActions(ts),
      goals: [],
      actionLogs: {},
      photos: {},
      tombstones: emptyTombstones(),
      updatedAt: ts,
      deviceId: uid('dev')
    };
  }

  function normalizeState(raw) {
    const base = freshState();
    if (!raw || typeof raw !== 'object') return base;
    const s = Object.assign({}, base, raw);
    s.version = 2;
    s.settings = Object.assign({}, base.settings, raw.settings || {});
    if (!['light', 'dark', 'system'].includes(s.settings.theme)) s.settings.theme = 'light';
    if (!FONTS[s.settings.font]) s.settings.font = 'pretendard';
    s.settingsUpdatedAt = Number(s.settingsUpdatedAt) || Date.now();
    ['categories', 'entries', 'blocks', 'blockTemplates', 'dayTodos', 'actions', 'goals'].forEach(k => { if (!Array.isArray(s[k])) s[k] = base[k]; });
    if (!s.categories.length) s.categories = base.categories;
    s.categories = s.categories.filter(c => c && c.id).map(c => ({
      id: String(c.id), name: String(c.name || '이름 없음'), area: AREAS.some(a => a.id === c.area) ? c.area : 'work',
      shade: clampShade(c.shade), createdAt: c.createdAt || 0, updatedAt: c.updatedAt || 0
    }));
    // v2.6.1 — 기본 카테고리 '문화' 자동 보완(기존 localStorage · Supabase 상태 · v1 이전 · 백업 가져오기 호환).
    // 이미 '문화'(id cat-culture/culture 또는 이름 '문화')가 있으면 중복 추가하지 않고,
    // 사용자가 삭제한 tombstone 기록(tombstones.categories)이 있으면 되살리지 않는다. 기존 카테고리의 순서·값은 그대로 둔다.
    const rawCatTomb = (raw.tombstones && raw.tombstones.categories && typeof raw.tombstones.categories === 'object') ? raw.tombstones.categories : {};
    const cultureDeleted = Number(rawCatTomb[CULTURE_CATEGORY.id]) > 0 || Number(rawCatTomb['culture']) > 0;
    if (!s.categories.some(isCultureCategory) && !cultureDeleted) {
      // updatedAt 0: 사용자가 고친 적 없는 기본 보완 항목이므로 다른 기기의 삭제 tombstone이 우선하도록 둔다.
      s.categories.push({ id: CULTURE_CATEGORY.id, name: CULTURE_CATEGORY.name, area: CULTURE_CATEGORY.area, shade: CULTURE_CATEGORY.shade, createdAt: nowTs(), updatedAt: 0 });
    }
    s.entries = s.entries.filter(e => e && e.id && e.date).map(e => {
      const startRaw = e.startMin != null && e.startMin !== '' && isFinite(Number(e.startMin)) ? Number(e.startMin) : null;
      const startMin = isQuarterMin(startRaw) ? startRaw : null;
      const endRaw = e.endMin != null && e.endMin !== '' && isFinite(Number(e.endMin)) ? Number(e.endMin) : null;
      let endMin = isQuarterMin(endRaw) ? endRaw : null;
      if (startMin == null || endMin == null || endMin <= startMin) endMin = null;
      return {
        id: String(e.id), date: String(e.date), hour: (e.hour === 0 || e.hour) && isFinite(Number(e.hour)) ? clamp(Number(e.hour), 0, 24) : null,
        startMin, endMin, linkedBlockId: e.linkedBlockId ? String(e.linkedBlockId) : null,
        title: String(e.title || ''), memo: String(e.memo || ''), done: !!e.done, photoId: e.photoId ? String(e.photoId) : null,
        createdAt: e.createdAt || 0, updatedAt: e.updatedAt || 0
      };
    });
    // v2.6.0 — 타임블록에도 메모(memo)와 사진(photoId, state.photos 연동)을 보존한다.
    // 구버전 블록에는 두 필드가 없으므로 빈 메모·사진 없음으로 자연스럽게 보완한다.
    s.blocks = s.blocks.filter(b => b && b.id && b.date).map(b => ({
      id: String(b.id), date: String(b.date), kind: b.kind === 'plan' ? 'plan' : 'actual', title: String(b.title || ''),
      start: /^\d{1,2}:\d{2}$/.test(b.start || '') ? b.start : '09:00', end: /^\d{1,2}:\d{2}$/.test(b.end || '') ? b.end : '10:00',
      categoryId: b.categoryId ? String(b.categoryId) : '',
      memo: String(b.memo != null ? b.memo : (b.note != null ? b.note : '')),
      photoId: b.photoId ? String(b.photoId) : null,
      createdAt: b.createdAt || 0, updatedAt: b.updatedAt || 0
    }));
    s.blockTemplates = (Array.isArray(s.blockTemplates) ? s.blockTemplates : []).filter(t => t && t.id && String(t.title || '').trim()).map(t => ({
      id: String(t.id), title: String(t.title || '').trim(), kind: t.kind === 'plan' ? 'plan' : 'actual',
      start: /^\d{1,2}:\d{2}$/.test(t.start || '') ? t.start : '09:00', end: /^\d{1,2}:\d{2}$/.test(t.end || '') ? t.end : '10:00',
      categoryId: t.categoryId ? String(t.categoryId) : '', createdAt: t.createdAt || 0, updatedAt: t.updatedAt || 0
    }));
    // v2.5.0 — 날짜별 오늘의 할 일(To-Do) 목록
    s.dayTodos = (Array.isArray(s.dayTodos) ? s.dayTodos : []).filter(t => t && t.id && t.date && String(t.title || '').trim()).map(t => ({
      id: String(t.id), date: String(t.date), title: String(t.title || '').trim(), done: !!t.done,
      categoryId: t.categoryId ? String(t.categoryId) : '',
      estStart: /^\d{1,2}:\d{2}$/.test(t.estStart || '') ? t.estStart : '',
      estMin: (isFinite(Number(t.estMin)) && Number(t.estMin) > 0) ? clamp(Math.round(Number(t.estMin)), 5, 1440) : 30,
      linkedBlockId: t.linkedBlockId ? String(t.linkedBlockId) : null,
      createdAt: t.createdAt || 0, updatedAt: t.updatedAt || 0
    }));
    s.actions = s.actions.filter(a => a && a.id).map(a => ({
      id: String(a.id), name: String(a.name || '행동'),
      subitems: Array.isArray(a.subitems) ? a.subitems.filter(x => x && x.id).map(x => ({ id: String(x.id), text: String(x.text || '') })) : [],
      createdAt: a.createdAt || 0, updatedAt: a.updatedAt || 0
    }));
    s.goals = s.goals.filter(g => g && g.id).map(g => ({
      id: String(g.id), title: String(g.title || '목표'), startDate: g.startDate || todayStr(), endDate: g.endDate || todayStr(),
      progress: clamp(Math.round(Number(g.progress) || 0), 0, 100),
      milestones: Array.isArray(g.milestones) ? g.milestones.filter(m => m && m.id).map(m => ({ id: String(m.id), text: String(m.text || ''), done: !!m.done, updatedAt: Number(m.updatedAt) || 0 })) : [],
      createdAt: g.createdAt || 0, updatedAt: g.updatedAt || 0
    }));
    if (!s.actionLogs || typeof s.actionLogs !== 'object' || Array.isArray(s.actionLogs)) s.actionLogs = {};
    const logs = {};
    Object.keys(s.actionLogs).forEach(k => {
      const l = s.actionLogs[k];
      if (!l || typeof l !== 'object') return;
      const st = ['done', 'partial', 'miss'].includes(l.status) ? l.status : '';
      const subs = {};
      if (l.subs && typeof l.subs === 'object') Object.keys(l.subs).forEach(sid => { if (l.subs[sid]) subs[sid] = true; });
      if (!st && !Object.keys(subs).length) return;
      logs[k] = { status: st, subs, updatedAt: l.updatedAt || 0 };
    });
    s.actionLogs = logs;
    if (!s.photos || typeof s.photos !== 'object' || Array.isArray(s.photos)) s.photos = {};
    const photos = {};
    Object.keys(s.photos).forEach(k => {
      const p = s.photos[k];
      if (p && typeof p.dataUrl === 'string' && p.dataUrl.slice(0, 11) === 'data:image/') {
        photos[k] = { id: String(k), dataUrl: p.dataUrl, createdAt: p.createdAt || 0, updatedAt: p.updatedAt || 0 };
      }
    });
    s.photos = photos;
    const t = emptyTombstones();
    if (raw.tombstones && typeof raw.tombstones === 'object') {
      Object.keys(t).forEach(col => {
        const src = raw.tombstones[col];
        if (src && typeof src === 'object') Object.keys(src).forEach(id => { if (Number(src[id]) > 0) t[col][id] = Number(src[id]); });
      });
    }
    s.tombstones = t;
    s.updatedAt = Number(s.updatedAt) || Date.now();
    if (!s.deviceId) s.deviceId = uid('dev');
    return s;
  }

  // v1(시간가치 플래너) 데이터 → v2로 조용히 이전
  function guessArea(name) {
    const n = String(name || '');
    if (/운동|건강|식사|헬스|필라테스/.test(n)) return 'health';
    if (/영어|공부|자기계발|독서|책|스터디/.test(n)) return 'learn';
    if (/휴식|산책/.test(n)) return 'rest';
    if (/관계|모임|소통|미팅/.test(n)) return 'people';
    if (/이동|잡무|정리|집안|소비/.test(n)) return 'life';
    return 'work';
  }
  function migrateLegacyV1(v1) {
    const ts = nowTs();
    const s = freshState();
    s.categories = [];
    s.actions = [];
    s.settings = { theme: (v1.settings && v1.settings.theme) || 'light', font: (v1.settings && v1.settings.font) || 'pretendard' };
    if (Array.isArray(v1.categories) && v1.categories.length) {
      v1.categories.forEach((c, i) => s.categories.push({ id: String(c.id || uid('cat')), name: String(c.name || '카테고리'), area: guessArea(c.name), shade: i % 8, createdAt: c.createdAt || ts, updatedAt: ts }));
    } else { s.categories = defaultCategories(ts); }
    if (!s.categories.length) s.categories = defaultCategories(ts);
    const catIds = new Set(s.categories.map(c => c.id));
    const firstCat = s.categories[0].id;
    (Array.isArray(v1.records) ? v1.records : []).forEach(r => {
      if (!r || !r.date) return;
      const hour = r.start ? Number(String(r.start).slice(0, 2)) : null;
      s.entries.push({ id: String(r.id || uid('ent')), date: r.date, hour: (hour != null && isFinite(hour)) ? hour : null, title: String(r.title || '기록'), memo: String(r.memo || ''), done: true, photoId: null, createdAt: r.createdAt || ts, updatedAt: ts });
      if (r.start && r.end) s.blocks.push({ id: 'blk_' + String(r.id || uid('blk')), date: r.date, kind: 'actual', title: String(r.title || '기록'), start: r.start, end: r.end, categoryId: catIds.has(r.categoryId) ? r.categoryId : firstCat, memo: String(r.memo || ''), photoId: null, createdAt: r.createdAt || ts, updatedAt: ts });
    });
    (Array.isArray(v1.todos) ? v1.todos : []).forEach(t => {
      if (!t) return;
      s.entries.push({ id: String(t.id || uid('ent')), date: t.date || todayStr(), hour: null, title: String(t.title || '할 일'), memo: '', done: !!t.done, photoId: null, createdAt: t.createdAt || ts, updatedAt: ts });
    });
    (Array.isArray(v1.habits) ? v1.habits : []).forEach(h => {
      if (!h) return;
      s.actions.push({ id: String(h.id || uid('act')), name: String(h.name || '행동'), subitems: [], createdAt: h.createdAt || ts, updatedAt: ts });
    });
    s.settingsUpdatedAt = ts;
    s.updatedAt = ts;
    return normalizeState(s);
  }

  // ───────────────────────── ui state ─────────────────────────
  const nowD = new Date();
  const ui = {
    view: 'calendar',
    calSub: 'month',
    date: todayStr(),
    calMonth: { y: nowD.getFullYear(), m: nowD.getMonth() },
    year: nowD.getFullYear(),
    weekAnchor: todayStr(),
    actSub: 'today',
    actWeek: todayStr(),
    trackerMonth: { y: nowD.getFullYear(), m: nowD.getMonth() },
    reportPeriod: 'week',
    reportAnchor: todayStr(),
    reportQ: '',
    goalFilter: 'all',
    msEdit: null // 목표 마일스톤 인라인 수정 중 { goal, ms }
  };
  let lastWeekKey = ''; // 주간 뷰: 같은 주 안에서는 수동 스크롤 위치를 유지

  // ───────────────────────── persistence + mutation ─────────────────────────
  let state = freshState();

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) { state = normalizeState(JSON.parse(raw)); return; }
      const legacy = localStorage.getItem(LEGACY_KEY);
      if (legacy) {
        try { state = migrateLegacyV1(JSON.parse(legacy)); persistLocal(); return; } catch (e) { /* fallthrough */ }
      }
      state = freshState();
    } catch (e) { state = freshState(); }
  }
  function persistLocal() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); }
    catch (e) { console.warn('[planner] 로컬 저장 실패', e); showToast('저장 공간이 부족해 저장하지 못했어요. 사진을 줄이거나 백업 후 정리해 주세요.', { duration: 5200 }); }
  }
  function mutate(opts) {
    opts = opts || {};
    state.updatedAt = nowTs();
    persistLocal();
    render();
    if (!opts.noSync && window.TimePlannerSync) window.TimePlannerSync.notifyChange();
  }

  function stableStr(v) {
    if (Array.isArray(v)) return '[' + v.map(stableStr).join(',') + ']';
    if (v && typeof v === 'object') return '{' + Object.keys(v).sort().map(k => JSON.stringify(k) + ':' + stableStr(v[k])).join(',') + '}';
    return JSON.stringify(v === undefined ? null : v);
  }
  function contentSig(s) {
    return stableStr({
      settings: s.settings, su: s.settingsUpdatedAt || 0,
      categories: s.categories, entries: s.entries, blocks: s.blocks, blockTemplates: s.blockTemplates, dayTodos: s.dayTodos, actions: s.actions, goals: s.goals,
      actionLogs: s.actionLogs, photos: s.photos, tombstones: s.tombstones
    });
  }

  const TOMB_COLS = ['categories', 'entries', 'blocks', 'blockTemplates', 'dayTodos', 'actions', 'goals', 'actionLogs', 'photos'];
  const TOMB_TTL = 90 * 86400000;
  function mergeTomb(a, b) {
    const t = {}; const cutoff = Date.now() - TOMB_TTL;
    [a, b].forEach(src => Object.keys(src || {}).forEach(id => { const ts = Number(src[id]) || 0; if (ts >= cutoff) t[id] = Math.max(t[id] || 0, ts); }));
    return t;
  }
  function mergeListCol(local, remote, col) {
    const tsOf = x => (x && x.updatedAt) || 0;
    const cutoff = Date.now() - TOMB_TTL;
    const lmap = new Map((local[col] || []).map(x => [x.id, x]));
    const rmap = new Map((remote[col] || []).map(x => [x.id, x]));
    const lT = (local.tombstones && local.tombstones[col]) || {};
    const rT = (remote.tombstones && remote.tombstones[col]) || {};
    const ids = new Set([...lmap.keys(), ...rmap.keys()]);
    const items = [];
    ids.forEach(id => {
      const l = lmap.get(id), r = rmap.get(id);
      let pick = null;
      if (l && r) pick = tsOf(r) > tsOf(l) ? r : l; else pick = l || r;
      const dead = Math.max((lT[id] || 0) >= cutoff ? (lT[id] || 0) : 0, (rT[id] || 0) >= cutoff ? (rT[id] || 0) : 0);
      if (pick && tsOf(pick) >= dead) items.push(pick);
    });
    items.sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0) || String(a.id).localeCompare(String(b.id)));
    return items;
  }
  function mergeMapCol(local, remote, col) {
    const l = local[col] || {}, r = remote[col] || {};
    const lT = (local.tombstones && local.tombstones[col]) || {};
    const rT = (remote.tombstones && remote.tombstones[col]) || {};
    const cutoff = Date.now() - TOMB_TTL;
    const keys = new Set([...Object.keys(l), ...Object.keys(r)]);
    const out = {};
    keys.forEach(k => {
      const a = l[k], b = r[k];
      let pick = null;
      if (a && b) pick = ((b.updatedAt || 0) > (a.updatedAt || 0)) ? b : a; else pick = a || b;
      const dead = Math.max((lT[k] || 0) >= cutoff ? (lT[k] || 0) : 0, (rT[k] || 0) >= cutoff ? (rT[k] || 0) : 0);
      if (pick && (pick.updatedAt || 0) >= dead) out[k] = pick;
    });
    return out;
  }
  function mergeStates(local, remote) {
    if (!remote) return clone(local);
    const out = clone(local);
    ['categories', 'entries', 'blocks', 'blockTemplates', 'dayTodos', 'actions', 'goals'].forEach(col => { out[col] = mergeListCol(local, remote, col); });
    ['actionLogs', 'photos'].forEach(col => { out[col] = mergeMapCol(local, remote, col); });
    out.tombstones = {};
    TOMB_COLS.forEach(col => { out.tombstones[col] = mergeTomb(local.tombstones && local.tombstones[col], remote.tombstones && remote.tombstones[col]); });
    if ((remote.settingsUpdatedAt || 0) > (local.settingsUpdatedAt || 0)) {
      out.settings = Object.assign({}, local.settings, remote.settings);
      out.settingsUpdatedAt = remote.settingsUpdatedAt;
    }
    out.updatedAt = Math.max(local.updatedAt || 0, remote.updatedAt || 0);
    out.version = 2;
    return out;
  }

  // ───────────────────────── domain helpers ─────────────────────────
  function catOf(id) {
    return state.categories.find(c => c.id === id) || state.categories[0] || { id: '', name: '기타', area: 'work', shade: 4 };
  }
  function shadeOfCatId(id) { return clampShade(catOf(id).shade); }
  function areaName(id) { const a = AREAS.find(x => x.id === id); return a ? a.name : id; }
  function sortedActions() { return state.actions.slice().sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0)); }
  function entriesOn(date) {
    return state.entries.filter(e => e.date === date).sort(sortEntriesByTime);
  }
  function blocksOn(date) {
    return state.blocks.filter(b => b.date === date).sort((a, b) => blockStartMin(a) - blockStartMin(b) || (a.createdAt || 0) - (b.createdAt || 0));
  }
  function indexByDate(list) {
    const m = new Map();
    list.forEach(x => { if (!m.has(x.date)) m.set(x.date, []); m.get(x.date).push(x); });
    return m;
  }

  // v2.5.0 — 날짜별 오늘의 할 일 (To-Do)
  function todosOn(date) {
    return state.dayTodos.filter(t => t.date === date)
      .sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0) || String(a.id).localeCompare(String(b.id)));
  }
  function todoBlockOf(t) {
    return t && t.linkedBlockId ? (state.blocks.find(b => b.id === t.linkedBlockId) || null) : null;
  }
  function todoStats(list) {
    const total = list.length;
    const done = list.filter(t => t.done).length;
    return { total, done, pct: total ? Math.round(done / total * 100) : 0 };
  }
  // 예정 시간이 있으면 그 시간으로, 없으면 지금 시각(15분 내림) 기준으로 실행 블록 범위를 만든다.
  function todoBlockRange(t) {
    const dur = clamp(Number(t.estMin) || 30, 5, 1440);
    if (t.estStart) {
      const sm = clamp(toMin(t.estStart), 0, 24 * 60 - 5);
      return { start: minToHHMM(sm), end: minToHHMM(Math.min(1440, sm + dur)) };
    }
    const n = new Date();
    let sm = Math.floor((n.getHours() * 60 + n.getMinutes()) / 15) * 15;
    sm = clamp(sm, 6 * 60, Math.max(6 * 60, 24 * 60 - dur));
    return { start: minToHHMM(sm), end: minToHHMM(Math.min(1440, sm + dur)) };
  }

  // action logs
  function logKey(date, actionId) { return date + '|' + actionId; }
  function getLog(date, actionId) { return state.actionLogs[logKey(date, actionId)] || null; }
  function statusOf(date, actionId) { const l = getLog(date, actionId); return l ? (l.status || '') : ''; }
  function setLogEntry(date, actionId, patch) {
    const key = logKey(date, actionId); const ts = nowTs();
    const prev = state.actionLogs[key];
    const next = Object.assign({ status: '', subs: {}, updatedAt: ts }, prev || {}, patch);
    next.updatedAt = ts;
    if (!next.subs || typeof next.subs !== 'object') next.subs = {};
    if (!next.status && !Object.keys(next.subs).length) {
      delete state.actionLogs[key];
      state.tombstones.actionLogs[key] = ts;
    } else {
      state.actionLogs[key] = next;
    }
  }
  function actionStats(date) {
    const acts = sortedActions();
    const done = acts.filter(a => statusOf(date, a.id) === 'done').length;
    const partial = acts.filter(a => statusOf(date, a.id) === 'partial').length;
    return { total: acts.length, done, partial, pct: acts.length ? Math.round(done / acts.length * 100) : 0 };
  }

  // ───────────────────────── appearance ─────────────────────────
  function resolvedTheme() {
    const pref = state.settings.theme || 'light';
    if (pref === 'system') return (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) ? 'dark' : 'light';
    return pref;
  }
  function applyAppearance() {
    const root = document.documentElement;
    root.dataset.theme = resolvedTheme();
    root.dataset.font = FONTS[state.settings.font] ? state.settings.font : 'pretendard';
    const meta = $('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', resolvedTheme() === 'dark' ? '#0B0B0B' : '#FFFFFF');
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
  function hideToast() { clearTimeout(toastTimer); toastAction = null; const root = $('#toast-root'); if (root) root.innerHTML = ''; }

  let modalConfirmCb = null;
  function openModal(html, opts) {
    opts = opts || {};
    modalConfirmCb = null;
    const root = $('#modal-root');
    root.innerHTML = `<div class="modal-backdrop" data-action="modal-backdrop"><div class="modal ${opts.wide ? 'wide' : ''}" role="dialog" aria-modal="true">${html}</div></div>`;
    document.body.classList.add('modal-open');
    const first = root.querySelector('.modal input:not([type=hidden]):not([type=file]):not([type=radio]), .modal select, .modal textarea');
    if (first) setTimeout(() => { try { first.focus(); } catch (e) {} }, 40);
  }
  function closeModal() {
    modalConfirmCb = null;
    const root = $('#modal-root');
    if (root) root.innerHTML = '';
    document.body.classList.remove('modal-open');
  }

  // ───────────────────────── photo lightbox (사진 크게 보기) ─────────────────────────
  // 같은 날짜의 사진들을 모아 이전/다음으로 넘겨 본다. 사진이 1장이면 이동 버튼은 숨긴다.
  let lightbox = null; // { items: [{ id, dataUrl, date, title, memo }], index, returnFocus }
  function photoGalleryItems(photoId, date) {
    const seen = new Set();
    const items = [];
    // v2.6.0: 기록(entries)뿐 아니라 타임블록(blocks)에 붙인 사진도 같은 날짜 갤러리에 모은다.
    const refs = [];
    state.entries.forEach(e => {
      if (!e || !e.photoId) return;
      refs.push({ id: e.photoId, date: e.date, title: e.title || '', memo: e.memo || '', min: entryStartMin(e) });
    });
    state.blocks.forEach(b => {
      if (!b || !b.photoId) return;
      refs.push({ id: b.photoId, date: b.date, title: b.title || '', memo: b.memo || '', min: blockStartMin(b) });
    });
    refs.sort((a, b) => String(a.date).localeCompare(String(b.date)) || ((a.min == null ? 99999 : a.min) - (b.min == null ? 99999 : b.min)));
    const pushRef = r => {
      if (!r || !r.id || seen.has(r.id)) return;
      if (date && r.date !== date) return;
      const p = state.photos[r.id];
      if (!p) return;
      seen.add(r.id);
      items.push({ id: r.id, dataUrl: p.dataUrl, date: r.date, title: r.title, memo: r.memo });
    };
    refs.forEach(pushRef);
    // 아직 저장되지 않은 새 사진(모달 미리보기)도 목록에 포함
    if (photoId && !seen.has(photoId) && state.photos[photoId]) {
      items.push({ id: photoId, dataUrl: state.photos[photoId].dataUrl, date: date || '', title: '', memo: '' });
    }
    return items;
  }
  function renderLightbox() {
    const root = $('#lightbox-root');
    if (!root) return;
    if (!lightbox) { root.innerHTML = ''; return; }
    const item = lightbox.items[lightbox.index];
    const n = lightbox.items.length;
    const multi = n > 1;
    const dateTxt = item.date ? fmtKoLong(item.date) : '사진';
    root.innerHTML = `<div class="lightbox" role="dialog" aria-modal="true" aria-label="사진 크게 보기">
      <div class="lb-backdrop" data-action="lightbox-close"></div>
      <div class="lb-wrap">
        <div class="lb-top">
          ${multi ? `<span class="lb-count">${lightbox.index + 1} / ${n}</span>` : '<span class="lb-count" hidden></span>'}
          <button type="button" class="lb-close" data-action="lightbox-close" aria-label="사진 크게 보기 닫기">×</button>
        </div>
        <div class="lb-stage">
          <button type="button" class="lb-nav lb-prev" data-action="lightbox-prev" aria-label="이전 사진" ${multi ? '' : 'hidden'}>‹</button>
          <img class="lb-img" src="${item.dataUrl}" alt="${esc(item.title || '기록')} 사진">
          <button type="button" class="lb-nav lb-next" data-action="lightbox-next" aria-label="다음 사진" ${multi ? '' : 'hidden'}>›</button>
        </div>
        <div class="lb-caption">
          <span class="lb-date">${esc(dateTxt)}</span>
          <strong class="lb-title">${esc(item.title || '기록 사진')}</strong>
          ${item.memo ? `<p class="lb-memo hand">${esc(item.memo)}</p>` : ''}
        </div>
      </div>
    </div>`;
    const img = root.querySelector('.lb-img');
    if (img) {
      img.addEventListener('load', fitLightboxImage);
      if (img.complete && img.naturalWidth) fitLightboxImage();
    }
  }
  // 사진 원본 비율을 지키면서 무대(stage) 안에 꽉 차게 맞춘다 (작은 사진도 크게 보기)
  function fitLightboxImage() {
    const stage = $('#lightbox-root .lb-stage');
    const img = $('#lightbox-root .lb-img');
    if (!stage || !img || !img.naturalWidth || !img.naturalHeight) return;
    const cs = getComputedStyle(stage);
    const availW = Math.max(40, stage.clientWidth - parseFloat(cs.paddingLeft || 0) - parseFloat(cs.paddingRight || 0));
    const availH = Math.max(40, stage.clientHeight - parseFloat(cs.paddingTop || 0) - parseFloat(cs.paddingBottom || 0));
    const scale = Math.min(availW / img.naturalWidth, availH / img.naturalHeight);
    img.style.width = Math.max(1, Math.round(img.naturalWidth * scale)) + 'px';
    img.style.height = Math.max(1, Math.round(img.naturalHeight * scale)) + 'px';
  }
  function openLightbox(photoId, opts) {
    opts = opts || {};
    if (!photoId || !state.photos[photoId]) return;
    const date = opts.date || '';
    const items = photoGalleryItems(photoId, date);
    const idx = items.findIndex(x => x.id === photoId);
    if (idx < 0) return;
    if (opts.title != null) items[idx].title = String(opts.title);
    if (opts.memo != null) items[idx].memo = String(opts.memo);
    lightbox = { items, index: idx, returnFocus: document.activeElement };
    renderLightbox();
    document.body.classList.add('lightbox-open');
    const closeBtn = $('#lightbox-root .lb-close');
    if (closeBtn) setTimeout(() => { try { closeBtn.focus({ preventScroll: true }); } catch (e) { /* noop */ } }, 20);
  }
  function closeLightbox() {
    if (!lightbox) return;
    const rf = lightbox.returnFocus;
    lightbox = null;
    const root = $('#lightbox-root');
    if (root) root.innerHTML = '';
    document.body.classList.remove('lightbox-open');
    if (rf && typeof rf.focus === 'function') { try { rf.focus({ preventScroll: true }); } catch (e) { /* noop */ } }
  }
  function lightboxStep(delta) {
    if (!lightbox || lightbox.items.length < 2) return;
    const n = lightbox.items.length;
    lightbox.index = (lightbox.index + delta + n) % n;
    renderLightbox();
    const closeBtn = $('#lightbox-root .lb-close');
    if (closeBtn) { try { closeBtn.focus({ preventScroll: true }); } catch (e) { /* noop */ } }
  }
  // 캘린더 셀·기록 행·모달 미리보기의 사진 썸네일 클릭을 캡처 단계에서 먼저 가로채
  // 셀 이동(일간 보기)·수정 모달 열기와 겹치지 않고 사진 크게 보기만 연다.
  function handlePhotoOpenClick(e) {
    const t = e.target;
    if (!t || typeof t.closest !== 'function') return;
    const el = t.closest('[data-photo-open]');
    if (!el) return;
    const pid = el.dataset.photoOpen;
    if (!pid) return;
    e.preventDefault();
    e.stopPropagation();
    const opts = { date: el.dataset.photoDate || '' };
    if (el.hasAttribute('data-photo-preview')) {
      const form = el.closest('form[data-form="entry"], form[data-form="block"]');
      if (form) {
        const ti = form.querySelector('[name="title"]');
        const me = form.querySelector('[name="memo"]');
        opts.date = form.dataset.date || opts.date;
        if (ti) opts.title = ti.value;
        if (me) opts.memo = me.value;
      }
    }
    openLightbox(pid, opts);
  }
  function confirmModal(opts) {
    openModal(`<div class="modal-head"><h3>${esc(opts.title)}</h3><button type="button" class="icon-btn sm" data-action="modal-close" aria-label="닫기">${I.x}</button></div>
      <p class="modal-body-text">${opts.body || ''}</p>
      <div class="modal-actions"><button type="button" class="btn ghost" data-action="modal-close">${esc(opts.cancelLabel || '취소')}</button><button type="button" class="btn ${opts.danger ? 'danger' : 'primary'}" data-action="modal-confirm">${esc(opts.confirmLabel || '확인')}</button></div>`);
    modalConfirmCb = opts.onConfirm || null;
  }

  // ───────────────────────── calendar renderers ─────────────────────────
  function pageHead(eyebrow, titleHtml, toolsHtml) {
    return `<div class="page-head"><div class="page-head-title"><p class="eyebrow">${eyebrow}</p><h1 class="page-title">${titleHtml}</h1></div>${toolsHtml ? `<div class="page-tools">${toolsHtml}</div>` : ''}</div>`;
  }
  function navTools(prevAction, todayAction, nextAction, label, extra) {
    return `<button type="button" class="icon-btn" data-action="${prevAction}" aria-label="이전">${I.chevL}</button>
      ${label ? `<span class="range-pill">${label}</span>` : ''}
      <button type="button" class="icon-btn" data-action="${nextAction}" aria-label="다음">${I.chevR}</button>
      <button type="button" class="btn sm" data-action="${todayAction}">오늘</button>${extra || ''}`;
  }

  function mcellPhoto(es) {
    const hit = es.find(e => e.photoId && state.photos[e.photoId]);
    return hit ? { id: hit.photoId, dataUrl: state.photos[hit.photoId].dataUrl, entry: hit } : null;
  }

  function monthHtml() {
    const { y, m } = ui.calMonth;
    const grid = monthGrid(y, m);
    const eIdx = indexByDate(state.entries), bIdx = indexByDate(state.blocks);
    const today = todayStr();
    let totalEntries = 0, totalBlocks = 0, activeDays = 0;
    grid.forEach(ds => {
      const d = fromDateStr(ds); if (d.getMonth() !== m || d.getFullYear() !== y) return;
      const es = eIdx.get(ds) || [], bs = bIdx.get(ds) || [];
      totalEntries += es.length; totalBlocks += bs.length; if (es.length || bs.length) activeDays++;
    });
    const cells = grid.map(ds => {
      const d = fromDateStr(ds);
      const inMonth = d.getMonth() === m && d.getFullYear() === y;
      const es = (eIdx.get(ds) || []).slice().sort(sortEntriesByTime);
      const bs = (bIdx.get(ds) || []).slice().sort((a, b) => blockStartMin(a) - blockStartMin(b));
      const photo = mcellPhoto(es);
      const dots = bs.slice(0, 4).map(b => `<span class="mcell-dot" style="background:var(--sh${shadeOfCatId(b.categoryId)})"></span>`).join('');
      const lines = es.slice(0, 3).map(e => `<span class="mcell-line ${e.done ? 'done' : ''}"><span class="mk">${e.done ? '✓' : '·'}</span>${esc(e.title || '메모')}</span>`).join('');
      const more = es.length > 3 ? `<span class="mcell-more">+${es.length - 3}개</span>` : '';
      return `<button type="button" class="mcell ${inMonth ? '' : 'out'} ${ds === today ? 'today' : ''} ${ds === ui.date ? 'sel' : ''} ${photo ? 'has-photo' : ''}" data-action="open-day" data-date="${ds}" aria-label="${d.getMonth() + 1}월 ${d.getDate()}일${es.length || bs.length ? ` · 기록 ${es.length + bs.length}개` : ''}">
        <span class="mcell-top"><span class="mnum">${d.getDate()}</span><span class="mcell-dots">${dots}</span></span>
        ${photo ? `<img class="mcell-photo photo-thumb" src="${photo.dataUrl}" alt="${esc(photo.entry.title || '기록')} 사진" loading="lazy" data-photo-open="${photo.id}" data-photo-date="${ds}" title="사진 크게 보기">` : ''}
        <span class="mcell-lines">${lines}</span>${more}
      </button>`;
    }).join('');
    return pageHead('CALENDAR · MONTH', `${MONTHS_FULL[m]} <span class="h-sub">${y}</span>`, navTools('cal-prev', 'cal-today', 'cal-next'))
      + `<div class="month-legend"><span>기록한 날 <b>${activeDays}일</b></span><span>할 일·기록 <b>${totalEntries}개</b></span><span>타임블록 <b>${totalBlocks}개</b></span><span>날짜를 누르면 일간 보기로 열려요</span></div>`
      + `<div class="card month-card"><div class="weekhead"><span class="sun">일</span><span>월</span><span>화</span><span>수</span><span>목</span><span>금</span><span>토</span></div><div class="month-grid">${cells}</div></div>`;
  }

  // 연간 캘린더: 좌측 고정 월(JAN~DEC) + 우측 가로 스크롤 1~31일 셀
  function yearHtml() {
    const y = ui.year;
    const eIdx = indexByDate(state.entries), bIdx = indexByDate(state.blocks);
    const today = todayStr();
    let totalDays = 0, totalEntries = 0, totalBlocks = 0;
    const rows = [];
    for (let m = 0; m < 12; m++) {
      const dim = new Date(y, m + 1, 0).getDate();
      let cells = '';
      for (let d = 1; d <= 31; d++) {
        if (d > dim) {
          // 해당 월에 없는 날짜(2월 29~31일, 4월 31일 등)는 연한 비활성 칸
          cells += `<span class="yday-out" aria-hidden="true"><span class="ynum">${d}</span></span>`;
          continue;
        }
        const ds = `${y}-${pad2(m + 1)}-${pad2(d)}`;
        const es = (eIdx.get(ds) || []).slice().sort(sortEntriesByTime);
        const bs = bIdx.get(ds) || [];
        const has = es.length || bs.length;
        if (has) totalDays++;
        totalEntries += es.length; totalBlocks += bs.length;
        const photo = mcellPhoto(es);
        const lines = es.slice(0, 2).map(e => `<span class="yline ${e.done ? 'done' : ''}"><span class="mk">${e.done ? '✓' : '·'}</span>${esc(e.title || '메모')}</span>`).join('');
        const memoHit = es.find(e => e.memo);
        const memo = memoHit ? `<span class="ymemo hand">${esc(memoHit.memo)}</span>` : '';
        const more = es.length > 2 ? `<span class="ymore">+${es.length - 2}</span>` : '';
        cells += `<button type="button" class="yday ${has ? 'has' : ''} ${photo ? 'with-photo' : ''} ${ds === today ? 'today' : ''}" data-action="open-day" data-date="${ds}" aria-label="${m + 1}월 ${d}일${has ? ` · 기록 ${es.length + bs.length}개` : ''}">
          <span class="ynum">${d}</span>
          ${photo ? `<img class="ydot-img yday-photo photo-thumb" src="${photo.dataUrl}" alt="${esc(photo.entry.title || '기록')} 사진" loading="lazy" data-photo-open="${photo.id}" data-photo-date="${ds}" title="사진 크게 보기">` : ''}
          <span class="yday-lines">${lines}${memo}</span>
          ${(!photo && !lines && bs.length) ? '<span class="ydot"></span>' : ''}${more}
        </button>`;
      }
      rows.push(`<div class="yrow" role="row">
        <div class="ymonth-cell" role="rowheader"><button type="button" class="ymonth" data-action="open-month" data-m="${m}" aria-label="${m + 1}월 크게 보기">${MONTHS_SHORT[m]}</button></div>
        ${cells}
      </div>`);
    }
    const tools = `<button type="button" class="icon-btn" data-action="year-prev" aria-label="이전 해">${I.chevL}</button>
      <span class="range-pill year-pill">${y}</span>
      <button type="button" class="icon-btn" data-action="year-next" aria-label="다음 해">${I.chevR}</button>
      <button type="button" class="btn sm" data-action="year-today">오늘</button>
      <button type="button" class="btn sm" data-action="year-month">월간 보기</button>`;
    return pageHead('CALENDAR · YEAR', `연간 캘린더 <span class="h-sub">${y}</span>`, tools)
      + `<div class="month-legend year-legend"><span>기록한 날 <b>${totalDays}일</b></span><span>할 일·기록 <b>${totalEntries}개</b></span><span>타임블록 <b>${totalBlocks}개</b></span><span>좌우로 스크롤해 1~31일을 봐요 · 월 이름을 누르면 월간 보기</span></div>`
      + `<div class="year-scroll" data-year-scroll>${rows.join('')}</div>`;
  }

  function entryRowHtml(e, opts) {
    opts = opts || {};
    const photo = e.photoId && state.photos[e.photoId] ? state.photos[e.photoId].dataUrl : null;
    const cls = opts.week ? 'wentry' : 'entry-row';
    if (opts.week) {
      const sm = entryStartMin(e);
      const time = sm != null ? `<span class="wentry-time hand">${minToHHMM(sm)}</span>` : '';
      return `<div class="${cls} ${e.done ? 'done' : ''}">
        <button type="button" class="rcheck" data-action="toggle-entry" data-id="${e.id}" aria-label="${esc(e.title)} 완료 전환">${e.done ? I.check : ''}</button>
        <button type="button" class="wentry-main" data-action="open-entry" data-id="${e.id}">
          <span class="wentry-title">${time}${esc(e.title || '메모')}</span>
          ${e.memo ? `<span class="wentry-memo hand">${esc(e.memo)}</span>` : ''}
          ${photo ? `<img class="wentry-photo photo-thumb" src="${photo}" alt="${esc(e.title || '기록')} 사진" data-photo-open="${e.photoId}" data-photo-date="${e.date}" title="사진 크게 보기">` : ''}
        </button></div>`;
    }
    const timeLabel = entryTimeLabel(e, { range: true });
    return `<div class="${cls} ${e.done ? 'done' : ''}">
      <button type="button" class="rcheck" data-action="toggle-entry" data-id="${e.id}" aria-label="${esc(e.title)} 완료 전환">${e.done ? I.check : ''}</button>
      <button type="button" class="entry-main" data-action="open-entry" data-id="${e.id}">
        ${timeLabel ? `<span class="entry-time">${esc(timeLabel)}</span>` : ''}
        <span class="entry-title">${esc(e.title || '메모')}</span>
        ${e.memo ? `<span class="entry-memo hand">${esc(e.memo)}</span>` : ''}
        ${photo ? `<img class="entry-photo photo-thumb" src="${photo}" alt="${esc(e.title || '기록')} 사진" data-photo-open="${e.photoId}" data-photo-date="${e.date}" title="사진 크게 보기">` : ''}
      </button>
      <button type="button" class="icon-btn sm" data-action="open-entry" data-id="${e.id}" aria-label="${esc(e.title)} 수정">${I.edit}</button>
    </div>`;
  }
  // ───────────────────────── day To-Do (v2.5.0) ─────────────────────────
  const TODO_EST_MIN_CHOICES = [15, 30, 45, 60, 90, 120, 180, 240];
  function todoCatOptions(sel) {
    return `<option value="" ${!sel ? 'selected' : ''}>카테고리 없음</option>`
      + state.categories.map(c => `<option value="${c.id}" ${c.id === sel ? 'selected' : ''}>${esc(c.name)}</option>`).join('');
  }
  function todoEstStartOptions(sel) {
    let out = `<option value="" ${sel ? '' : 'selected'}>예정 시간</option>`;
    const mins = [];
    for (let m = ENTRY_DAY_START_MIN; m <= 23 * 60 + 45; m += ENTRY_STEP_MIN) mins.push(m);
    if (sel && toMin(sel) >= 0) mins.push(toMin(sel));
    mins.sort((a, b) => a - b);
    let prev = null;
    mins.forEach(m => {
      if (m === prev) return;
      prev = m;
      const v = minToHHMM(m);
      out += `<option value="${v}" ${v === sel ? 'selected' : ''}>${v}</option>`;
    });
    return out;
  }
  function todoEstMinOptions(selMin) {
    const cur = clamp(Math.round(Number(selMin) || 30), 5, 1440);
    let out = '';
    TODO_EST_MIN_CHOICES.forEach(m => { out += `<option value="${m}" ${m === cur ? 'selected' : ''}>${m}분</option>`; });
    if (!TODO_EST_MIN_CHOICES.includes(cur)) out += `<option value="${cur}" selected>${cur}분</option>`;
    return out;
  }
  function todoRowHtml(t) {
    const cat = t.categoryId ? state.categories.find(c => c.id === t.categoryId) : null;
    const blk = todoBlockOf(t);
    const meta = [];
    if (cat) meta.push(`<span class="todo-chip todo-cat"><i class="todo-dot" style="background:var(--sh${clampShade(cat.shade)})"></i>${esc(cat.name)}</span>`);
    if (t.estStart) meta.push(`<span class="todo-chip todo-est">${esc(t.estStart)} · ${clamp(Math.round(Number(t.estMin) || 30), 5, 1440)}분 예정</span>`);
    if (blk) meta.push(`<span class="todo-chip todo-linked">⏱️ ${esc(blk.start)}–${esc(blk.end)} 기록됨</span>`);
    return `<div class="todo-row ${t.done ? 'done' : ''}" data-todo-id="${t.id}" data-date="${t.date}">
      <button type="button" class="rcheck todo-check ${t.done ? 'on' : ''}" data-action="toggle-todo" data-id="${t.id}" aria-label="${esc(t.title)} 완료 전환" aria-pressed="${t.done}">${t.done ? I.check : ''}</button>
      <div class="todo-main">
        <button type="button" class="todo-title" data-action="edit-todo" data-id="${t.id}" title="눌러서 수정">${esc(t.title)}</button>
        ${meta.length ? `<div class="todo-meta">${meta.join('')}</div>` : ''}
      </div>
      <button type="button" class="btn sm todo-record ${blk ? 'recorded' : ''}" data-action="todo-record" data-id="${t.id}" aria-label="${esc(t.title)} 실행 타임블록 기록">⏱️ 실행 기록</button>
      <button type="button" class="icon-btn sm" data-action="delete-todo" data-id="${t.id}" aria-label="${esc(t.title)} 삭제">${I.trash}</button>
    </div>`;
  }
  function todoCardHtml(ds) {
    const list = todosOn(ds);
    const st = todoStats(list);
    const allDone = st.total > 0 && st.done === st.total;
    const listHtml = list.length ? list.map(todoRowHtml).join('')
      : `<div class="todo-empty"><span class="hand">오늘의 할 일을 적어 보세요</span><span>전날 밤이나 아침에 미리 적어 두고 하나씩 체크해 보세요.</span></div>`;
    return `<div class="card day-todo ${allDone ? 'all-done' : ''}" data-day-todo data-date="${ds}">
      <div class="card-head todo-head">
        <div class="todo-head-title"><h2>오늘의 할 일 (To-Do)</h2><span class="card-note hand">미리 적고 하나씩 체크</span></div>
        <span class="todo-badge" data-todo-badge>${st.done} / ${st.total} 완료 · ${st.pct}%</span>
      </div>
      <div class="todo-progress" role="progressbar" aria-label="오늘의 할 일 달성률" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${st.pct}"><span class="todo-bar" data-todo-bar style="width:${st.pct}%"></span></div>
      <form class="todo-add" data-form="todo-add" data-date="${ds}" autocomplete="off">
        <input type="text" name="title" placeholder="할 일을 입력하고 Enter — 예: 로고 시안 2차 정리" maxlength="80" aria-label="할 일 제목">
        <button type="submit" class="btn primary sm todo-add-btn">${I.plus} 추가</button>
      </form>
      <div class="todo-list" data-todo-list>${listHtml}</div>
    </div>`;
  }

  // 주간 캘린더: 월~일 7열 세로 컬럼 (좁은 화면에서는 7열 그리드 내부만 가로 스크롤)
  function weekHtml() {
    const start = startOfWeekMon(ui.weekAnchor);
    const days = Array.from({ length: 7 }, (_, i) => addDaysStr(start, i));
    const eIdx = indexByDate(state.entries), bIdx = indexByDate(state.blocks);
    const today = todayStr();
    const s = fromDateStr(days[0]), e = fromDateStr(days[6]);
    const range = `${s.getMonth() + 1}.${s.getDate()} – ${e.getMonth() + 1}.${e.getDate()}`;
    const acts = sortedActions();
    const cols = days.map(ds => {
      const d = fromDateStr(ds);
      const bs = (bIdx.get(ds) || []).slice().sort((a, b) => blockStartMin(a) - blockStartMin(b) || (a.createdAt || 0) - (b.createdAt || 0));
      const es = (eIdx.get(ds) || []).slice().sort(sortEntriesByTime);
      const planItems = es.map(x => entryRowHtml(x, { week: true })).join('');
      const blockItems = bs.map(b => `<button type="button" class="wblock ${b.kind === 'plan' ? 'plan' : ''} shade-${shadeOfCatId(b.categoryId)}" data-action="open-block" data-id="${b.id}" title="${esc(b.title)}">
          <span class="wblock-time">${b.start}–${b.end}<span class="wblock-kind">${b.kind === 'plan' ? '계획' : '실행'}</span></span>
          <span class="wblock-title">${esc(b.title || '제목 없음')}</span></button>`).join('');
      const actItems = acts.map(a => {
        const st = statusOf(ds, a.id);
        if (st !== 'done' && st !== 'partial') return '';
        const log = getLog(ds, a.id);
        const subs = a.subitems || [];
        const doneSubs = subs.filter(sb => log && log.subs && log.subs[sb.id]);
        const detail = doneSubs.length ? `<span class="wact-memo hand">${esc(doneSubs.map(sb => sb.text).join(' · '))}</span>` : '';
        return `<div class="wact ${st}"><span class="wact-name"><span class="wact-mk">${st === 'done' ? '✓' : '△'}</span>${esc(a.name)}</span>${detail}</div>`;
      }).join('');
      const list = (blockItems || actItems)
        ? `${blockItems}${actItems ? `<div class="wacts-head hand">행동 기록</div>${actItems}` : ''}`
        : '<div class="wempty">비어 있음</div>';
      return `<div class="wcol ${ds === today ? 'today' : ''}" data-date="${ds}">
        <button type="button" class="wcol-head" data-action="open-day" data-date="${ds}" aria-label="${fmtMDW(ds)} 일간 보기"><span class="wdow">${WEEKDAYS[d.getDay()]}</span><span class="wnum">${d.getDate()}</span></button>
        <div class="wplan">
          <div class="wplan-head"><span class="wplan-label hand">PLAN</span><span class="wplan-count">${es.length ? es.length + '개' : ''}</span></div>
          <div class="wplan-items">${planItems || '<span class="wplan-empty">계획 메모 없음</span>'}</div>
          <button type="button" class="wadd" data-action="add-entry" data-date="${ds}" data-hour="">＋ 추가</button>
        </div>
        <div class="wlist">${list}</div>
      </div>`;
    }).join('');
    return pageHead('CALENDAR · WEEK', `${MONTHS_FULL[s.getMonth()]} <span class="h-sub">${s.getFullYear()}</span>`,
        `<span class="week-range hand">${range}</span>
         <button type="button" class="icon-btn" data-action="week-prev" aria-label="이전 주">${I.chevL}</button>
         <button type="button" class="btn sm" data-action="week-today">오늘</button>
         <button type="button" class="icon-btn" data-action="week-next" aria-label="다음 주">${I.chevR}</button>`)
      + `<div class="week-scroll" data-week-scroll><div class="week-grid">${cols}</div></div>`;
  }

  function blockGeom(b, rangeStart, rangeEnd, hourPx) {
    const s = Math.max(blockStartMin(b), rangeStart * 60), e = Math.min(blockEndMin(b), rangeEnd * 60);
    if (e <= s) return null;
    return { top: (s - rangeStart * 60) / 60 * hourPx, height: Math.max(14, (e - s) / 60 * hourPx) };
  }
  // v2.6.0: 타임블록 카드에 메모 요약과 사진 썸네일(라이트박스)을 표시한다. 블록 높이에 맞춰 내용을 단계적으로 보여 준다.
  function tblockHtml(b, top, height) {
    const sh = shadeOfCatId(b.categoryId);
    const photo = b.photoId && state.photos[b.photoId] ? state.photos[b.photoId] : null;
    const memo = String(b.memo || '').trim();
    const h = height;
    const showTime = h >= 31;
    const showMemoLine = !!memo && h >= 48;
    const inlineMemo = !!memo && h >= 22 && !showMemoLine;
    const photoSize = h >= 76 ? 44 : (h >= 44 ? 28 : (h >= 22 ? 14 : 0));
    const photoHtml = photo && photoSize
      ? `<img class="tb-photo${photoSize < 20 ? ' tb-photo-mini' : ''} photo-thumb" src="${photo.dataUrl}" alt="${esc(b.title || '실행 블록')} 사진" loading="lazy" data-photo-open="${b.photoId}" data-photo-date="${esc(b.date)}" title="사진 크게 보기">`
      : '';
    return `<div class="tblock ${b.kind === 'plan' ? 'plan' : 'actual'} shade-${sh}" data-id="${b.id}" style="top:${top.toFixed(1)}px;height:${h.toFixed(1)}px" tabindex="0" role="button" aria-label="${esc(b.title || '블록')} ${b.start}부터 ${b.end}${memo ? ' · 메모 있음' : ''}${photo ? ' · 사진 있음' : ''}">
      <span class="tb-main">
        <span class="tb-title">${esc(b.title || '제목 없음')}${inlineMemo ? `<span class="tb-memo-inline hand"> · ${esc(memo)}</span>` : ''}</span>
        ${showTime ? `<span class="tb-time">${b.start}–${b.end}</span>` : ''}
        ${showMemoLine ? `<span class="tb-memo hand">${esc(memo)}</span>` : ''}
      </span>
      ${photoHtml}
      <span class="tb-resize" aria-hidden="true"></span>
    </div>`;
  }

  function getDayHourPx() { return window.innerWidth <= 560 ? 30 : (window.innerWidth <= 960 ? 38 : 44); }
  function getTbHourPx() { return window.innerWidth <= 560 ? 26 : (window.innerWidth <= 960 ? 30 : 36); }

  // v2.6.0 — 일간 실행 타임라인 상단 '오늘 메모': 기존 entries(시간별 메모·감상·사진)를 그대로 보존해 표시·편집한다.
  function dayMemoHtml(ds, es) {
    const list = es.slice().sort(sortEntriesByTime);
    const rows = list.map(e => entryRowHtml(e)).join('');
    return `<div class="day-memo" data-day-memo data-date="${ds}">
      <div class="day-memo-head">
        <div class="day-memo-title"><span class="day-memo-name">오늘 메모</span><span class="hand day-memo-note">시간별 메모 · 감상 · 사진</span></div>
        <button type="button" class="btn sm day-memo-add" data-action="add-entry" data-date="${ds}" data-hour="">${I.plus} 메모</button>
      </div>
      <div class="day-memo-list" data-day-memo-list>${rows || '<span class="day-memo-empty hand">오늘의 메모나 감상을 남겨 보세요</span>'}</div>
    </div>`;
  }

  // v2.6.0 — 일간 탭 단일 '실행 타임라인' 카드: 상단 오늘 메모 + 아래 시간별 실행(actual) 블록 타임라인.
  // 계획(Plan) 블록은 일간 UI에서 제거하지만 state.blocks의 plan 데이터·주간/검색/동기화 호환은 그대로 유지한다.
  function dayTimelineHtml(ds, es, actual, hourPx) {
    const labels = [];
    for (let h = 0; h <= 24; h++) labels.push(`<span class="tb-hour" style="top:${(h * hourPx).toFixed(1)}px">${pad2(h)}:00</span>`);
    const total = actual.reduce((t, b) => t + durationMin(b.start, b.end), 0);
    const bl = actual.map(b => { const g = blockGeom(b, 0, 24, hourPx); if (!g) return ''; return tblockHtml(b, g.top, g.height); }).join('');
    return `<div class="card day-tl day-timeline" data-day-timeline data-date="${ds}">
      <div class="card-head day-tl-head">
        <div class="todo-head-title"><h2>실행 타임라인</h2><span class="card-note hand">메모 · 사진 · 실행 블록</span></div>
        <div class="day-tl-tools">
          <button type="button" class="btn sm" data-action="open-template-picker">${I.star} 템플릿 불러오기</button>
          <button type="button" class="btn sm" data-action="add-block" data-date="${ds}" data-kind="actual">${I.plus} 타임블록</button>
        </div>
      </div>
      ${dayMemoHtml(ds, es)}
      <div class="tb-col day-tl-col" data-kind="actual">
        <div class="tb-head day-tl-subhead">
          <div class="tb-head-title"><span class="tb-kind">실행</span><span class="tb-kind-en">TIMELINE</span></div>
          <span class="tb-total">${formatDuration(total)}</span>
        </div>
        <div class="tb-wrap" style="--hour-h:${hourPx}px">
          <div class="tb-ruler" aria-hidden="true">${labels.join('')}</div>
          <div class="tb-track" data-track-date="${ds}" data-track-kind="actual" data-range-start="0" data-range-end="24" data-hour-px="${hourPx}">
            ${bl}${actual.length ? '' : '<div class="tb-empty-hint">빈 곳을 클릭하거나 드래그해 실행 블록을 추가해 보세요</div>'}
          </div>
        </div>
      </div>
    </div>`;
  }

  function dayHtml() {
    const ds = ui.date; const d = fromDateStr(ds);
    const es = entriesOn(ds), bs = blocksOn(ds);
    const actual = bs.filter(b => b.kind === 'actual');
    const todoStat = todoStats(todosOn(ds));
    const actMin = actual.reduce((t, b) => t + durationMin(b.start, b.end), 0);
    return pageHead('CALENDAR · DAY', `${d.getMonth() + 1}.${d.getDate()} (${WEEKDAYS[d.getDay()]}) <span class="h-sub">${d.getFullYear()}</span>`, navTools('day-prev', 'day-today', 'day-next'))
      + `<div class="month-legend day-legend"><span>할 일 <b>${todoStat.done} / ${todoStat.total}</b></span><span>실행 <b>${formatDuration(actMin)}</b></span><span>메모/기록 <b>${es.length}개</b></span></div>`
      + todoCardHtml(ds)
      + dayTimelineHtml(ds, es, actual, getTbHourPx());
  }

  // ───────────────────────── actions view ─────────────────────────
  function ringSvg(pct) {
    const r = 64, c = 2 * Math.PI * r;
    const dash = (clamp(pct, 0, 100) / 100) * c;
    return `<svg class="ring" viewBox="0 0 140 140" aria-hidden="true">
      <circle class="ring-track" cx="70" cy="70" r="${r}"/>
      <circle class="ring-bar" cx="70" cy="70" r="${r}" stroke-dasharray="${dash.toFixed(1)} ${(c - dash).toFixed(1)}"/>
    </svg>`;
  }
  function actionRowHtml(a, date) {
    const log = getLog(date, a.id);
    const st = log ? log.status : '';
    const done = st === 'done', partial = st === 'partial';
    const subs = a.subitems || [];
    const subHtml = subs.length ? `<div class="act-subs">${subs.map(s => {
      const on = !!(log && log.subs && log.subs[s.id]);
      return `<button type="button" class="subcheck ${on ? 'on' : ''}" data-action="toggle-sub" data-id="${a.id}" data-sub-id="${s.id}"><span class="subbox">${on ? I.check : ''}</span><span>${esc(s.text)}</span></button>`;
    }).join('')}</div>` : '';
    return `<div class="act-row ${done ? 'done' : ''}" data-act-id="${a.id}">
      <div class="act-main">
        <button type="button" class="rcheck big ${done ? 'on' : ''} ${partial ? 'partial' : ''}" data-action="toggle-action" data-id="${a.id}" aria-label="${esc(a.name)} 완료 전환" aria-pressed="${done}">${done ? I.check : (partial ? '<span class="half"></span>' : '')}</button>
        <div class="act-text">
          <button type="button" class="act-name" data-action="edit-action" data-id="${a.id}">${esc(a.name)}</button>
          ${subHtml}
        </div>
        <button type="button" class="icon-btn sm" data-action="edit-action" data-id="${a.id}" aria-label="${esc(a.name)} 수정">${I.edit}</button>
      </div>
    </div>`;
  }

  function actionsTodayHtml() {
    const ds = todayStr();
    const acts = sortedActions();
    const stats = actionStats(ds);
    const d = fromDateStr(ds);
    const msg = !stats.total ? '행동을 추가하고 오늘의 첫 체크를 남겨 보세요.'
      : stats.pct === 100 ? '오늘의 행동을 모두 해냈어요. 멋져요!'
      : stats.done ? `${stats.total - stats.done}개만 더 체크하면 오늘 목표 완료예요.`
      : '체크박스를 눌러 오늘의 행동을 기록해 보세요.';
    const list = acts.length ? acts.map(a => actionRowHtml(a, ds)).join('')
      : `<div class="empty-state"><span class="hand">아직 행동이 없어요</span><span>영어 공부, 운동, 물 마시기처럼 매일 체크할 행동을 추가해 보세요.</span><button type="button" class="btn primary sm" data-action="add-action">${I.plus} 행동 추가</button></div>`;
    return `<div class="act-wrap">
      <div class="card act-hero">
        <div class="ring-wrap">${ringSvg(stats.pct)}<div class="ring-center"><strong>${stats.pct}<small>%</small></strong><span>${stats.done} / ${stats.total} 완료</span></div></div>
        <div class="act-hero-text">
          <p class="eyebrow">TODAY'S ACTIONS</p>
          <h2 class="hand">${d.getMonth() + 1}.${d.getDate()} (${WEEKDAYS[d.getDay()]})</h2>
          <p class="act-hero-desc">${msg}</p>
        </div>
      </div>
      <div class="card act-card">
        <div class="card-head"><h2>오늘의 행동</h2><button type="button" class="btn primary sm" data-action="add-action">${I.plus} 행동 추가</button></div>
        <div class="act-list">${list}</div>
      </div>
    </div>`;
  }

  function successTableHtml() {
    const mon = startOfWeekMon(ui.actWeek);
    const days = Array.from({ length: 7 }, (_, i) => addDaysStr(mon, i));
    const today = todayStr();
    const acts = sortedActions();
    const s = fromDateStr(days[0]), e = fromDateStr(days[6]);
    const label = `${fmtDot(days[0])} – ${fmtDot(days[6])}`;
    const head = `<div class="stable-row head">
      <div class="scell name">행동</div>
      ${days.map(ds => { const d = fromDateStr(ds); return `<div class="scell day ${ds === today ? 'today' : ''}"><span>${WEEKDAYS[d.getDay()]}</span><small>${d.getDate()}</small></div>`; }).join('')}
      <div class="scell sum">성공</div></div>`;
    const rows = acts.map(a => {
      let okCount = 0;
      const cells = days.map(ds => {
        const st = statusOf(ds, a.id);
        if (st === 'done') okCount++;
        const txt = st === 'done' ? 'O' : st === 'partial' ? '△' : st === 'miss' ? 'X' : '';
        const cls = st === 'done' ? 'st-done' : st === 'partial' ? 'st-partial' : st === 'miss' ? 'st-miss' : '';
        return `<button type="button" class="scell mark ${cls} ${ds === today ? 'today' : ''}" data-action="cycle-mark" data-date="${ds}" data-id="${a.id}" aria-label="${esc(a.name)} ${fmtMD(ds)} ${st === 'done' ? '성공' : st === 'partial' ? '보통' : st === 'miss' ? '실패' : '미기록'} — 눌러서 바꾸기">${txt}</button>`;
      }).join('');
      return `<div class="stable-row"><div class="scell name">${esc(a.name)}</div>${cells}<div class="scell sum">${okCount}</div></div>`;
    }).join('');
    const body = acts.length ? `<div class="stable">${head}${rows}</div>
        <div class="legend-row"><span class="lg"><i class="i-done">O</i> 성공</span><span class="lg"><i class="i-partial">△</i> 보통</span><span class="lg"><i class="i-miss">X</i> 실패</span><span>요일 칸을 누르면 미기록 → O → △ → X 순서로 바뀌어요.</span></div>`
      : `<div class="empty-state"><span class="hand">표에 채울 행동이 없어요</span><span>‘오늘의 행동’ 탭에서 행동을 먼저 추가해 주세요.</span><button type="button" class="btn primary sm" data-action="add-action">${I.plus} 행동 추가</button></div>`;
    return `<div class="act-head">
        <div><h1>성공·실패 표</h1><p class="page-sub">행동별 한 주의 성공과 실패를 O · △ · X로 기록해요.</p></div>
        <div class="page-tools">
          <button type="button" class="icon-btn" data-action="act-week-prev" aria-label="이전 주">${I.chevL}</button>
          <span class="range-pill">${label}</span>
          <button type="button" class="icon-btn" data-action="act-week-next" aria-label="다음 주">${I.chevR}</button>
          <button type="button" class="btn sm" data-action="act-week-today">이번 주</button>
        </div>
      </div>
      <div class="card stable-card">${body}</div>`;
  }

  function trackerHtml() {
    const { y, m } = ui.trackerMonth;
    const dim = new Date(y, m + 1, 0).getDate();
    const today = todayStr();
    const acts = sortedActions();
    const days = Array.from({ length: dim }, (_, i) => `${y}-${pad2(m + 1)}-${pad2(i + 1)}`);
    const head = `<div class="trow thead"><div class="tname"></div>${days.map(ds => { const d = fromDateStr(ds); const n = d.getDate(); return `<div class="tcell th ${(n === 1 || n % 5 === 0 || ds === today) ? 'th-major' : ''} ${ds === today ? 'today' : ''}">${n}</div>`; }).join('')}<div class="tsum">완료</div></div>`;
    const rows = acts.map(a => {
      let doneCount = 0;
      const cells = days.map(ds => {
        const st = statusOf(ds, a.id);
        if (st === 'done') doneCount++;
        const cls = st === 'done' ? 'on' : st === 'partial' ? 'mid' : st === 'miss' ? 'miss' : '';
        return `<button type="button" class="tcell ${cls}" data-action="toggle-track" data-date="${ds}" data-id="${a.id}" aria-label="${esc(a.name)} ${fmtMD(ds)} ${st === 'done' ? '완료' : st === 'partial' ? '보통' : st === 'miss' ? '실패' : '미기록'} — 눌러서 완료 전환"></button>`;
      }).join('');
      return `<div class="trow"><div class="tname" title="${esc(a.name)}">${esc(a.name)}</div>${cells}<div class="tsum">${doneCount}일</div></div>`;
    }).join('');
    const body = acts.length ? `<div class="tracker-grid" style="--days:${dim}">${head}${rows}</div>`
      : `<div class="empty-state"><span class="hand">트래커가 비어 있어요</span><span>행동을 추가하면 한 달의 습관 흐름이 사각형으로 채워져요.</span><button type="button" class="btn primary sm" data-action="add-action">${I.plus} 행동 추가</button></div>`;
    return `<div class="act-head">
        <div><h1>행동 트래커</h1><p class="page-sub">한 달 동안의 행동 흐름을 사각형으로 한눈에 봐요. 칸을 눌러 완료를 바꿀 수 있어요.</p></div>
        <div class="page-tools">
          <button type="button" class="icon-btn" data-action="tracker-prev" aria-label="이전 달">${I.chevL}</button>
          <span class="range-pill">${y}.${pad2(m + 1)}</span>
          <button type="button" class="icon-btn" data-action="tracker-next" aria-label="다음 달">${I.chevR}</button>
          <button type="button" class="btn sm" data-action="tracker-today">이번 달</button>
        </div>
      </div>
      <div class="tracker-legend"><span><i class="sq sq-on"></i>완료</span><span><i class="sq sq-mid"></i>보통</span><span><i class="sq sq-none"></i>미기록</span></div>
      <div class="card tracker-card">${body}</div>`;
  }

  function renderActions() {
    const el = $('#view-actions');
    const tabs = [['today', '오늘의 행동'], ['table', '성공·실패 표'], ['tracker', '행동 트래커']];
    const note = ui.actSub === 'today' ? '매일의 작은 체크' : ui.actSub === 'table' ? '한 주의 성공과 실패' : '한 달의 습관 흐름';
    const seg = `<div class="subbar"><div class="seg" role="tablist" aria-label="행동 보기">${tabs.map(([k, l]) => `<button type="button" class="seg-btn ${ui.actSub === k ? 'active' : ''}" data-action="act-sub" data-sub="${k}" role="tab" aria-selected="${ui.actSub === k}">${l}</button>`).join('')}</div><span class="subbar-note hand">${note}</span></div>`;
    const body = ui.actSub === 'table' ? successTableHtml() : ui.actSub === 'tracker' ? trackerHtml() : actionsTodayHtml();
    el.innerHTML = pageHead('ACTIONS & HABITS', `행동 &amp; 습관`, '') + seg + body;
  }

  // ───────────────────────── report view ─────────────────────────
  function reportRange() {
    const anchor = ui.reportAnchor || todayStr();
    if (ui.reportPeriod === 'month') {
      const d = fromDateStr(anchor); const y = d.getFullYear(), m = d.getMonth();
      const dim = new Date(y, m + 1, 0).getDate();
      return { start: `${y}-${pad2(m + 1)}-01`, end: `${y}-${pad2(m + 1)}-${pad2(dim)}`, label: `${y}년 ${m + 1}월`, days: dim };
    }
    const start = startOfWeekMon(anchor); const end = addDaysStr(start, 6);
    return { start, end, label: `${fmtDot(start)} – ${fmtDot(end)}`, days: 7 };
  }
  function computeReport(range) {
    const blocks = state.blocks.filter(b => b.kind === 'actual' && b.date >= range.start && b.date <= range.end);
    const byCat = new Map(); let total = 0;
    const hourMin = new Array(24).fill(0);
    const areaMin = {}; AREAS.forEach(a => { areaMin[a.id] = 0; });
    const dates = new Set();
    blocks.forEach(b => {
      const dur = durationMin(b.start, b.end); if (dur <= 0) return;
      total += dur; dates.add(b.date);
      const c = catOf(b.categoryId);
      byCat.set(c.id, (byCat.get(c.id) || 0) + dur);
      areaMin[c.area] = (areaMin[c.area] || 0) + dur;
      const s = clamp(blockStartMin(b), 0, 1440), e = clamp(blockEndMin(b), 0, 1440);
      for (let h = 0; h < 24; h++) { const ov = Math.max(0, Math.min(e, h * 60 + 60) - Math.max(s, h * 60)); if (ov > 0) hourMin[h] += ov; }
    });
    const cats = state.categories.map(c => ({ cat: c, min: byCat.get(c.id) || 0 })).filter(x => x.min > 0).sort((a, b) => b.min - a.min);
    return { blocks: blocks.filter(b => durationMin(b.start, b.end) > 0), total, cats, hourMin, areaMin, dateCount: dates.size };
  }
  function polar(cx, cy, r, deg) { const rad = deg * Math.PI / 180; return [cx + r * Math.cos(rad), cy + r * Math.sin(rad)]; }
  function donutArc(cx, cy, rIn, rOut, a0, a1) {
    const gap = Math.min(1.2, Math.max(0.15, (a1 - a0) / 8));
    const s0 = a0 + gap, s1 = a1 - gap;
    const large = (s1 - s0) > 180 ? 1 : 0;
    const [x0, y0] = polar(cx, cy, rOut, s0), [x1, y1] = polar(cx, cy, rOut, s1);
    const [x2, y2] = polar(cx, cy, rIn, s1), [x3, y3] = polar(cx, cy, rIn, s0);
    return `M${x0.toFixed(2)} ${y0.toFixed(2)} A${rOut} ${rOut} 0 ${large} 1 ${x1.toFixed(2)} ${y1.toFixed(2)} L${x2.toFixed(2)} ${y2.toFixed(2)} A${rIn} ${rIn} 0 ${large} 0 ${x3.toFixed(2)} ${y3.toFixed(2)} Z`;
  }
  function donutSvg(cats, total) {
    if (!total) return `<svg class="donut" viewBox="0 0 190 190" aria-hidden="true"><circle cx="95" cy="95" r="72" fill="none" stroke="var(--line)" stroke-width="28"/></svg>`;
    let a = -90;
    const segs = cats.map(({ cat, min }) => {
      const a0 = a, a1 = a + (min / total) * 360; a = a1;
      return `<path d="${donutArc(95, 95, 58, 86, a0, a1)}" fill="var(--sh${clampShade(cat.shade)})" stroke="var(--surface)" stroke-width="2"/>`;
    }).join('');
    return `<svg class="donut" viewBox="0 0 190 190" role="img" aria-label="카테고리별 시간 도넛 차트">${segs}</svg>`;
  }
  function radarSvg(areaMin) {
    const cx = 160, cy = 148, R = 88, n = AREAS.length;
    const vals = AREAS.map(a => areaMin[a.id] || 0);
    const maxV = Math.max(...vals, 1);
    const ang = i => i * (360 / n); // 0 = 위, 시계방향
    const pt = (r, deg) => { const rad = (deg - 90) * Math.PI / 180; return [cx + r * Math.cos(rad), cy + r * Math.sin(rad)]; };
    let grid = '';
    [0.25, 0.5, 0.75, 1].forEach(lv => {
      grid += `<polygon class="radar-grid-line" points="${AREAS.map((_, i) => { const [x, y] = pt(R * lv, ang(i)); return x.toFixed(1) + ',' + y.toFixed(1); }).join(' ')}"/>`;
    });
    AREAS.forEach((_, i) => { const [x, y] = pt(R, ang(i)); grid += `<line class="radar-axis" x1="${cx}" y1="${cy}" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}"/>`; });
    const vpts = vals.map((v, i) => { const r = v > 0 ? Math.max(2, R * (v / maxV)) : 0; const [x, y] = pt(r, ang(i)); return x.toFixed(1) + ',' + y.toFixed(1); }).join(' ');
    const dots = vals.map((v, i) => { if (!v) return ''; const [x, y] = pt(R * (v / maxV), ang(i)); return `<circle class="radar-dot" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="3"/>`; }).join('');
    const labels = AREAS.map((a, i) => {
      const deg = ang(i); const [lx, ly] = pt(R + 14, deg);
      const anchor = (i === 0 || i === 3) ? 'middle' : (i === 1 || i === 2 ? 'start' : 'end');
      const dy = i === 0 ? -4 : (i === 3 ? 10 : 2);
      return `<text class="radar-lbl" x="${lx.toFixed(1)}" y="${(ly + dy).toFixed(1)}" text-anchor="${anchor}">${a.name}</text>
        <text class="radar-val" x="${lx.toFixed(1)}" y="${(ly + dy + 12).toFixed(1)}" text-anchor="${anchor}">${vals[i] ? formatDuration(vals[i]) : '0분'}</text>`;
    }).join('');
    return `<svg class="radar" viewBox="0 0 320 296" role="img" aria-label="영역별 밸런스 레이더 차트">${grid}<polygon class="radar-poly" points="${vpts}"/>${dots}${labels}</svg>`;
  }
  function searchAll(q) {
    q = String(q || '').trim().toLowerCase(); if (!q) return [];
    const res = [];
    state.blocks.forEach(b => {
      const cat = catOf(b.categoryId);
      if ((b.title + ' ' + cat.name + ' ' + (b.memo || '')).toLowerCase().includes(q)) {
        res.push({ kind: 'block', id: b.id, date: b.date, title: b.title || '제목 없음', dateLabel: fmtMD(b.date), meta: `${b.kind === 'plan' ? '계획' : '실행'} · ${cat.name} · ${b.start}–${b.end}${b.memo ? ' · ' + b.memo : ''}` });
      }
    });
    state.entries.forEach(e => {
      if (((e.title || '') + ' ' + (e.memo || '')).toLowerCase().includes(q)) {
        const sm = entryStartMin(e);
        res.push({ kind: 'entry', id: e.id, date: e.date, title: e.title || '메모', dateLabel: fmtMD(e.date), meta: `${sm != null ? minToHHMM(sm) + ' · ' : ''}${e.done ? '완료' : '미완료'}${e.memo ? ' · ' + e.memo : ''}` });
      }
    });
    res.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
    return res;
  }
  function searchResultsHtml(q) {
    const qq = String(q || '').trim();
    if (!qq) return `<p class="sr-empty">제목 · 메모 · 카테고리 이름으로 모든 기록을 찾아볼 수 있어요.</p>`;
    const res = searchAll(qq);
    if (!res.length) return `<p class="sr-empty">‘${esc(qq)}’와 일치하는 기록이 없어요.</p>`;
    return `<p class="sr-empty">검색 결과 ${res.length}건</p>` + res.slice(0, 60).map(r => `<button type="button" class="sr-row" data-action="report-jump" data-kind="${r.kind}" data-id="${r.id}" data-date="${r.date}">
      <span class="sr-badge ${r.kind === 'block' ? 'actual' : ''}">${r.kind === 'block' ? '타임블록' : '기록'}</span>
      <span class="sr-main"><span class="sr-title">${esc(r.title)}</span><span class="sr-meta">${esc(r.meta)}</span></span>
      <span class="sr-date">${r.dateLabel}</span></button>`).join('');
  }

  function reportHtml() {
    const range = reportRange();
    const rep = computeReport(range);
    const total = rep.total;
    const avg = rep.dateCount ? Math.round(total / rep.dateCount) : 0;
    const maxHour = Math.max(...rep.hourMin, 1);
    const peak = rep.hourMin.indexOf(Math.max(...rep.hourMin));
    const catRows = rep.cats.length ? rep.cats.map(({ cat, min }) => {
      const pct = Math.round(min / total * 100);
      return `<div class="cat-row"><span class="sw" style="background:var(--sh${clampShade(cat.shade)})"></span><span class="cat-name">${esc(cat.name)}</span><span class="cat-bar"><i style="width:${pct}%"></i></span><span class="cat-time">${formatDuration(min)}</span><span class="cat-pct">${pct}%</span></div>`;
    }).join('') : `<p class="sr-empty">이 기간에는 실행(Actual) 타임블록이 없어요. 일간 탭의 ‘실행 타임라인’에서 블록을 추가해 보세요.</p>`;
    const hbars = rep.hourMin.map((v, h) => {
      const pct = v > 0 ? Math.max(3, v / maxHour * 100) : 0;
      const isPeak = v > 0 && v === maxHour;
      return `<div class="hbar-col" title="${h}시 · ${v}분"><span class="hbar-val">${isPeak ? v : ''}</span><div class="hbar ${v ? '' : 'zero'}" style="height:${pct.toFixed(1)}%"></div></div>`;
    }).join('');
    const hlbls = rep.hourMin.map((_, h) => `<span>${h % 3 === 0 ? h : ''}</span>`).join('');
    const areaMax = Math.max(...AREAS.map(a => rep.areaMin[a.id] || 0), 1);
    const areaRows = AREAS.map(a => {
      const v = rep.areaMin[a.id] || 0; const pct = total ? Math.round(v / total * 100) : 0;
      return `<div class="area-row"><span class="an">${a.name}</span><span class="ab"><i style="width:${Math.round(v / areaMax * 100)}%"></i></span><span class="av">${v ? formatDuration(v) + ' · ' + pct + '%' : '0분'}</span></div>`;
    }).join('');
    const seg = `<div class="seg" role="tablist" aria-label="레포트 기간"><button type="button" class="seg-btn ${ui.reportPeriod === 'week' ? 'active' : ''}" data-action="report-period" data-period="week">주간</button><button type="button" class="seg-btn ${ui.reportPeriod === 'month' ? 'active' : ''}" data-action="report-period" data-period="month">월간</button></div>`;
    const nav = `<button type="button" class="icon-btn" data-action="report-prev" aria-label="이전 기간">${I.chevL}</button><span class="range-pill">${range.label}</span><button type="button" class="icon-btn" data-action="report-next" aria-label="다음 기간">${I.chevR}</button><button type="button" class="btn sm" data-action="report-today">오늘</button>`;
    return pageHead('TIME REPORT', `시간 레포트`, '')
      + `<p class="page-sub" style="margin:-6px 0 12px">실행(Actual) 타임블록을 기준으로 시간 · 비율 · 밸런스만 계산해요.</p>`
      + `<div class="rep-controls">${seg}${nav}</div>`
      + `<div class="card rep-summary">
          <div class="rep-total"><p class="eyebrow">TOTAL TIME</p><strong>${formatDuration(total)}</strong><span>총 기록 시간</span></div>
          <div class="rep-stats">
            <div><span>기록 블록</span><strong>${rep.blocks.length}개</strong></div>
            <div><span>기록한 날</span><strong>${rep.dateCount}일</strong></div>
            <div><span>하루 평균</span><strong>${formatDuration(avg)}</strong></div>
            <div><span>기간</span><strong>${range.days}일</strong></div>
          </div>
        </div>`
      + `<div class="rep-grid">
          <div class="card rep-card rep-donut">
            <div class="card-head"><h2>카테고리별 시간</h2><span class="hand card-note">도넛 차트</span></div>
            <div class="donut-wrap">${donutSvg(rep.cats, total)}<div class="donut-center"><strong>${total ? formatDuration(total) : '0분'}</strong><span>${total ? '총 기록' : '기록 없음'}</span></div></div>
            <div class="cat-list">${catRows}</div>
          </div>
          <div class="rep-col">
            <div class="card rep-card rep-hours">
              <div class="card-head"><h2>시간대별 집중 분포</h2><span class="hand card-note">0 — 23시</span></div>
              <div class="hbars">${hbars}</div>
              <div class="hbar-lbls">${hlbls}</div>
              <p class="rep-note">${total ? `가장 집중한 시간은 <b>${pad2(peak)}시</b> (${rep.hourMin[peak]}분)예요.` : '기간 안에 기록이 쌓이면 시간대별 분포가 보여요.'}</p>
            </div>
            <div class="card rep-card rep-radar">
              <div class="card-head"><h2>영역별 밸런스</h2><span class="hand card-note">육각 레이더</span></div>
              <div class="radar-wrap">${radarSvg(rep.areaMin)}</div>
              <div class="area-list">${areaRows}</div>
            </div>
          </div>
        </div>`
      + `<div class="card rep-search">
          <div class="card-head"><h2>전체 기록 검색</h2><span class="hand card-note">키워드</span></div>
          <div class="search-field">${I.search}<input id="report-search" type="search" data-input="report-search" placeholder="제목 · 메모 · 카테고리로 모든 기록 검색" value="${esc(ui.reportQ)}" aria-label="전체 기록 키워드 검색"></div>
          <div id="search-results" class="search-results">${searchResultsHtml(ui.reportQ)}</div>
        </div>`;
  }
  function renderReport() { const el = $('#view-report'); el.innerHTML = reportHtml(); }

  // ───────────────────────── goals view ─────────────────────────
  function goalStatusInfo(g) {
    const today = todayStr();
    if (g.progress >= 100) return { label: '완료', cls: 'done' };
    if (g.endDate && today > g.endDate) return { label: `D+${Math.max(1, daysBetween(g.endDate, today))}`, cls: 'late' };
    if (g.endDate) { const n = daysBetween(today, g.endDate); return { label: n === 0 ? 'D-DAY' : `D-${n}`, cls: '' }; }
    return { label: '진행 중', cls: '' };
  }
  function goalCardHtml(g) {
    const ms = g.milestones || [];
    const st = goalStatusInfo(g);
    const msHtml = ms.length ? `<div class="ms-list">${ms.map(m => {
      if (ui.msEdit && ui.msEdit.goal === g.id && ui.msEdit.ms === m.id) {
        return `<div class="ms-row editing" data-ms-id="${m.id}">
          <form class="ms-edit-form" data-form="ms-edit" data-goal="${g.id}" data-ms="${m.id}" autocomplete="off">
            <input type="text" class="ms-edit-input" name="ms-text" value="${esc(m.text)}" maxlength="80" aria-label="마일스톤 수정" required>
            <button type="submit" class="ms-edit-save" aria-label="마일스톤 저장">${I.check}</button>
            <button type="button" class="ms-edit-cancel" data-action="cancel-edit-ms" aria-label="마일스톤 수정 취소">×</button>
          </form>
        </div>`;
      }
      return `<div class="ms-row" data-ms-id="${m.id}">
        <button type="button" class="subcheck ${m.done ? 'on' : ''}" data-action="toggle-ms" data-goal="${g.id}" data-ms="${m.id}"><span class="subbox">${m.done ? I.check : ''}</span><span class="${m.done ? 'strike' : ''}">${esc(m.text)}</span></button>
        <button type="button" class="ms-edit" data-action="edit-ms" data-goal="${g.id}" data-ms="${m.id}" aria-label="${esc(m.text)} 수정">${I.edit}</button>
        <button type="button" class="ms-del" data-action="delete-ms" data-goal="${g.id}" data-ms="${m.id}" aria-label="${esc(m.text)} 삭제">×</button>
      </div>`;
    }).join('')}</div>` : `<p class="goal-noms">마일스톤을 추가하면 체크할 때마다 진행률이 자동으로 올라가요. 슬라이더로 직접 조정해도 돼요.</p>`;
    return `<article class="card goal-card ${g.progress >= 100 ? 'done' : ''}" data-goal-id="${g.id}">
      <div class="goal-head">
        <h3>${esc(g.title)}</h3>
        <div class="goal-tools">
          <button type="button" class="icon-btn sm" data-action="edit-goal" data-id="${g.id}" aria-label="${esc(g.title)} 수정">${I.edit}</button>
          <button type="button" class="icon-btn sm" data-action="delete-goal" data-id="${g.id}" aria-label="${esc(g.title)} 삭제">${I.trash}</button>
        </div>
      </div>
      <p class="goal-period">${fmtDot(g.startDate)} ~ ${fmtDot(g.endDate)} <span class="goal-dday">${st.label}</span></p>
      <div class="goal-prog"><strong class="goal-pct hand" data-pct="${g.id}">${g.progress}<small>%</small></strong><div class="bar"><span data-bar="${g.id}" style="width:${g.progress}%"></span></div></div>
      ${msHtml}
      <form class="ms-add" data-form="ms-add" data-goal="${g.id}" autocomplete="off"><input type="text" name="ms-text" placeholder="마일스톤 추가 (예: 로고 시안 3종 완성)" maxlength="80" aria-label="새 마일스톤"><button type="submit" class="btn sm" aria-label="마일스톤 추가">＋</button></form>
      <div class="goal-slider-row"><span>진행률</span><input type="range" min="0" max="100" step="1" value="${g.progress}" data-input="goal-slider" data-change="goal-slider" data-id="${g.id}" aria-label="${esc(g.title)} 진행률 조정"><span class="slider-val" data-val="${g.id}">${g.progress}%</span></div>
    </article>`;
  }
  function goalsHtml() {
    const all = state.goals.slice().sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));
    const counts = { all: all.length, active: all.filter(g => g.progress < 100).length, done: all.filter(g => g.progress >= 100).length };
    const list = all.filter(g => ui.goalFilter === 'all' ? true : ui.goalFilter === 'done' ? g.progress >= 100 : g.progress < 100);
    const chips = [['all', '전체'], ['active', '진행 중'], ['done', '완료']].map(([k, l]) => `<button type="button" class="chip-btn ${ui.goalFilter === k ? 'active' : ''}" data-action="goal-filter" data-filter="${k}">${l} ${counts[k]}</button>`).join('');
    const body = list.length ? `<div class="goal-grid">${list.map(goalCardHtml).join('')}</div>`
      : `<div class="card"><div class="empty-state"><span class="hand">${all.length ? '이 분류에 목표가 없어요' : '아직 목표가 없어요'}</span><span>${all.length ? '다른 분류를 눌러 보세요.' : '이번 달 목표를 세우고 마일스톤으로 하나씩 채워 보세요.'}</span>${all.length ? '' : `<button type="button" class="btn primary sm" data-action="add-goal">${I.plus} 새 목표</button>`}</div></div>`;
    return pageHead('GOALS', `목표 관리`, `<button type="button" class="btn primary" data-action="add-goal">${I.plus} 새 목표</button>`)
      + `<div class="goal-topbar"><div class="chips">${chips}</div><span class="subbar-note hand">이루고 싶은 것을 천천히</span></div>` + body;
  }
  function renderGoals() { const el = $('#view-goals'); el.innerHTML = goalsHtml(); }

  // ───────────────────────── settings view ─────────────────────────
  function shadeOptions(sel) {
    const names = ['1 · 가장 진한 블랙', '2', '3', '4', '5', '6', '7', '8 · 가장 옅은 그레이'];
    return names.map((n, i) => `<option value="${i}" ${clampShade(sel) === i ? 'selected' : ''}>톤 ${n}</option>`).join('');
  }
  function areaOptions(sel) { return AREAS.map(a => `<option value="${a.id}" ${a.id === sel ? 'selected' : ''}>${a.name}</option>`).join(''); }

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
  // 설정 화면의 동기화 입력칸을 저장된 설정으로 채운다 (빈칸으로 남아 '설정이 사라진' 것처럼 보이지 않도록)
  let syncingFormHydrate = false;
  function syncFormConfig(cfg) {
    const form = $('#view-settings [data-form="sync-form"]');
    if (!form) return;
    const vals = { 'sync-url': cfg ? cfg.url : '', 'sync-key': cfg ? cfg.anonKey : '', 'sync-code': cfg ? cfg.code : '' };
    Object.keys(vals).forEach(name => {
      const inp = form.querySelector(`[name="${name}"]`);
      if (!inp || document.activeElement === inp) return; // 입력 중인 칸은 건드리지 않는다
      if (!inp.value && vals[name]) inp.value = vals[name];
    });
    // 설정이 있는데 동작 버튼(지금 동기화·연결 해제)이 없는 렌더라면 한 번 다시 그린다
    if (cfg && !syncingFormHydrate && !form.querySelector('[data-action="sync-now"]')) {
      syncingFormHydrate = true;
      try { renderSettings(); } finally { syncingFormHydrate = false; }
    }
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
    syncFormConfig(cfg);
  }

  function settingsHtml() {
    const st = window.TimePlannerSync ? window.TimePlannerSync.getStatus() : { mode: 'local' };
    const cfg = window.TimePlannerSync ? window.TimePlannerSync.getConfig() : null;
    const themeCards = [['light', '라이트', I.sun], ['dark', '다크', I.moon], ['system', '시스템', I.monitor]].map(([m, l, ic]) => `<button type="button" class="opt-card ${state.settings.theme === m ? 'active' : ''}" data-action="set-theme" data-mode="${m}">${ic}${l}</button>`).join('');
    const fontCards = Object.entries(FONTS).map(([k, f]) => `<button type="button" class="font-card ${state.settings.font === k ? 'active' : ''}" data-action="set-font" data-font="${k}"><span class="fc-sample" style="font-family:${f.stack}">yesno planner Aa 123</span><span class="fc-name">${esc(f.name)}</span></button>`).join('');
    const catRows = state.categories.map(c => `<div class="cat-edit-row" data-cat-id="${c.id}">
        <button type="button" class="cat-swatch-btn shade-${clampShade(c.shade)}" data-action="cycle-shade" data-id="${c.id}" aria-label="${esc(c.name)} 톤 바꾸기 — 현재 톤 ${clampShade(c.shade) + 1}" title="눌러서 톤 바꾸기"></button>
        <input type="text" value="${esc(c.name)}" data-change="cat-name" data-id="${c.id}" aria-label="카테고리 이름" maxlength="24">
        <select data-change="cat-area" data-id="${c.id}" aria-label="${esc(c.name)} 영역">${areaOptions(c.area)}</select>
        <button type="button" class="icon-btn sm" data-action="delete-category" data-id="${c.id}" aria-label="${esc(c.name)} 삭제">${I.trash}</button>
      </div>`).join('');
    const newShade = state.categories.length % 8;
    const counts = `할 일·기록 ${state.entries.length}개 · 타임블록 ${state.blocks.length}개 · 템플릿 ${state.blockTemplates.length}개 · 행동 ${state.actions.length}개 · 목표 ${state.goals.length}개 · 사진 ${Object.keys(state.photos).length}장 · 카테고리 ${state.categories.length}개`;

    return pageHead('SETTINGS', `설정`, '')
      + `<div class="settings-wrap">
        <section class="card set-card">
          <div class="card-head"><div><p class="eyebrow">APPEARANCE</p><h2>테마 &amp; 폰트</h2></div><span class="hand card-note">취향대로 꾸미기</span></div>
          <p class="set-sub">모드 — 블랙 앤 화이트 톤은 그대로, 밝고 어둡게</p>
          <div class="theme-options">${themeCards}</div>
          <p class="set-sub">폰트 — 손글씨를 고르면 타이틀과 메모가 손글씨로 바뀌어요</p>
          <div class="font-cards">${fontCards}</div>
        </section>

        <section class="card set-card">
          <div class="card-head"><div><p class="eyebrow">CATEGORIES</p><h2>카테고리 &amp; 영역</h2></div><span class="hand card-note">흑백 톤 8단계</span></div>
          <div class="cat-edit-list">${catRows}</div>
          <form class="new-cat-form" data-form="cat-add" autocomplete="off">
            <input type="text" name="name" placeholder="새 카테고리 이름 (예: 클라이언트 미팅)" maxlength="24" aria-label="새 카테고리 이름">
            <select name="area" aria-label="새 카테고리 영역">${areaOptions('work')}</select>
            <select name="shade" aria-label="새 카테고리 톤">${shadeOptions(newShade)}</select>
            <button type="submit" class="btn primary sm">${I.plus} 추가</button>
          </form>
          <p class="data-note">카테고리는 타임블록 색(흑백 톤)과 레포트의 도넛 차트에 쓰여요. 영역은 육각 레이더 밸런스 차트의 6개 축이 됩니다. 이름 · 영역은 바꾸는 즉시 저장돼요. 쓰던 블록이 있는 카테고리를 지우면 첫 번째 카테고리로 옮겨져요.</p>
        </section>

        <section class="card set-card tpl-manage-card">
          <div class="card-head"><div><p class="eyebrow">TEMPLATES</p><h2>자주 쓰는 블록 템플릿</h2></div><span class="hand card-note">저장 ${state.blockTemplates.length}개</span></div>
          <div data-tpl-manage>${templateManageRowsHtml()}</div>
          <p class="data-note">타임블록 추가·수정 모달(할 일의 <b>⏱️ 실행 기록</b> 모달 포함)에서 <b>★ 자주 쓰는 블록으로 저장</b>을 누르면 여기에 모여요. 일간 탭 <b>실행 타임라인</b> 카드의 <b>템플릿 불러오기</b>에서 여러 개를 골라 보고 있는 날짜에 한 번에 추가할 수 있어요.</p>
        </section>

        <section class="card set-card">
          <div class="card-head"><div><p class="eyebrow">CLOUD SYNC</p><h2>클라우드 동기화 (Supabase)</h2></div><span class="hand card-note">여러 기기에서 이어 쓰기</span></div>
          <div class="sync-banner" data-sync-banner data-mode="${st.mode || 'local'}">${syncBannerHtml(st)}</div>
          <form class="sync-form" data-form="sync-form" autocomplete="off" novalidate>
            <div class="sync-field full"><label for="sync-url">Supabase Project URL</label><input id="sync-url" name="sync-url" type="text" inputmode="url" placeholder="https://xxxx.supabase.co" value="${esc(cfg ? cfg.url : '')}"></div>
            <div class="sync-field full"><label for="sync-key">Anon Key</label><div class="key-wrap"><input id="sync-key" name="sync-key" type="password" placeholder="eyJ... 또는 sb_publishable_..." value="${esc(cfg ? cfg.anonKey : '')}"><button type="button" class="icon-btn" data-action="toggle-key" aria-label="키 보기">${I.eye}</button></div></div>
            <div class="sync-field full"><label for="sync-code">동기화 코드 (여러 기기에 같은 코드 입력)</label><input id="sync-code" name="sync-code" type="text" placeholder="예: sumin-planner-2026" value="${esc(cfg ? cfg.code : '')}"></div>
            <div class="sync-actions sim-actions" style="grid-column:1 / -1">
              <button type="submit" class="btn primary sm">${I.cloud} 연결 및 동기화</button>
              ${cfg ? `<button type="button" class="btn ghost sm" data-action="sync-now">${I.refresh} 지금 동기화</button><button type="button" class="btn ghost sm" data-action="sync-disconnect">연결 해제</button>` : ''}
            </div>
          </form>
          <details class="sql-help">
            <summary>Supabase 테이블 만들기 (SQL 복사)</summary>
            <p>Supabase 대시보드 → SQL Editor 에서 아래 SQL을 한 번 실행한 뒤, 이 화면에 Project URL · Anon Key · 동기화 코드를 입력하세요. 동기화 코드는 이 기기에서 SHA-256 해시로 바뀌어 행 ID로만 저장되므로, 서버에는 코드 원문이 남지 않아요. 사진은 압축된 작은 이미지로 함께 동기화됩니다 — 개인용으로는 이 설정 그대로 쓸 수 있고, 더 강한 보안이 필요하면 Supabase Auth 로그인과 사용자별 정책을 추가하면 됩니다.</p>
            <div class="code-block"><pre>${esc(SQL_SNIPPET)}</pre><button type="button" class="btn sm" data-action="copy-sql">${I.check} 복사</button></div>
          </details>
        </section>

        <section class="card set-card">
          <div class="card-head"><div><p class="eyebrow">DATA</p><h2>백업 &amp; 복원</h2></div><span class="hand card-note">JSON으로 안전하게</span></div>
          <div class="data-actions">
            <button type="button" class="btn ghost sm" data-action="export-json">${I.download} JSON 내보내기</button>
            <button type="button" class="btn ghost sm" data-action="import-json">${I.upload} JSON 가져오기</button>
            <button type="button" class="btn ghost sm" data-action="reset-all">${I.trash} 전체 초기화</button>
          </div>
          <p class="data-note">${counts}. 모든 데이터는 이 브라우저(localStorage)에 즉시 저장되고, 내보낸 JSON 파일로 다른 기기에서 그대로 복원할 수 있어요(사진 포함).</p>
        </section>

        <section class="card set-card">
          <div class="card-head"><div><p class="eyebrow">INSTALL</p><h2>홈 화면에 추가</h2></div><span class="hand card-note">단독 앱처럼 쓰기</span></div>
          <p class="page-sub">https 또는 localhost로 열면 홈 화면에 추가해 전체 화면 앱처럼 쓸 수 있고, 한 번 열어 두면 인터넷이 없어도 기록돼요.</p>
          ${deferredPrompt ? `<button type="button" class="btn primary sm" data-action="install-app" style="margin-top:10px">${I.download} 앱으로 설치</button>` : ''}
          <div class="install-steps">
            <div><strong>iPhone · iPad (Safari)</strong>공유 버튼 → ‘홈 화면에 추가’</div>
            <div><strong>Android · Chrome</strong>메뉴(⋮) → ‘앱 설치’ / ‘홈 화면에 추가’</div>
            <div><strong>데스크톱 Chrome · Edge</strong>주소창 오른쪽 설치 아이콘</div>
            <div><strong>Mac Safari</strong>파일 → ‘Dock에 추가’</div>
          </div>
          <p class="about-line">yesno planner v${APP_VERSION} · 블랙 앤 화이트 시간 기록 다이어리 · 오프라인에서도 기록되고, 클라우드를 연결하면 기기끼리 자동으로 동기화돼요.</p>
          <div class="update-row">
            <button type="button" class="btn ghost sm" data-action="check-update">${I.refresh} 업데이트 확인 (새로고침)</button>
            <span class="update-note">새 버전이 있으면 캐시를 비우고 새로 불러와요.</span>
          </div>
        </section>
      </div>`;
  }
  function renderSettings() { const el = $('#view-settings'); el.innerHTML = settingsHtml(); updateStatusUI(); }

  // ───────────────────────── modal forms ─────────────────────────
  function entryStartOptions(selMin) {
    let out = `<option value="" ${selMin == null ? 'selected' : ''}>시간 미지정</option>`;
    const mins = [];
    for (let m = ENTRY_DAY_START_MIN; m <= 23 * 60 + 45; m += ENTRY_STEP_MIN) mins.push(m);
    // 구버전(0~5시, 24:00) 기록을 편집할 때는 그 값도 유지한다.
    if (selMin != null && (selMin < ENTRY_DAY_START_MIN || selMin > 23 * 60 + 45)) mins.push(selMin);
    mins.sort((a, b) => a - b);
    let prev = null;
    mins.forEach(m => {
      if (m === prev) return;
      prev = m;
      out += `<option value="${m}" ${selMin === m ? 'selected' : ''}>${minToHHMM(m)}</option>`;
    });
    return out;
  }
  function entryEndOptions(startMin, selEndMin) {
    let out = `<option value="" ${selEndMin == null ? 'selected' : ''}>지정 안 함 (시각만)</option>`;
    if (startMin == null) return out;
    const first = Math.ceil((startMin + 1) / ENTRY_STEP_MIN) * ENTRY_STEP_MIN;
    for (let m = first; m <= 1440; m += ENTRY_STEP_MIN) {
      out += `<option value="${m}" ${selEndMin === m ? 'selected' : ''}>${minToHHMM(m)}</option>`;
    }
    return out;
  }
  function selectedMin(sel) {
    if (!sel || sel.value === '') return null;
    const n = Number(sel.value);
    return isFinite(n) ? n : null;
  }
  function refreshEntryEndOptions(form, preferredEnd) {
    const startSel = form.querySelector('[name="startMin"]');
    const endSel = form.querySelector('[name="endMin"]');
    if (!startSel || !endSel) return;
    const startMin = selectedMin(startSel);
    let endMin = preferredEnd != null ? preferredEnd : selectedMin(endSel);
    if (endMin != null && (startMin == null || endMin <= startMin)) endMin = null;
    endSel.innerHTML = entryEndOptions(startMin, endMin);
  }
  function syncEntryTimeUI(form) {
    const startSel = form.querySelector('[name="startMin"]');
    const endSel = form.querySelector('[name="endMin"]');
    const startMin = selectedMin(startSel), endMin = selectedMin(endSel);
    const valid = startMin != null && endMin != null && endMin > startMin;
    const badge = form.querySelector('[data-duration-badge]');
    if (badge) {
      badge.textContent = valid ? formatDuration(endMin - startMin) : '—';
      badge.classList.toggle('empty', !valid);
    }
    const box = form.querySelector('[data-entry-link-box]');
    const cb = form.querySelector('input[name="linkBlock"]');
    const cat = form.querySelector('select[name="blockCategoryId"]');
    if (box) box.hidden = !valid;
    if (!valid) {
      if (cb) cb.disabled = true;
      if (cat) cat.disabled = true;
      return;
    }
    if (cb) cb.disabled = false;
    // 새 기록에서 종료 시간을 처음 선택하면 타임블록·레포트 연동을 기본 활성화한다.
    if (form.dataset.new === '1' && cb && !form.dataset.linkTouched && !form.dataset.autoLinked) {
      cb.checked = true;
      form.dataset.autoLinked = '1';
    }
    if (cat) cat.disabled = !(cb && cb.checked);
  }
  function timeOptions(kind, sel) {
    const from = kind === 'start' ? 0 : 15, to = kind === 'start' ? 23 * 60 + 45 : 24 * 60;
    let out = '';
    for (let m = from; m <= to; m += 15) { const v = minToHHMM(m); out += `<option value="${v}" ${v === sel ? 'selected' : ''}>${v}</option>`; }
    return out;
  }

  function openEntryModal(opts) {
    opts = opts || {};
    const e = opts.id ? state.entries.find(x => x.id === opts.id) : null;
    const date = e ? e.date : opts.date;
    const startMin = e ? entryStartMin(e) : (opts.hour === '' || opts.hour == null ? null : clamp(Number(opts.hour), 0, 24) * 60);
    const endMin = e ? entryEndMin(e) : null;
    const photoId = e ? e.photoId : null;
    const photoOk = photoId && state.photos[photoId];
    const linked = e && e.linkedBlockId ? state.blocks.find(b => b.id === e.linkedBlockId) : null;
    const linkChecked = !!(linked && e && e.linkedBlockId);
    const canLink = startMin != null && endMin != null && endMin > startMin;
    const catId = (linked && linked.categoryId) || (state.categories[0] && state.categories[0].id) || '';
    openModal(`<div class="modal-head"><h3>${e ? '기록 수정' : '기록 추가'}</h3><button type="button" class="icon-btn sm" data-action="modal-close" aria-label="닫기">${I.x}</button></div>
      <form class="modal-form" data-form="entry" data-id="${e ? e.id : ''}" data-date="${date}" data-new="${e ? '0' : '1'}" autocomplete="off">
        <p class="page-sub" style="margin-top:-8px">${fmtKoLong(date)}</p>
        <label class="field"><span>할 일 · 기록</span><input type="text" name="title" value="${esc(e ? e.title : '')}" placeholder="예: 로고 시안 2차 정리" maxlength="70" required></label>
        <label class="field"><span>메모 (손글씨 한 줄)</span><textarea name="memo" rows="2" maxlength="300" placeholder="오늘의 한 줄 메모">${esc(e ? e.memo : '')}</textarea></label>
        <div class="field-row three entry-time-row">
          <label class="field"><span>시작 시간 (15분 단위)</span><select name="startMin" data-change="entry-start">${entryStartOptions(startMin)}</select></label>
          <label class="field"><span>종료 시간 (지속 시간)</span><select name="endMin" data-change="entry-end">${entryEndOptions(startMin, endMin)}</select></label>
          <div class="field"><span>지속 시간</span><div class="duration-badge ${canLink ? '' : 'empty'}" data-duration-badge aria-live="polite">${canLink ? formatDuration(endMin - startMin) : '—'}</div></div>
        </div>
        <div class="entry-link-box" data-entry-link-box ${canLink ? '' : 'hidden'}>
          <label class="entry-link-toggle"><input type="checkbox" name="linkBlock" data-change="entry-link-toggle" ${linkChecked ? 'checked' : ''} ${canLink ? '' : 'disabled'}><span>실행 타임블록·레포트에도 함께 기록</span></label>
          <label class="field entry-link-cat"><span>블록 카테고리</span><select name="blockCategoryId" data-change="entry-link-cat" ${canLink && linkChecked ? '' : 'disabled'}>${state.categories.map(c => `<option value="${c.id}" ${c.id === catId ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select></label>
          <p class="entry-link-note">저장하면 실행(Actual) 타임블록이 함께 만들어지고 시간 레포트에 반영돼요.</p>
        </div>
        <div class="field"><span>사진 (로컬 이미지 · 썸네일)</span>
          <div class="photo-box">
            <img class="photo-preview${photoOk ? ' photo-thumb' : ''}" data-photo-preview src="${photoOk ? state.photos[photoId].dataUrl : ''}" ${photoOk ? '' : 'hidden'} alt="첨부 사진 미리보기" ${photoOk ? `data-photo-open="${photoId}" data-photo-date="${esc(date)}" title="사진 크게 보기"` : ''}>
            <div class="photo-actions">
              <input type="file" accept="image/*" id="entry-photo-input" data-change="entry-photo" hidden>
              <input type="hidden" name="photoId" value="${photoOk ? photoId : ''}">
              <button type="button" class="btn sm" data-action="pick-photo">${I.photo} 사진 선택</button>
              <button type="button" class="btn sm ghost" data-action="remove-photo" ${photoOk ? '' : 'hidden'}>빼기</button>
            </div>
          </div>
        </div>
        <div class="modal-actions">
          ${e ? `<button type="button" class="btn danger sm spacer" data-action="delete-entry" data-id="${e.id}">${I.trash} 삭제</button>` : ''}
          <button type="button" class="btn ghost" data-action="modal-close">취소</button>
          <button type="submit" class="btn primary">${e ? '저장' : '기록 추가'}</button>
        </div>
      </form>`);
    const form = $('#modal-root form[data-form="entry"]');
    if (form) syncEntryTimeUI(form);
  }

  // ───────────────────────── block templates (★ 자주 쓰는 블록) ─────────────────────────
  let pickerDate = null;
  let tplSelected = new Set();
  function sortedBlockTemplates() {
    return state.blockTemplates.slice().sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0) || String(a.id).localeCompare(String(b.id)));
  }
  function blockTemplateMetaHtml(t) {
    const c = catOf(t.categoryId);
    return `<span class="tpl-meta"><i class="tpl-sh" style="background:var(--sh${clampShade(c.shade)})"></i>${t.kind === 'plan' ? '계획' : '실행'} · ${t.start}–${t.end} · ${esc(c.name)}</span>`;
  }
  function blockTplChipsHtml() {
    const list = sortedBlockTemplates();
    if (!list.length) return '<span class="tpl-chips-empty">저장된 템플릿이 없어요 — 아래 ★ 자주 쓰는 블록으로 저장을 누르면 여기에 칩으로 나타나요</span>';
    return list.map(t => `<button type="button" class="tpl-chip" data-action="apply-block-template" data-id="${t.id}" title="${esc(t.title)} · ${t.kind === 'plan' ? '계획' : '실행'} ${t.start}–${t.end}"><span class="tpl-chip-kind">${t.kind === 'plan' ? '계획' : '실행'}</span><span class="tpl-chip-title">${esc(t.title)}</span><span class="tpl-chip-time">${t.start}–${t.end}</span></button>`).join('');
  }
  function setSelectValue(sel, val) {
    if (!sel) return;
    sel.value = val;
    if (sel.value !== val && sel.options.length) sel.selectedIndex = 0;
  }
  function applyBlockTemplate(id) {
    const t = state.blockTemplates.find(x => x.id === id); if (!t) return;
    // v2.6.0: 일반 타임블록 모달과 할 일 ⏱️ 실행 기록 모달 모두에서 템플릿 칩을 쓸 수 있다.
    const form = $('#modal-root form[data-form="block"], #modal-root form[data-form="todo-record"]'); if (!form) return;
    const ti = form.querySelector('[name="title"]'); if (ti) ti.value = t.title;
    const radio = form.querySelector(`input[name="kind"][value="${t.kind === 'plan' ? 'plan' : 'actual'}"]`); if (radio) radio.checked = true;
    setSelectValue(form.querySelector('[name="start"]'), t.start);
    setSelectValue(form.querySelector('[name="end"]'), t.end);
    setSelectValue(form.querySelector('[name="categoryId"]'), t.categoryId);
    $$('.tpl-chip', form).forEach(ch => ch.classList.toggle('active', ch.dataset.id === id));
    showToast('템플릿을 불러왔어요 · 내용을 확인하고 저장해 주세요', { duration: 2600 });
  }
  function saveBlockTemplateFromModal() {
    const form = $('#modal-root form[data-form="block"]'); if (!form) return;
    const titleEl = form.querySelector('[name="title"]');
    const title = String((titleEl && titleEl.value) || '').trim();
    const kindEl = form.querySelector('input[name="kind"]:checked');
    const kind = kindEl && kindEl.value === 'plan' ? 'plan' : 'actual';
    const start = String((form.querySelector('[name="start"]') || {}).value || '09:00');
    const end = String((form.querySelector('[name="end"]') || {}).value || '10:00');
    const categoryId = String((form.querySelector('[name="categoryId"]') || {}).value || '');
    if (!title) { showToast('블록 제목을 입력한 뒤 저장해 주세요'); if (titleEl) titleEl.focus(); return; }
    if (toMin(end) <= toMin(start)) { showToast('종료 시간은 시작 시간보다 뒤여야 해요'); return; }
    const dupe = state.blockTemplates.find(t => t.title === title && t.kind === kind && t.start === start && t.end === end && t.categoryId === categoryId);
    if (dupe) { showToast('이미 같은 템플릿이 저장되어 있어요'); return; }
    const ts = nowTs();
    state.blockTemplates.push({ id: uid('tpl'), title, kind, start, end, categoryId, createdAt: ts, updatedAt: ts });
    mutate();
    const wrap = $('#modal-root [data-block-tpl-chips]'); if (wrap) wrap.innerHTML = blockTplChipsHtml();
    showToast('★ 자주 쓰는 블록으로 저장했어요');
  }
  function deleteBlockTemplate(id) {
    const idx = state.blockTemplates.findIndex(t => t.id === id); if (idx < 0) return;
    const item = state.blockTemplates.splice(idx, 1)[0];
    const prevTomb = state.tombstones.blockTemplates[id] || 0;
    state.tombstones.blockTemplates[id] = nowTs();
    tplSelected.delete(id);
    mutate();
    refreshTemplatePicker();
    showToast('템플릿을 삭제했어요', { actionLabel: '실행취소', onAction: () => {
      if (prevTomb) state.tombstones.blockTemplates[id] = prevTomb; else delete state.tombstones.blockTemplates[id];
      item.updatedAt = nowTs(); state.blockTemplates.push(item); mutate(); refreshTemplatePicker(); showToast('되돌렸어요');
    } });
  }
  function refreshTemplatePicker() {
    const root = $('#modal-root .tpl-picker'); if (!root) return;
    const list = $('#modal-root [data-tpl-list]'); if (list) list.innerHTML = templatePickerRowsHtml();
    updateTemplatePickerCount();
  }
  function updateTemplatePickerCount() {
    const el = $('#modal-root [data-tpl-count]');
    if (el) el.textContent = tplSelected.size ? `${tplSelected.size}개 선택됨` : '템플릿을 선택해 주세요';
    const btn = $('#modal-root [data-action="add-selected-templates"]');
    if (btn) btn.disabled = tplSelected.size === 0;
  }
  function templatePickerRowsHtml() {
    const list = sortedBlockTemplates();
    if (!list.length) return `<div class="tpl-empty"><span class="hand">저장된 템플릿이 없어요</span><span>타임블록 추가·수정 모달에서 <b>★ 자주 쓰는 블록으로 저장</b>을 누르면 여기에 모여요.</span></div>`;
    return list.map(t => {
      const on = tplSelected.has(t.id);
      return `<div class="tpl-row ${on ? 'on' : ''}" data-tpl-id="${t.id}">
        <label class="tpl-check"><input type="checkbox" data-change="tpl-pick" data-id="${t.id}" ${on ? 'checked' : ''} aria-label="${esc(t.title)} 선택"><span class="tpl-box" aria-hidden="true"></span></label>
        <div class="tpl-info"><span class="tpl-title">${esc(t.title)}</span>${blockTemplateMetaHtml(t)}</div>
        <button type="button" class="icon-btn sm" data-action="delete-block-template" data-id="${t.id}" aria-label="${esc(t.title)} 템플릿 삭제">${I.trash}</button>
      </div>`;
    }).join('');
  }
  function templateManageRowsHtml() {
    const list = sortedBlockTemplates();
    if (!list.length) return '<p class="tpl-manage-empty">아직 저장된 템플릿이 없어요. 타임블록 추가·수정 모달에서 <b>★ 자주 쓰는 블록으로 저장</b>을 눌러 보세요.</p>';
    return `<div class="tpl-manage-list">${list.map(t => `<div class="tpl-row" data-tpl-id="${t.id}">
      <div class="tpl-info"><span class="tpl-title">${esc(t.title)}</span>${blockTemplateMetaHtml(t)}</div>
      <button type="button" class="icon-btn sm" data-action="delete-block-template" data-id="${t.id}" aria-label="${esc(t.title)} 템플릿 삭제">${I.trash}</button>
    </div>`).join('')}</div>`;
  }
  function openTemplatePicker(date) {
    pickerDate = date || ui.date || todayStr();
    tplSelected = new Set();
    openModal(`<div class="tpl-picker">
      <div class="modal-head"><h3>템플릿 불러오기</h3><button type="button" class="icon-btn sm" data-action="modal-close" aria-label="닫기">${I.x}</button></div>
      <p class="page-sub" style="margin-top:-8px">${fmtKoLong(pickerDate)} · 저장된 타임블록을 골라 이 날짜에 한 번에 추가해요.</p>
      <div class="tpl-pick-list" data-tpl-list>${templatePickerRowsHtml()}</div>
      <div class="modal-actions">
        <span class="tpl-pick-count" data-tpl-count>템플릿을 선택해 주세요</span>
        <button type="button" class="btn ghost" data-action="modal-close">취소</button>
        <button type="button" class="btn primary" data-action="add-selected-templates" disabled>선택한 블록 추가</button>
      </div></div>`, { wide: true });
  }
  function addSelectedTemplates() {
    if (!tplSelected.size) { showToast('추가할 템플릿을 선택해 주세요'); return; }
    const date = pickerDate || ui.date || todayStr();
    const picks = sortedBlockTemplates().filter(t => tplSelected.has(t.id));
    if (!picks.length) { showToast('추가할 템플릿을 선택해 주세요'); return; }
    const catIds = new Set(state.categories.map(c => c.id));
    picks.forEach(t => {
      const ts = nowTs();
      state.blocks.push({ id: uid('blk'), date, kind: t.kind === 'plan' ? 'plan' : 'actual', title: t.title, start: t.start, end: t.end, categoryId: catIds.has(t.categoryId) ? t.categoryId : (state.categories[0] ? state.categories[0].id : ''), memo: '', photoId: null, createdAt: ts, updatedAt: ts });
    });
    const n = picks.length;
    tplSelected = new Set();
    closeModal();
    mutate();
    showToast(`템플릿 ${n}개를 ${fmtMD(date)}에 추가했어요`);
  }

  // v2.6.0 — 타임블록 모달 공용 사진 첨부 칸 (기록 모달과 같은 state.photos · 라이트박스 연동)
  function blockPhotoFieldHtml(photoId, date) {
    const ok = photoId && state.photos[photoId];
    return `<div class="field"><span>사진 (로컬 이미지 · 썸네일)</span>
          <div class="photo-box">
            <img class="photo-preview${ok ? ' photo-thumb' : ''}" data-photo-preview src="${ok ? state.photos[photoId].dataUrl : ''}" ${ok ? '' : 'hidden'} alt="첨부 사진 미리보기" ${ok ? `data-photo-open="${photoId}" data-photo-date="${esc(date)}" title="사진 크게 보기"` : ''}>
            <div class="photo-actions">
              <input type="file" accept="image/*" data-change="block-photo" hidden>
              <input type="hidden" name="photoId" value="${ok ? photoId : ''}">
              <button type="button" class="btn sm" data-action="pick-photo">${I.photo} 사진 선택</button>
              <button type="button" class="btn sm ghost" data-action="remove-photo" ${ok ? '' : 'hidden'}>빠기</button>
            </div>
          </div>
        </div>`;
  }

  function openBlockModal(opts) {
    opts = opts || {};
    const b = opts.id ? state.blocks.find(x => x.id === opts.id) : null;
    const date = b ? b.date : (opts.date || todayStr());
    const kind = b ? b.kind : (opts.kind || 'actual');
    const start = b ? b.start : (opts.start || '09:00');
    let end = b ? b.end : (opts.end || minToHHMM(Math.min(1440, toMin(start) + 60)));
    if (toMin(end) <= toMin(start)) end = minToHHMM(Math.min(1440, toMin(start) + 15));
    const catId = b ? b.categoryId : (state.categories[0] && state.categories[0].id) || '';
    openModal(`<div class="modal-head"><h3>${b ? '타임블록 수정' : '타임블록 추가'}</h3><button type="button" class="icon-btn sm" data-action="modal-close" aria-label="닫기">${I.x}</button></div>
      <form class="modal-form" data-form="block" data-id="${b ? b.id : ''}" data-date="${date}" autocomplete="off">
        <p class="page-sub" style="margin-top:-8px">${fmtKoLong(date)}</p>
        <div class="field tpl-field"><span>자주 쓰는 블록 (누르면 채워져요)</span>
          <div class="tpl-chips" data-block-tpl-chips>${blockTplChipsHtml()}</div>
        </div>
        <label class="field"><span>제목</span><input type="text" name="title" value="${esc(b ? b.title : '')}" placeholder="예: 로고 시안 작업" maxlength="60" required></label>
        <label class="field"><span>메모 (감상 · 한 줄 기록)</span><textarea name="memo" rows="2" maxlength="300" placeholder="이 시간에 한 일이나 느낀 점">${esc(b ? (b.memo || '') : '')}</textarea></label>
        <div class="field"><span>구분 (계획 vs 실행)</span>
          <div class="kind-seg">
            <label><input type="radio" name="kind" value="plan" ${kind === 'plan' ? 'checked' : ''}><span>계획 (Plan)</span></label>
            <label><input type="radio" name="kind" value="actual" ${kind === 'actual' ? 'checked' : ''}><span>실행 (Actual)</span></label>
          </div>
        </div>
        <div class="field-row three">
          <label class="field"><span>시작</span><select name="start">${timeOptions('start', start)}</select></label>
          <label class="field"><span>종료</span><select name="end">${timeOptions('end', end)}</select></label>
          <label class="field"><span>카테고리</span><select name="categoryId">${state.categories.map(c => `<option value="${c.id}" ${c.id === catId ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select></label>
        </div>
        ${blockPhotoFieldHtml(b ? b.photoId : null, date)}
        <div class="tpl-save-row"><button type="button" class="btn ghost sm" data-action="save-block-template">★ 자주 쓰는 블록으로 저장</button></div>
        <div class="modal-actions">
          ${b ? `<button type="button" class="btn danger sm spacer" data-action="delete-block" data-id="${b.id}">${I.trash} 삭제</button>` : ''}
          ${b && b.kind === 'plan' ? `<button type="button" class="btn ghost sm" data-action="copy-block-to-actual" data-id="${b.id}">${I.refresh} 실행으로 복사</button>` : ''}
          <button type="button" class="btn ghost" data-action="modal-close">취소</button>
          <button type="submit" class="btn primary">${b ? '저장' : '블록 추가'}</button>
        </div>
      </form>`);
  }

  // ───────────────────────── 계획(Plan) → 실행(Actual) 복사 (v2.4.1) ─────────────────────────
  // v2.6.0: 일간 탭의 계획(Plan) 컬럼·'계획 → 실행 가져오기' 버튼은 제거했지만,
  //          주간 캘린더·검색에서 연 plan 블록 모달의 '실행으로 복사'와 plan 데이터 호환은 유지한다.
  function samePlanActual(a, date, title, start, end) {
    return a.kind === 'actual' && a.date === date && String(a.title || '') === String(title || '') && a.start === start && a.end === end;
  }
  function actualBlockFromPlan(p, ts, catIds) {
    return { id: uid('blk'), date: p.date, kind: 'actual', title: p.title, start: p.start, end: p.end,
      categoryId: catIds.has(p.categoryId) ? p.categoryId : ((state.categories[0] && state.categories[0].id) || ''),
      memo: String(p.memo || ''), photoId: p.photoId || null, createdAt: ts, updatedAt: ts };
  }
  function undoCreatedActualBlocks(created, msg) {
    const ids = new Set(created.map(b => b.id));
    const ts = nowTs();
    state.blocks = state.blocks.filter(b => !ids.has(b.id));
    created.forEach(b => { state.tombstones.blocks[b.id] = ts; });
    // v2.5.0: 할 일(To-Do)에 연결된 실행 블록을 되돌렸다면 연결도 함께 해제한다.
    state.dayTodos.forEach(t => { if (t.linkedBlockId && ids.has(t.linkedBlockId)) { t.linkedBlockId = null; t.updatedAt = ts; } });
    mutate();
    showToast(msg || '가져온 실행 블록을 되돌렸어요');
  }
  function copyBlockToActual(id) {
    const b = state.blocks.find(x => x.id === id); if (!b) return;
    if (b.kind !== 'plan') { showToast('계획(Plan) 블록만 실행으로 복사할 수 있어요'); return; }
    if (state.blocks.some(x => samePlanActual(x, b.date, b.title, b.start, b.end))) { showToast('이미 같은 실행 블록이 있어요'); return; }
    const catIds = new Set(state.categories.map(c => c.id));
    const nb = actualBlockFromPlan(b, nowTs(), catIds);
    state.blocks.push(nb);
    closeModal(); mutate();
    showToast('실행 블록으로 복사했어요 — 실행 블록을 눌러 수정할 수 있어요', { actionLabel: '실행취소', onAction: () => undoCreatedActualBlocks([nb]) });
  }

  function openActionModal(id) {
    const a = id ? state.actions.find(x => x.id === id) : null;
    openModal(`<div class="modal-head"><h3>${a ? '행동 수정' : '행동 추가'}</h3><button type="button" class="icon-btn sm" data-action="modal-close" aria-label="닫기">${I.x}</button></div>
      <form class="modal-form" data-form="action" data-id="${a ? a.id : ''}" autocomplete="off">
        <label class="field"><span>행동 이름</span><input type="text" name="name" value="${esc(a ? a.name : '')}" placeholder="예: 영어 공부 15분" maxlength="50" required></label>
        <label class="field"><span>하위 항목 (한 줄에 하나씩 · 비워 두어도 돼요)</span><textarea name="subitems" rows="4" placeholder="단어 10개 복습&#10;표현 3개 정리">${esc(a ? (a.subitems || []).map(s => s.text).join('\n') : '')}</textarea></label>
        <div class="modal-actions">
          ${a ? `<button type="button" class="btn danger sm spacer" data-action="delete-action" data-id="${a.id}">${I.trash} 삭제</button>` : ''}
          <button type="button" class="btn ghost" data-action="modal-close">취소</button>
          <button type="submit" class="btn primary">${a ? '저장' : '행동 추가'}</button>
        </div>
      </form>`);
  }

  function openGoalModal(id) {
    const g = id ? state.goals.find(x => x.id === id) : null;
    const today = todayStr();
    const start = g ? g.startDate : today;
    const end = g ? g.endDate : addDaysStr(today, 30);
    const prog = g ? g.progress : 0;
    openModal(`<div class="modal-head"><h3>${g ? '목표 수정' : '새 목표'}</h3><button type="button" class="icon-btn sm" data-action="modal-close" aria-label="닫기">${I.x}</button></div>
      <form class="modal-form" data-form="goal" data-id="${g ? g.id : ''}" autocomplete="off">
        <label class="field"><span>목표</span><input type="text" name="title" value="${esc(g ? g.title : '')}" placeholder="예: 포트폴리오 리뉴얼 완성" maxlength="70" required></label>
        <div class="field-row">
          <label class="field"><span>시작일</span><input type="date" name="startDate" value="${start}" required></label>
          <label class="field"><span>종료일</span><input type="date" name="endDate" value="${end}" required></label>
        </div>
        <label class="field"><span>진행률 <b data-goal-modal-val>${prog}%</b></span><input type="range" name="progress" min="0" max="100" step="1" value="${prog}" data-input="goal-modal-slider"></label>
        <div class="modal-actions">
          ${g ? `<button type="button" class="btn danger sm spacer" data-action="delete-goal" data-id="${g.id}">${I.trash} 삭제</button>` : ''}
          <button type="button" class="btn ghost" data-action="modal-close">취소</button>
          <button type="submit" class="btn primary">${g ? '저장' : '목표 추가'}</button>
        </div>
      </form>`);
  }

  // ───────────────────────── mutations ─────────────────────────
  // 기록에 연결된 실행(Actual) 타임블록을 함께 만들거나 수정하고, 연동 해제 시 정리한다.
  function syncEntryBlockLink(item, wantLink, categoryId, ts) {
    const existingIdx = item.linkedBlockId ? state.blocks.findIndex(b => b.id === item.linkedBlockId) : -1;
    if (!wantLink) {
      if (existingIdx >= 0) {
        state.blocks.splice(existingIdx, 1);
        state.tombstones.blocks[item.linkedBlockId] = ts;
      }
      item.linkedBlockId = null;
      return;
    }
    const sm = entryStartMin(item), em = entryEndMin(item);
    if (sm == null || em == null || em <= sm) { item.linkedBlockId = null; return; }
    const catIds = new Set(state.categories.map(c => c.id));
    const cat = catIds.has(categoryId) ? categoryId : ((state.categories[0] && state.categories[0].id) || '');
    const start = minToHHMM(sm), end = minToHHMM(em);
    if (existingIdx >= 0) {
      const b = state.blocks[existingIdx];
      Object.assign(b, { date: item.date, kind: 'actual', title: item.title, start, end, categoryId: cat, updatedAt: ts });
    } else {
      const bid = uid('blk');
      state.blocks.push({ id: bid, date: item.date, kind: 'actual', title: item.title, start, end, categoryId: cat, memo: '', photoId: null, createdAt: ts, updatedAt: ts });
      item.linkedBlockId = bid;
    }
  }
  function toggleEntry(id) {
    const e = state.entries.find(x => x.id === id); if (!e) return;
    e.done = !e.done; e.updatedAt = nowTs(); mutate();
  }

  // ───────────────────────── day To-Do mutations (v2.5.0) ─────────────────────────
  function addTodoFromForm(form) {
    const fd = new FormData(form);
    const title = String(fd.get('title') || '').trim();
    if (!title) { showToast('할 일 제목을 입력해 주세요'); const bad = form.querySelector('input[name="title"]'); if (bad) bad.focus(); return; }
    const date = form.dataset.date || ui.date || todayStr();
    const categoryId = String(fd.get('categoryId') || '');
    const estStart = /^\d{1,2}:\d{2}$/.test(String(fd.get('estStart') || '')) ? String(fd.get('estStart')) : '';
    const estMin = clamp(Math.round(Number(fd.get('estMin')) || 30), 5, 1440);
    const ts = nowTs();
    state.dayTodos.push({ id: uid('todo'), date, title, done: false, categoryId, estStart, estMin, linkedBlockId: null, createdAt: ts, updatedAt: ts });
    // 연속 입력을 위해 빠른 추가 바의 선택값(카테고리·예정 시간)을 다음 입력에도 유지한다.
    ui.todoDraft = { categoryId, estStart, estMin };
    mutate();
    showToast(estStart ? `할 일을 추가했어요 (${estStart} · ${estMin}분 예정)` : '할 일을 추가했어요');
    const inp = $('#view-calendar .day-todo input[name="title"]');
    if (inp) { try { inp.focus(); } catch (e) { /* noop */ } }
  }
  function toggleTodo(id) {
    const t = state.dayTodos.find(x => x.id === id); if (!t) return;
    t.done = !t.done; t.updatedAt = nowTs();
    mutate();
    if (!t.done) return;
    const blk = todoBlockOf(t);
    if (blk) { showToast(`완료! 실행 타임블록에 이미 기록되어 있어요 (${blk.start}–${blk.end})`); return; }
    const dur = clamp(Number(t.estMin) || 30, 5, 1440);
    const when = t.estStart ? `${t.estStart}부터 ${dur}분` : `지금부터 ${dur}분`;
    showToast(`완료! ${when} 실행 타임블록으로 기록할까요?`, { actionLabel: '⏱️ 타임블록에 기록', duration: 6500, onAction: () => recordTodoBlockOneClick(id) });
  }
  function recordTodoBlockOneClick(id) {
    const t = state.dayTodos.find(x => x.id === id); if (!t) return;
    const existing = todoBlockOf(t);
    if (existing) { showToast(`이미 실행 타임블록에 기록되어 있어요 (${existing.start}–${existing.end})`); return; }
    const r = todoBlockRange(t);
    const ts = nowTs();
    const catIds = new Set(state.categories.map(c => c.id));
    const categoryId = catIds.has(t.categoryId) ? t.categoryId : ((state.categories[0] && state.categories[0].id) || '');
    const blk = { id: uid('blk'), date: t.date, kind: 'actual', title: t.title, start: r.start, end: r.end, categoryId, memo: '', photoId: null, createdAt: ts, updatedAt: ts };
    state.blocks.push(blk);
    t.linkedBlockId = blk.id;
    if (!t.done) t.done = true;
    t.updatedAt = ts;
    mutate();
    closeModal();
    showToast(`⏱️ 실행 타임블록에 기록했어요 (${r.start}–${r.end})`, { actionLabel: '실행취소', onAction: () => undoCreatedActualBlocks([blk], '실행 타임블록 기록을 되돌렸어요') });
  }
  function openTodoModal(id) {
    const t = id ? state.dayTodos.find(x => x.id === id) : null;
    const date = t ? t.date : (ui.date || todayStr());
    const draft = ui.todoDraft || { categoryId: '', estStart: '', estMin: 30 };
    const catId = t ? (t.categoryId || '') : draft.categoryId;
    const estStart = t ? (t.estStart || '') : draft.estStart;
    const estMin = t ? (t.estMin || 30) : draft.estMin;
    openModal(`<div class="modal-head"><h3>${t ? '할 일 수정' : '할 일 추가'}</h3><button type="button" class="icon-btn sm" data-action="modal-close" aria-label="닫기">${I.x}</button></div>
      <form class="modal-form" data-form="todo" data-id="${t ? t.id : ''}" data-date="${date}" autocomplete="off">
        <p class="page-sub" style="margin-top:-8px">${fmtKoLong(date)}</p>
        <label class="field"><span>할 일</span><input type="text" name="title" value="${esc(t ? t.title : '')}" placeholder="예: 로고 시안 2차 정리" maxlength="80" required></label>
        <div class="field-row three">
          <label class="field"><span>카테고리</span><select name="categoryId">${todoCatOptions(catId)}</select></label>
          <label class="field"><span>예정 시작</span><select name="estStart">${todoEstStartOptions(estStart)}</select></label>
          <label class="field"><span>예정 시간</span><select name="estMin">${todoEstMinOptions(estMin)}</select></label>
        </div>
        ${t ? `<label class="todo-done-toggle"><input type="checkbox" name="done" ${t.done ? 'checked' : ''}><span>완료한 일로 표시</span></label>` : ''}
        <div class="modal-actions">
          ${t ? `<button type="button" class="btn danger sm spacer" data-action="delete-todo" data-id="${t.id}">${I.trash} 삭제</button>` : ''}
          <button type="button" class="btn ghost" data-action="modal-close">취소</button>
          <button type="submit" class="btn primary">${t ? '저장' : '할 일 추가'}</button>
        </div>
      </form>`);
  }
  function openTodoRecordModal(id) {
    const t = state.dayTodos.find(x => x.id === id); if (!t) return;
    const blk = todoBlockOf(t);
    const r = blk ? { start: blk.start, end: blk.end } : todoBlockRange(t);
    const catId = blk ? blk.categoryId : (t.categoryId || (state.categories[0] && state.categories[0].id) || '');
    const tplChips = blockTplChipsHtml();
    openModal(`<div class="modal-head"><h3>실행 타임블록 기록</h3><button type="button" class="icon-btn sm" data-action="modal-close" aria-label="닫기">${I.x}</button></div>
      <form class="modal-form" data-form="todo-record" data-id="${t.id}" data-date="${t.date}" autocomplete="off">
        <p class="page-sub" style="margin-top:-8px">${fmtKoLong(t.date)} · 완료 체크와 함께 실행(Actual) 타임블록을 남겨요.</p>
        <div class="field tpl-field"><span>자주 쓰는 블록 (누르면 채워져요)</span>
          <div class="tpl-chips" data-block-tpl-chips>${tplChips}</div>
        </div>
        <label class="field"><span>할 일 (블록 제목)</span><input type="text" name="title" value="${esc(t.title)}" maxlength="60" required></label>
        <label class="field"><span>메모 (감상 · 한 줄 기록)</span><textarea name="memo" rows="2" maxlength="300" placeholder="이 시간에 한 일이나 느낀 점">${esc(blk ? (blk.memo || '') : '')}</textarea></label>
        <div class="field-row three">
          <label class="field"><span>시작</span><select name="start">${timeOptions('start', r.start)}</select></label>
          <label class="field"><span>종료</span><select name="end">${timeOptions('end', r.end)}</select></label>
          <label class="field"><span>카테고리</span><select name="categoryId">${state.categories.map(c => `<option value="${c.id}" ${c.id === catId ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select></label>
        </div>
        ${blockPhotoFieldHtml(blk ? blk.photoId : null, t.date)}
        <div class="modal-actions">
          <button type="button" class="btn ghost" data-action="modal-close">취소</button>
          <button type="submit" class="btn primary">${blk ? '실행 블록 수정' : '실행 블록 기록'}</button>
        </div>
      </form>`);
  }
  function deleteTodoWithUndo(id) {
    const idx = state.dayTodos.findIndex(x => x.id === id); if (idx < 0) return;
    const ts = nowTs();
    const item = state.dayTodos.splice(idx, 1)[0];
    const prevTomb = state.tombstones.dayTodos[id] || 0;
    state.tombstones.dayTodos[id] = ts;
    closeModal(); mutate();
    showToast('할 일을 삭제했어요', { actionLabel: '실행취소', onAction: () => {
      if (prevTomb) state.tombstones.dayTodos[id] = prevTomb; else delete state.tombstones.dayTodos[id];
      item.updatedAt = nowTs(); state.dayTodos.push(item); mutate(); showToast('되돌렸어요');
    } });
  }
  function deleteEntryWithUndo(id) {
    const idx = state.entries.findIndex(x => x.id === id); if (idx < 0) return;
    const item = state.entries.splice(idx, 1)[0];
    const ts = nowTs();
    const prevTomb = state.tombstones.entries[id] || 0;
    state.tombstones.entries[id] = ts;
    let linkedBlock = null, prevBlockTomb = 0;
    if (item.linkedBlockId) {
      const bi = state.blocks.findIndex(b => b.id === item.linkedBlockId);
      if (bi >= 0) {
        linkedBlock = state.blocks.splice(bi, 1)[0];
        prevBlockTomb = state.tombstones.blocks[linkedBlock.id] || 0;
        state.tombstones.blocks[linkedBlock.id] = ts;
      }
    }
    closeModal(); mutate();
    showToast('기록을 삭제했어요', { actionLabel: '실행취소', onAction: () => {
      if (prevTomb) state.tombstones.entries[id] = prevTomb; else delete state.tombstones.entries[id];
      item.updatedAt = nowTs(); state.entries.push(item);
      if (linkedBlock) {
        if (prevBlockTomb) state.tombstones.blocks[linkedBlock.id] = prevBlockTomb; else delete state.tombstones.blocks[linkedBlock.id];
        linkedBlock.updatedAt = nowTs(); state.blocks.push(linkedBlock);
      }
      mutate(); showToast('되돌렸어요');
    } });
  }
  function deleteBlockWithUndo(id) {
    const idx = state.blocks.findIndex(x => x.id === id); if (idx < 0) return;
    const ts = nowTs();
    const item = state.blocks.splice(idx, 1)[0];
    const prevTomb = state.tombstones.blocks[id] || 0;
    state.tombstones.blocks[id] = ts;
    const linkedEntries = state.entries.filter(e => e.linkedBlockId === id);
    linkedEntries.forEach(e => { e.linkedBlockId = null; e.updatedAt = ts; });
    // v2.6.0: 이 실행 블록에 연결된 할 일(To-Do)의 연결도 함께 해제한다.
    const linkedTodos = state.dayTodos.filter(t => t.linkedBlockId === id);
    linkedTodos.forEach(t => { t.linkedBlockId = null; t.updatedAt = ts; });
    closeModal(); mutate();
    showToast('타임블록을 삭제했어요', { actionLabel: '실행취소', onAction: () => {
      if (prevTomb) state.tombstones.blocks[id] = prevTomb; else delete state.tombstones.blocks[id];
      item.updatedAt = nowTs(); state.blocks.push(item);
      linkedEntries.forEach(e => { e.linkedBlockId = id; e.updatedAt = nowTs(); });
      linkedTodos.forEach(t => { t.linkedBlockId = id; t.updatedAt = nowTs(); });
      mutate(); showToast('되돌렸어요');
    } });
  }
  function updateBlockTimes(id, start, end) {
    const b = state.blocks.find(x => x.id === id); if (!b) return;
    if (b.start === start && b.end === end) return;
    if (toMin(end) <= toMin(start)) return;
    b.start = start; b.end = end; b.updatedAt = nowTs(); mutate();
  }
  function toggleAction(date, actionId) {
    const a = state.actions.find(x => x.id === actionId); if (!a) return;
    const log = getLog(date, actionId);
    if (log && log.status === 'done') setLogEntry(date, actionId, { status: '', subs: {} });
    else { const subs = {}; (a.subitems || []).forEach(s => { subs[s.id] = true; }); setLogEntry(date, actionId, { status: 'done', subs }); }
    mutate();
  }
  function toggleSub(date, actionId, subId) {
    const a = state.actions.find(x => x.id === actionId); if (!a) return;
    const log = getLog(date, actionId) || { status: '', subs: {} };
    const subs = Object.assign({}, log.subs || {});
    if (subs[subId]) delete subs[subId]; else subs[subId] = true;
    const list = a.subitems || [];
    const doneN = list.filter(s => subs[s.id]).length;
    const status = doneN === 0 ? '' : (doneN === list.length ? 'done' : 'partial');
    setLogEntry(date, actionId, { status, subs });
    mutate();
  }
  function cycleMark(date, actionId) {
    const cur = statusOf(date, actionId);
    const order = ['', 'done', 'partial', 'miss'];
    const idx = Math.max(0, order.indexOf(cur));
    const next = order[(idx + 1) % order.length];
    if (next === '') setLogEntry(date, actionId, { status: '', subs: {} });
    else if (next === 'done') { const a = state.actions.find(x => x.id === actionId); const subs = {}; if (a) (a.subitems || []).forEach(s => { subs[s.id] = true; }); setLogEntry(date, actionId, { status: 'done', subs }); }
    else setLogEntry(date, actionId, { status: next });
    mutate();
  }
  function toggleTrack(date, actionId) {
    if (statusOf(date, actionId) === 'done') setLogEntry(date, actionId, { status: '', subs: {} });
    else { const a = state.actions.find(x => x.id === actionId); const subs = {}; if (a) (a.subitems || []).forEach(s => { subs[s.id] = true; }); setLogEntry(date, actionId, { status: 'done', subs }); }
    mutate();
  }
  function askDeleteAction(id) {
    const a = state.actions.find(x => x.id === id); if (!a) return;
    confirmModal({
      title: '행동을 삭제할까요?',
      body: `‘<b>${esc(a.name)}</b>’과 이 행동의 체크 기록(성공·실패 표 · 트래커)이 함께 사라져요. 되돌릴 수 없어요.`,
      confirmLabel: '삭제', danger: true,
      onConfirm: () => {
        const ts = nowTs();
        state.actions = state.actions.filter(x => x.id !== id);
        state.tombstones.actions[id] = ts;
        Object.keys(state.actionLogs).forEach(k => { if (k.split('|')[1] === id) { delete state.actionLogs[k]; state.tombstones.actionLogs[k] = ts; } });
        closeModal(); mutate(); showToast('행동을 삭제했어요');
      }
    });
  }
  function recomputeGoalProgress(g) {
    const ms = g.milestones || [];
    if (!ms.length) return;
    g.progress = Math.round(ms.filter(m => m.done).length / ms.length * 100);
  }
  function toggleMs(goalId, msId) {
    const g = state.goals.find(x => x.id === goalId); if (!g) return;
    const m = g.milestones.find(x => x.id === msId); if (!m) return;
    const ts = nowTs();
    m.done = !m.done; m.updatedAt = ts; recomputeGoalProgress(g); g.updatedAt = ts; mutate();
  }
  function deleteMs(goalId, msId) {
    const g = state.goals.find(x => x.id === goalId); if (!g) return;
    g.milestones = g.milestones.filter(x => x.id !== msId); recomputeGoalProgress(g); g.updatedAt = nowTs(); mutate();
  }
  function askDeleteGoal(id) {
    const g = state.goals.find(x => x.id === id); if (!g) return;
    confirmModal({
      title: '목표를 삭제할까요?',
      body: `‘<b>${esc(g.title)}</b>’ 목표와 마일스톤이 사라져요. 되돌릴 수 없어요.`,
      confirmLabel: '삭제', danger: true,
      onConfirm: () => { const ts = nowTs(); state.goals = state.goals.filter(x => x.id !== id); state.tombstones.goals[id] = ts; closeModal(); mutate(); showToast('목표를 삭제했어요'); }
    });
  }
  function cycleShade(catId) {
    const c = state.categories.find(x => x.id === catId); if (!c) return;
    c.shade = (clampShade(c.shade) + 1) % 8; c.updatedAt = nowTs(); mutate();
  }
  function askDeleteCategory(id) {
    const c = state.categories.find(x => x.id === id); if (!c) return;
    if (state.categories.length <= 1) { showToast('카테고리는 최소 1개가 필요해요'); return; }
    const repl = state.categories.find(x => x.id !== id);
    confirmModal({
      title: '카테고리를 삭제할까요?',
      body: `‘<b>${esc(c.name)}</b>’에 속한 타임블록은 ‘${esc(repl.name)}’으로 옮겨져요.`,
      confirmLabel: '삭제', danger: true,
      onConfirm: () => {
        const ts = nowTs();
        state.blocks.forEach(b => { if (b.categoryId === id) { b.categoryId = repl.id; b.updatedAt = ts; } });
        state.categories = state.categories.filter(x => x.id !== id);
        state.tombstones.categories[id] = ts;
        closeModal(); mutate(); showToast('카테고리를 삭제했어요');
      }
    });
  }

  // photos
  function compressImageFile(file) {
    return new Promise((resolve, reject) => {
      if (!file || !/^image\//.test(file.type || '')) { reject(new Error('이미지 파일만 첨부할 수 있어요')); return; }
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('사진을 읽지 못했어요'));
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => reject(new Error('이미지를 열지 못했어요'));
        img.onload = () => {
          try {
            const maxDim = 560;
            const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
            const w = Math.max(1, Math.round((img.width || 1) * scale)), h = Math.max(1, Math.round((img.height || 1) * scale));
            const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
            const ctx = cv.getContext('2d');
            ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, w, h);
            ctx.drawImage(img, 0, 0, w, h);
            resolve(cv.toDataURL('image/jpeg', 0.72));
          } catch (err) { reject(err); }
        };
        img.src = String(reader.result);
      };
      reader.readAsDataURL(file);
    });
  }
  // v2.6.0: 기록 모달과 타임블록(할 일 실행 기록 포함) 모달이 같은 사진 첨부 로직을 쓴다 — 첨부한 폼 안에서만 갱신한다.
  async function handleFormPhoto(file, inputEl) {
    if (!file) return;
    const form = (inputEl && inputEl.closest && inputEl.closest('form')) || $('#modal-root form[data-form="entry"], #modal-root form[data-form="block"], #modal-root form[data-form="todo-record"]');
    try {
      const dataUrl = await compressImageFile(file);
      const ts = nowTs(); const id = uid('ph');
      state.photos[id] = { id, dataUrl, createdAt: ts, updatedAt: ts };
      const pid = form && form.querySelector('input[name="photoId"]'); if (pid) pid.value = id;
      const prev = form && form.querySelector('[data-photo-preview]'); if (prev) {
        prev.src = dataUrl; prev.hidden = false; prev.classList.add('photo-thumb');
        prev.dataset.photoOpen = id;
        prev.dataset.photoDate = (form && form.dataset.date) || '';
        prev.title = '사진 크게 보기';
      }
      const rm = form && form.querySelector('[data-action="remove-photo"]'); if (rm) rm.hidden = false;
      mutate();
      showToast('사진을 첨부했어요 — 저장을 누르면 기록에 붙어요');
    } catch (err) { showToast(String((err && err.message) || err)); }
  }

  // settings / data actions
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
    confirmModal({
      title: '동기화 연결을 해제할까요?',
      body: '이 기기의 데이터는 그대로 남고, 클라우드와 자동으로 주고받지 않게 돼요. 다시 연결하면 같은 동기화 코드로 이어서 쓸 수 있어요.',
      confirmLabel: '연결 해제', danger: true,
      onConfirm: () => { window.TimePlannerSync.disconnect(); closeModal(); render(); showToast('동기화 연결을 해제했어요'); }
    });
  }
  function toggleKeyVisibility(btn) {
    const wrap = btn.closest('.key-wrap'); const input = wrap && wrap.querySelector('input'); if (!input) return;
    const show = input.type === 'password'; input.type = show ? 'text' : 'password';
    btn.setAttribute('aria-label', show ? '키 숨기기' : '키 보기');
  }
  async function copySql() {
    try { await navigator.clipboard.writeText(SQL_SNIPPET); showToast('SQL을 복사했어요'); }
    catch (e) {
      const ta = document.createElement('textarea'); ta.value = SQL_SNIPPET; ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      let ok = false; try { ok = document.execCommand('copy'); } catch (_) { ok = false; }
      ta.remove(); showToast(ok ? 'SQL을 복사했어요' : '복사가 어려워요. 코드를 직접 선택해 주세요');
    }
  }
  function exportJson() {
    const payload = { app: 'doodle-planner', version: 2, exportedAt: new Date().toISOString(), state };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = `doodle-planner-backup-${todayStr()}.json`;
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
        let raw = data && data.state ? data.state : data;
        if (raw && Array.isArray(raw.records) && !Array.isArray(raw.entries) && Array.isArray(raw.categories)) raw = migrateLegacyV1(raw);
        if (!raw || typeof raw !== 'object' || !Array.isArray(raw.entries) || !Array.isArray(raw.categories)) throw new Error('yesno planner 백업 파일 형식이 아니에요');
        const check = normalizeState(raw);
        confirmModal({
          title: '가져온 데이터로 덮어쓸까요?',
          body: `기록 <b>${check.entries.length}개</b> · 타임블록 ${check.blocks.length}개 · 템플릿 ${check.blockTemplates.length}개 · 할 일 ${check.dayTodos.length}개 · 행동 ${check.actions.length}개 · 목표 ${check.goals.length}개 · 사진 ${Object.keys(check.photos).length}장이 들어 있어요. 지금 데이터는 이 내용으로 바뀌어요.`,
          confirmLabel: '가져오기',
          onConfirm: () => applyImported(check)
        });
      } catch (err) { showToast('가져오지 못했어요: ' + (err && err.message ? err.message : err), { duration: 5500 }); }
    };
    reader.onerror = () => showToast('파일을 읽지 못했어요');
    reader.readAsText(file);
  }
  function applyImported(imported) {
    const ts = nowTs();
    const oldTomb = emptyTombstones();
    ['categories', 'entries', 'blocks', 'blockTemplates', 'dayTodos', 'actions', 'goals'].forEach(k => {
      const newIds = new Set((imported[k] || []).map(x => x.id));
      (state[k] || []).forEach(item => { if (!newIds.has(item.id)) oldTomb[k][item.id] = ts; });
      (imported[k] || []).forEach(item => { item.updatedAt = Math.max(item.updatedAt || 0, ts); if (!item.createdAt) item.createdAt = ts; });
    });
    ['actionLogs', 'photos'].forEach(k => {
      const newKeys = new Set(Object.keys(imported[k] || {}));
      Object.keys(state[k] || {}).forEach(key => { if (!newKeys.has(key)) oldTomb[k][key] = ts; });
      Object.keys(imported[k] || {}).forEach(key => { imported[k][key].updatedAt = Math.max(imported[k][key].updatedAt || 0, ts); });
    });
    imported.tombstones = oldTomb;
    imported.updatedAt = ts;
    imported.settingsUpdatedAt = Math.max(imported.settingsUpdatedAt || 0, ts);
    state = imported;
    ui.date = todayStr(); ui.reportQ = '';
    closeModal(); mutate(); showToast('JSON 데이터를 불러왔어요');
  }
  function askResetAll() {
    const cloudNote = window.TimePlannerSync && window.TimePlannerSync.isConfigured() ? ' 연결된 클라우드 데이터도 함께 비워져요.' : '';
    confirmModal({
      title: '모든 데이터를 초기화할까요?',
      body: '할 일(To-Do) · 기록 · 타임블록 · 템플릿 · 행동 · 목표 · 카테고리와 사진이 처음 상태로 돌아가요. 이 작업은 되돌릴 수 없어요.' + cloudNote,
      confirmLabel: '전부 초기화', danger: true,
      onConfirm: () => {
        const ts = nowTs();
        const oldTomb = emptyTombstones();
        ['categories', 'entries', 'blocks', 'blockTemplates', 'dayTodos', 'actions', 'goals'].forEach(k => { (state[k] || []).forEach(item => { oldTomb[k][item.id] = ts; }); });
        ['actionLogs', 'photos'].forEach(k => { Object.keys(state[k] || {}).forEach(key => { if ((state[k][key].updatedAt || 0) < ts) oldTomb[k][key] = ts; }); });
        const fresh = freshState();
        ['categories', 'actions'].forEach(k => fresh[k].forEach(item => { item.updatedAt = ts; item.createdAt = ts; }));
        fresh.tombstones = oldTomb;
        fresh.settings.theme = state.settings.theme;
        fresh.settings.font = state.settings.font;
        fresh.updatedAt = ts; fresh.settingsUpdatedAt = ts;
        state = normalizeState(fresh);
        ui.date = todayStr(); ui.calMonth = { y: nowD.getFullYear(), m: nowD.getMonth() }; ui.reportQ = ''; ui.goalFilter = 'all';
        closeModal(); mutate(); showToast('모든 데이터를 초기화했어요');
      }
    });
  }
  async function doInstall() {
    if (!deferredPrompt) { showToast('브라우저 메뉴의 설치 항목을 이용해 주세요'); return; }
    try { deferredPrompt.prompt(); await deferredPrompt.userChoice; } catch (e) { /* noop */ }
    deferredPrompt = null; render();
  }

  // ───────────────────────── timeline drag (day timeline / timebox) ─────────────────────────
  let dragCtx = null;
  function snap15(v) { return Math.round(v / 15) * 15; }
  function placeTblock(el, startMin, endMin, c) {
    const vis = Math.max(startMin, c.rangeStart * 60), visE = Math.min(endMin, c.rangeEnd * 60);
    el.style.top = ((vis - c.rangeStart * 60) / 60 * c.hourPx).toFixed(1) + 'px';
    el.style.height = Math.max(12, (visE - vis) / 60 * c.hourPx).toFixed(1) + 'px';
  }
  function onTrackPointerDown(e) {
    if (e.button !== undefined && e.button !== 0) return;
    // v2.6.0: 블록 카드의 사진 썸네일 클릭은 드래그·블록 클릭으로 삼지 않고 라이트박스만 열게 한다.
    if (e.target && e.target.closest && e.target.closest('[data-photo-open]')) return;
    const track = e.currentTarget;
    const rect = track.getBoundingClientRect();
    const rangeStart = Number(track.dataset.rangeStart || 0), rangeEnd = Number(track.dataset.rangeEnd || 24);
    const hourPx = Number(track.dataset.hourPx || 36);
    const toMinY = clientY => clamp(rangeStart * 60 + ((clientY - rect.top) / hourPx) * 60, rangeStart * 60, rangeEnd * 60);
    const blockEl = e.target.closest('.tblock');
    if (blockEl) {
      const b = state.blocks.find(x => x.id === blockEl.dataset.id); if (!b) return;
      const mode = e.target.closest('.tb-resize') ? 'resize' : 'move';
      dragCtx = { track, blockEl, block: b, mode, startY: e.clientY, origStart: blockStartMin(b), origEnd: blockEndMin(b), hourPx, rangeStart, rangeEnd, kind: track.dataset.trackKind || '', date: track.dataset.trackDate, moved: false, newStart: null, newEnd: null, ghost: null };
    } else {
      dragCtx = { track, blockEl: null, mode: 'create', startY: e.clientY, startMin: snap15(toMinY(e.clientY)), hourPx, rangeStart, rangeEnd, kind: track.dataset.trackKind || '', date: track.dataset.trackDate, moved: false, newStart: null, newEnd: null, ghost: null };
    }
    e.preventDefault();
    window.addEventListener('pointermove', onTrackPointerMove);
    window.addEventListener('pointerup', onTrackPointerUp);
    window.addEventListener('pointercancel', onTrackPointerUp);
  }
  function onTrackPointerMove(e) {
    const c = dragCtx; if (!c) return;
    const dy = e.clientY - c.startY;
    if (!c.moved && Math.abs(dy) < 5) return;
    if (!c.moved) {
      c.moved = true;
      document.body.style.userSelect = 'none';
      if (c.blockEl) c.blockEl.classList.add('dragging');
      if (c.mode === 'create') { c.ghost = document.createElement('div'); c.ghost.className = 'drag-ghost'; c.track.appendChild(c.ghost); }
    }
    const delta = snap15((dy / c.hourPx) * 60);
    if (c.mode === 'move') {
      const dur = c.origEnd - c.origStart;
      let ns = c.origStart + delta; ns = clamp(ns, c.rangeStart * 60, c.rangeEnd * 60 - dur);
      c.newStart = ns; c.newEnd = ns + dur; placeTblock(c.blockEl, ns, ns + dur, c);
    } else if (c.mode === 'resize') {
      let ne = c.origEnd + delta; ne = clamp(ne, c.origStart + 15, c.rangeEnd * 60);
      c.newEnd = ne; placeTblock(c.blockEl, c.origStart, ne, c);
    } else if (c.mode === 'create') {
      const rect = c.track.getBoundingClientRect();
      const cur = snap15(clamp(c.rangeStart * 60 + ((e.clientY - rect.top) / c.hourPx) * 60, c.rangeStart * 60, c.rangeEnd * 60));
      let s = Math.min(c.startMin, cur), e2 = Math.max(c.startMin, cur);
      if (e2 - s < 15) e2 = Math.min(c.rangeEnd * 60, s + 15);
      c.newStart = s; c.newEnd = e2; placeTblock(c.ghost, s, e2, c);
    }
  }
  function onTrackPointerUp() {
    const c = dragCtx; dragCtx = null;
    window.removeEventListener('pointermove', onTrackPointerMove);
    window.removeEventListener('pointerup', onTrackPointerUp);
    window.removeEventListener('pointercancel', onTrackPointerUp);
    document.body.style.userSelect = '';
    if (!c) return;
    if (c.blockEl) c.blockEl.classList.remove('dragging');
    if (c.ghost) c.ghost.remove();
    if (c.moved) {
      if (c.mode === 'move' && c.newStart != null) updateBlockTimes(c.block.id, minToHHMM(c.newStart), minToHHMM(c.newEnd));
      else if (c.mode === 'resize' && c.newEnd != null) updateBlockTimes(c.block.id, c.block.start, minToHHMM(c.newEnd));
      else if (c.mode === 'create' && c.newStart != null) openBlockModal({ date: c.date, kind: c.kind || 'actual', start: minToHHMM(c.newStart), end: minToHHMM(c.newEnd) });
    } else {
      if (c.mode === 'create') {
        const s = clamp(Math.floor(c.startMin / 30) * 30, c.rangeStart * 60, c.rangeEnd * 60 - 60);
        openBlockModal({ date: c.date, kind: c.kind || 'actual', start: minToHHMM(s), end: minToHHMM(Math.min(c.rangeEnd * 60, s + 60)) });
      } else if (c.blockEl) {
        openBlockModal({ id: c.block.id });
      }
    }
  }
  function bindTrackEvents() {
    const root = $('#view-' + ui.view); if (!root) return;
    $$('.tl-track, .tb-track', root).forEach(track => track.addEventListener('pointerdown', onTrackPointerDown));
  }

  // ───────────────────────── navigation ─────────────────────────
  function hashFor(view) {
    switch (view) {
      case 'calendar': return `calendar/${ui.calSub}`;
      case 'actions': return `actions/${ui.actSub}`;
      case 'report': return `report/${ui.reportPeriod}`;
      case 'goals': return 'goals';
      case 'settings': return 'settings';
      default: return 'calendar/month';
    }
  }
  function syncHash() {
    const h = hashFor(ui.view);
    if (location.hash.replace(/^#/, '') !== h) { try { history.replaceState(null, '', '#' + h); } catch (e) { /* file:// 등 */ } }
  }
  function applyHash(h) {
    const parts = String(h || '').replace(/^#/, '').split('/');
    const v = parts[0], sub = parts[1];
    // v2.5.0: 타임박스 탭 제거 — 옛 #timebox 해시는 에러 없이 일간 탭으로 자연스럽게 폴백한다.
    if (v === 'timebox' || (v === 'calendar' && sub === 'timebox')) { ui.view = 'calendar'; ui.calSub = 'day'; return; }
    if (['calendar', 'actions', 'report', 'goals', 'settings'].includes(v)) ui.view = v;
    if (v === 'calendar' && ['month', 'year', 'week', 'day'].includes(sub)) ui.calSub = sub;
    if (v === 'actions' && ['today', 'table', 'tracker'].includes(sub)) ui.actSub = sub;
    if (v === 'report' && ['week', 'month'].includes(sub)) ui.reportPeriod = sub;
  }
  function scrollTop() { try { window.scrollTo({ top: 0, left: 0, behavior: 'instant' }); } catch (e) { window.scrollTo(0, 0); } }
  function navigate(view) {
    if (view === 'timebox') { ui.view = 'calendar'; ui.calSub = 'day'; } // 옛 타임박스 탭/링크 폴백 → 일간 탭
    else if (['calendar', 'actions', 'report', 'goals', 'settings'].includes(view)) ui.view = view;
    else ui.view = 'calendar';
    syncHash(); render(); scrollTop();
  }
  function openDate(ds) {
    if (!ds) return;
    ui.date = ds;
    const d = fromDateStr(ds);
    ui.calMonth = { y: d.getFullYear(), m: d.getMonth() };
    ui.weekAnchor = ds;
    ui.year = d.getFullYear();
    ui.calSub = 'day';
    ui.view = 'calendar';
    syncHash(); render(); scrollTop();
  }

  // ───────────────────────── master render ─────────────────────────
  function render() {
    applyAppearance();
    document.documentElement.dataset.view = ui.view;
    if (ui.view !== 'goals') ui.msEdit = null;
    if (ui.view !== 'calendar') lastWeekKey = '';
    $$('.view').forEach(v => { const on = v.id === 'view-' + ui.view; v.classList.toggle('active', on); if (!on && v.innerHTML) v.innerHTML = ''; });
    $$('.top-tabs [data-nav], .bottom-tabs [data-nav]').forEach(b => {
      const on = b.dataset.nav === ui.view;
      b.classList.toggle('active', on);
      if (on) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
    });
    if (ui.view === 'calendar') renderCalendar();
    else if (ui.view === 'actions') renderActions();
    else if (ui.view === 'report') renderReport();
    else if (ui.view === 'goals') renderGoals();
    else if (ui.view === 'settings') renderSettings();
    bindTrackEvents();
    updateStatusUI();
  }
  function renderCalendar() {
    const el = $('#view-calendar');
    if (!el) return;
    const notes = { month: '한 달을 한눈에', year: '한 해를 한눈에', week: '이 주의 흐름', day: '하루를 차곡차곡' };
    const seg = `<div class="subbar"><div class="seg" role="tablist" aria-label="캘린더 보기">
      ${[['month', '월간'], ['year', '연간'], ['week', '주간'], ['day', '일간']].map(([k, l]) => `<button type="button" class="seg-btn ${ui.calSub === k ? 'active' : ''}" data-action="cal-sub" data-sub="${k}" role="tab" aria-selected="${ui.calSub === k}">${l}</button>`).join('')}
    </div><span class="subbar-note hand">${notes[ui.calSub] || ''}</span></div>`;
    const body = ui.calSub === 'year' ? yearHtml() : ui.calSub === 'week' ? weekHtml() : ui.calSub === 'day' ? dayHtml() : monthHtml();
    el.innerHTML = seg + body;
    if (ui.calSub === 'week') {
      const key = startOfWeekMon(ui.weekAnchor) + '|' + window.innerWidth;
      if (key !== lastWeekKey) { lastWeekKey = key; centerWeekOnToday(); }
    } else {
      lastWeekKey = '';
    }
  }
  // 주간 7열 가로 스크롤이 있을 때 이번 주 '오늘' 컬럼이 가운데에 오도록 맞춘다
  function centerWeekOnToday() {
    const sc = $('#view-calendar .week-scroll'); if (!sc) return;
    if (sc.scrollWidth <= sc.clientWidth + 2) return;
    const idx = daysBetween(startOfWeekMon(ui.weekAnchor), todayStr());
    if (idx < 0 || idx > 6) { sc.scrollLeft = 0; return; }
    const col = sc.querySelectorAll('.wcol')[idx]; if (!col) return;
    const sr = sc.getBoundingClientRect(), cr = col.getBoundingClientRect();
    const rel = cr.left - sr.left + sc.scrollLeft;
    sc.scrollLeft = Math.max(0, rel - (sc.clientWidth - cr.width) / 2);
  }

  // ───────────────────────── events ─────────────────────────
  function handleClick(e) {
    const navEl = e.target.closest('[data-nav]');
    if (navEl) { e.preventDefault(); navigate(navEl.dataset.nav); return; }
    const actEl = e.target.closest('[data-action]');
    if (!actEl) return;
    const action = actEl.dataset.action;
    const ds = actEl.dataset;
    switch (action) {
      case 'cal-sub': ui.calSub = ds.sub; syncHash(); render(); scrollTop(); break;
      case 'cal-prev': ui.calMonth = shiftMonth(ui.calMonth, -1); render(); break;
      case 'cal-next': ui.calMonth = shiftMonth(ui.calMonth, 1); render(); break;
      case 'cal-today': { const t = new Date(); ui.calMonth = { y: t.getFullYear(), m: t.getMonth() }; ui.date = todayStr(); render(); break; }
      case 'year-prev': ui.year -= 1; render(); break;
      case 'year-next': ui.year += 1; render(); break;
      case 'year-today': ui.year = new Date().getFullYear(); render(); break;
      case 'year-month': {
        const t = new Date();
        ui.calMonth = { y: ui.year, m: ui.year === t.getFullYear() ? t.getMonth() : 0 };
        ui.calSub = 'month'; syncHash(); render(); scrollTop(); break;
      }
      case 'open-month': ui.calMonth = { y: ui.year, m: Number(ds.m) }; ui.calSub = 'month'; syncHash(); render(); scrollTop(); break;
      case 'open-day': openDate(ds.date); break;
      case 'week-prev': ui.weekAnchor = addDaysStr(ui.weekAnchor, -7); render(); break;
      case 'week-next': ui.weekAnchor = addDaysStr(ui.weekAnchor, 7); render(); break;
      case 'week-today': ui.weekAnchor = todayStr(); render(); break;
      case 'day-prev': openDate(addDaysStr(ui.date, -1)); break;
      case 'day-next': openDate(addDaysStr(ui.date, 1)); break;
      case 'day-today': openDate(todayStr()); break;
      case 'toggle-entry': toggleEntry(ds.id); break;
      case 'toggle-todo': toggleTodo(ds.id); break;
      case 'edit-todo': openTodoModal(ds.id); break;
      case 'delete-todo': deleteTodoWithUndo(ds.id); break;
      case 'todo-record': openTodoRecordModal(ds.id); break;
      case 'open-entry': openEntryModal({ id: ds.id }); break;      case 'add-entry': openEntryModal({ date: ds.date, hour: ds.hour === '' || ds.hour == null ? null : Number(ds.hour) }); break;
      case 'add-block': openBlockModal({ date: ds.date, kind: ds.kind || 'actual' }); break;
      case 'open-block': openBlockModal({ id: ds.id }); break;
      case 'copy-block-to-actual': copyBlockToActual(ds.id); break;
      case 'save-block-template': saveBlockTemplateFromModal(); break;
      case 'apply-block-template': applyBlockTemplate(ds.id); break;
      case 'open-template-picker': openTemplatePicker(ui.date); break;
      case 'delete-block-template': deleteBlockTemplate(ds.id); break;
      case 'add-selected-templates': addSelectedTemplates(); break;
      case 'act-sub': ui.actSub = ds.sub; syncHash(); render(); scrollTop(); break;
      case 'toggle-action': toggleAction(todayStr(), ds.id); break;
      case 'toggle-sub': toggleSub(todayStr(), ds.id, ds.subId); break;
      case 'add-action': openActionModal(); break;
      case 'edit-action': openActionModal(ds.id); break;
      case 'cycle-mark': cycleMark(ds.date, ds.id); break;
      case 'act-week-prev': ui.actWeek = addDaysStr(startOfWeekMon(ui.actWeek), -7); render(); break;
      case 'act-week-next': ui.actWeek = addDaysStr(startOfWeekMon(ui.actWeek), 7); render(); break;
      case 'act-week-today': ui.actWeek = todayStr(); render(); break;
      case 'tracker-prev': ui.trackerMonth = shiftMonth(ui.trackerMonth, -1); render(); break;
      case 'tracker-next': ui.trackerMonth = shiftMonth(ui.trackerMonth, 1); render(); break;
      case 'tracker-today': { const t = new Date(); ui.trackerMonth = { y: t.getFullYear(), m: t.getMonth() }; render(); break; }
      case 'toggle-track': toggleTrack(ds.date, ds.id); break;
      case 'tb-prev': ui.date = addDaysStr(ui.date, -1); render(); break;
      case 'tb-next': ui.date = addDaysStr(ui.date, 1); render(); break;
      case 'tb-today': ui.date = todayStr(); render(); break;
      case 'report-period': ui.reportPeriod = ds.period === 'month' ? 'month' : 'week'; syncHash(); render(); break;
      case 'report-prev': ui.reportAnchor = shiftReport(ui.reportAnchor, -1); render(); break;
      case 'report-next': ui.reportAnchor = shiftReport(ui.reportAnchor, 1); render(); break;
      case 'report-today': ui.reportAnchor = todayStr(); render(); break;
      case 'report-jump':
        openDate(ds.date);
        break;
      case 'goal-filter': ui.goalFilter = ['all', 'active', 'done'].includes(ds.filter) ? ds.filter : 'all'; render(); break;
      case 'add-goal': openGoalModal(); break;
      case 'edit-goal': openGoalModal(ds.id); break;
      case 'delete-goal': askDeleteGoal(ds.id); break;
      case 'toggle-ms': toggleMs(ds.goal, ds.ms); break;
      case 'delete-ms': deleteMs(ds.goal, ds.ms); break;
      case 'edit-ms': {
        ui.msEdit = { goal: ds.goal, ms: ds.ms };
        render();
        const inp = $('#view-goals .ms-edit-input');
        if (inp) { try { inp.focus(); inp.select(); } catch (err) { /* noop */ } }
        break;
      }
      case 'cancel-edit-ms': ui.msEdit = null; render(); break;
      case 'set-font': state.settings.font = FONTS[ds.font] ? ds.font : 'pretendard'; state.settingsUpdatedAt = nowTs(); mutate(); break;
      case 'set-theme': setTheme(ds.mode); break;
      case 'toggle-theme': setTheme(resolvedTheme() === 'dark' ? 'light' : 'dark'); break;
      case 'cycle-shade': cycleShade(ds.id); break;
      case 'delete-category': askDeleteCategory(ds.id); break;
      case 'export-json': exportJson(); break;
      case 'import-json': { const inp = $('#import-file'); if (inp) { inp.value = ''; inp.click(); } break; }
      case 'reset-all': askResetAll(); break;
      case 'sync-now': doSyncNow(); break;
      case 'sync-disconnect': askDisconnectSync(); break;
      case 'toggle-key': toggleKeyVisibility(actEl); break;
      case 'copy-sql': copySql(); break;
      case 'install-app': doInstall(); break;
      case 'check-update': checkForUpdate(); break;
      case 'delete-entry': deleteEntryWithUndo(ds.id); break;
      case 'delete-block': deleteBlockWithUndo(ds.id); break;
      case 'delete-action': askDeleteAction(ds.id); break;
      case 'pick-photo': { const f = actEl.closest('form'); const inp = f && f.querySelector('input[type="file"]'); if (inp) inp.click(); break; }
      case 'remove-photo': {
        const f = actEl.closest('form');
        const pid = f && f.querySelector('input[name="photoId"]'); if (pid) pid.value = '';
        const prev = f && f.querySelector('[data-photo-preview]'); if (prev) { prev.hidden = true; prev.removeAttribute('src'); delete prev.dataset.photoOpen; prev.classList.remove('photo-thumb'); prev.removeAttribute('title'); }
        actEl.hidden = true; break;
      }
      case 'lightbox-close': closeLightbox(); break;
      case 'lightbox-prev': lightboxStep(-1); break;
      case 'lightbox-next': lightboxStep(1); break;
      case 'modal-close': closeModal(); break;
      case 'modal-backdrop': if (e.target === actEl) closeModal(); break;
      case 'modal-confirm': { const cb = modalConfirmCb; closeModal(); if (cb) cb(); break; }
      case 'toast-action': { const cb = toastAction; hideToast(); if (cb) cb(); break; }
      default: break;
    }
  }
  function shiftMonth(cm, delta) {
    const d = new Date(cm.y, cm.m + delta, 1);
    return { y: d.getFullYear(), m: d.getMonth() };
  }
  function shiftReport(anchor, dir) {
    const d = fromDateStr(anchor || todayStr());
    if (ui.reportPeriod === 'month') d.setMonth(d.getMonth() + dir, 1); else d.setDate(d.getDate() + 7 * dir);
    return toDateStr(d);
  }

  function handleSubmit(e) {
    const form = e.target.closest('[data-form]'); if (!form) return;
    e.preventDefault();
    const kind = form.dataset.form;
    const fd = new FormData(form);
    if (kind === 'todo-add') {
      addTodoFromForm(form);
      return;
    } else if (kind === 'todo') {
      const id = form.dataset.id; const date = form.dataset.date || ui.date || todayStr();
      const title = String(fd.get('title') || '').trim();
      if (!title) { showToast('할 일 제목을 입력해 주세요'); return; }
      const categoryId = String(fd.get('categoryId') || '');
      const estStartRaw = String(fd.get('estStart') || '');
      const estStart = /^\d{1,2}:\d{2}$/.test(estStartRaw) ? estStartRaw : '';
      const estMin = clamp(Math.round(Number(fd.get('estMin')) || 30), 5, 1440);
      const ts = nowTs();
      if (id) {
        const t = state.dayTodos.find(x => x.id === id);
        if (t) {
          t.title = title; t.categoryId = categoryId; t.estStart = estStart; t.estMin = estMin;
          if (form.querySelector('input[name="done"]')) t.done = fd.get('done') === 'on';
          t.updatedAt = ts;
        }
        mutate(); closeModal(); showToast('할 일을 수정했어요');
      } else {
        state.dayTodos.push({ id: uid('todo'), date, title, done: false, categoryId, estStart, estMin, linkedBlockId: null, createdAt: ts, updatedAt: ts });
        mutate(); closeModal(); showToast('할 일을 추가했어요');
      }
      return;
    } else if (kind === 'todo-record') {
      const id = form.dataset.id;
      const t = state.dayTodos.find(x => x.id === id);
      if (!t) { closeModal(); return; }
      const title = String(fd.get('title') || '').trim();
      if (!title) { showToast('블록 제목을 입력해 주세요'); return; }
      const memo = String(fd.get('memo') || '').trim();
      const photoId = String(fd.get('photoId') || '') || null;
      const start = String(fd.get('start') || '09:00'), end = String(fd.get('end') || '10:00');
      const categoryId = String(fd.get('categoryId') || '');
      if (toMin(end) <= toMin(start)) { showToast('종료 시간은 시작 시간보다 뒤여야 해요'); return; }
      const ts = nowTs();
      const existing = todoBlockOf(t);
      if (existing) {
        Object.assign(existing, { date: t.date, kind: 'actual', title, start, end, categoryId, memo, photoId, updatedAt: ts });
        if (!t.done) t.done = true;
        t.updatedAt = ts;
        mutate(); closeModal(); showToast('실행 타임블록을 수정했어요');
      } else {
        const blk = { id: uid('blk'), date: t.date, kind: 'actual', title, start, end, categoryId, memo, photoId, createdAt: ts, updatedAt: ts };
        state.blocks.push(blk);
        t.linkedBlockId = blk.id; t.done = true; t.updatedAt = ts;
        mutate(); closeModal();
        showToast(`⏱️ 실행 타임블록에 기록했어요 (${start}–${end})`, { actionLabel: '실행취소', onAction: () => undoCreatedActualBlocks([blk], '실행 타임블록 기록을 되돌렸어요') });
      }
      return;
    }
    if (kind === 'entry') {
      const id = form.dataset.id; const date = form.dataset.date;
      const title = String(fd.get('title') || '').trim();
      if (!title) { showToast('할 일 · 기록 제목을 입력해 주세요'); return; }
      const memo = String(fd.get('memo') || '').trim();
      const stRaw = String(fd.get('startMin') || ''); const startMin = stRaw === '' ? null : Number(stRaw);
      const enRaw = String(fd.get('endMin') || ''); let endMin = enRaw === '' ? null : Number(enRaw);
      if (startMin != null && !isQuarterMin(startMin)) { showToast('시작 시간은 15분 단위로 선택해 주세요'); return; }
      if (endMin != null && !isQuarterMin(endMin)) { showToast('종료 시간은 15분 단위로 선택해 주세요'); return; }
      if (startMin == null) endMin = null;
      if (startMin != null && endMin != null && endMin <= startMin) { showToast('종료 시간은 시작 시간보다 뒤여야 해요'); return; }
      const hour = startMin == null ? null : clamp(Math.floor(startMin / 60), 0, 24);
      const photoId = String(fd.get('photoId') || '') || null;
      const wantLink = startMin != null && endMin != null && endMin > startMin && fd.get('linkBlock') === 'on';
      const blockCategoryId = String(fd.get('blockCategoryId') || '');
      const ts = nowTs();
      if (id) {
        const item = state.entries.find(x => x.id === id);
        if (item) {
          Object.assign(item, { title, memo, hour, startMin, endMin, photoId, updatedAt: ts });
          syncEntryBlockLink(item, wantLink, blockCategoryId, ts);
        }
      } else {
        const item = { id: uid('ent'), date, hour, startMin, endMin, linkedBlockId: null, title, memo, done: false, photoId, createdAt: ts, updatedAt: ts };
        state.entries.push(item);
        syncEntryBlockLink(item, wantLink, blockCategoryId, ts);
      }
      mutate(); closeModal(); showToast(id ? '기록을 수정했어요' : (wantLink ? '기록과 실행 타임블록을 함께 저장했어요' : '기록을 추가했어요'));
    } else if (kind === 'block') {
      const id = form.dataset.id; const date = form.dataset.date;
      const title = String(fd.get('title') || '').trim();
      if (!title) { showToast('블록 제목을 입력해 주세요'); return; }
      const memo = String(fd.get('memo') || '').trim();
      const photoId = String(fd.get('photoId') || '') || null;
      const bk = fd.get('kind') === 'plan' ? 'plan' : 'actual';
      const start = String(fd.get('start') || '09:00'), end = String(fd.get('end') || '10:00');
      const categoryId = String(fd.get('categoryId') || '');
      if (toMin(end) <= toMin(start)) { showToast('종료 시간은 시작 시간보다 뒤여야 해요'); return; }
      if (id) {
        const b = state.blocks.find(x => x.id === id);
        if (b) Object.assign(b, { title, kind: bk, start, end, categoryId, memo, photoId, updatedAt: nowTs() });
      } else {
        const ts = nowTs();
        state.blocks.push({ id: uid('blk'), date, kind: bk, title, start, end, categoryId, memo, photoId, createdAt: ts, updatedAt: ts });
      }
      mutate(); closeModal(); showToast(id ? '타임블록을 수정했어요' : '타임블록을 추가했어요');
    } else if (kind === 'action') {
      const id = form.dataset.id;
      const name = String(fd.get('name') || '').trim();
      if (!name) { showToast('행동 이름을 입력해 주세요'); return; }
      const lines = String(fd.get('subitems') || '').split('\n').map(s => s.trim()).filter(Boolean).slice(0, 12);
      const existing = id ? state.actions.find(a => a.id === id) : null;
      const oldSubs = existing ? (existing.subitems || []) : [];
      const subitems = lines.map(text => { const hit = oldSubs.find(s => s.text === text); return { id: hit ? hit.id : uid('sub'), text }; });
      if (existing) { existing.name = name; existing.subitems = subitems; existing.updatedAt = nowTs(); }
      else { state.actions.push({ id: uid('act'), name, subitems, createdAt: nowTs(), updatedAt: nowTs() }); }
      mutate(); closeModal(); showToast(existing ? '행동을 수정했어요' : '행동을 추가했어요');
    } else if (kind === 'goal') {
      const id = form.dataset.id;
      const title = String(fd.get('title') || '').trim();
      const startDate = String(fd.get('startDate') || todayStr()), endDate = String(fd.get('endDate') || todayStr());
      const progress = clamp(Math.round(Number(fd.get('progress')) || 0), 0, 100);
      if (!title) { showToast('목표를 입력해 주세요'); return; }
      if (endDate < startDate) { showToast('종료일은 시작일보다 뒤여야 해요'); return; }
      if (id) {
        const g = state.goals.find(x => x.id === id);
        if (g) Object.assign(g, { title, startDate, endDate, progress, updatedAt: nowTs() });
      } else {
        state.goals.push({ id: uid('goal'), title, startDate, endDate, progress, milestones: [], createdAt: nowTs(), updatedAt: nowTs() });
      }
      mutate(); closeModal(); showToast(id ? '목표를 수정했어요' : '목표를 추가했어요');
    } else if (kind === 'ms-add') {
      const g = state.goals.find(x => x.id === form.dataset.goal); if (!g) return;
      const text = String(fd.get('ms-text') || '').trim(); if (!text) return;
      const ts = nowTs();
      g.milestones.push({ id: uid('ms'), text, done: false, updatedAt: ts });
      recomputeGoalProgress(g); g.updatedAt = ts; mutate();
    } else if (kind === 'ms-edit') {
      const g = state.goals.find(x => x.id === form.dataset.goal);
      if (!g) return;
      const m = (g.milestones || []).find(x => x.id === form.dataset.ms);
      if (!m) return;
      const text = String(fd.get('ms-text') || '').trim();
      if (!text) { showToast('마일스톤 내용을 입력해 주세요'); const inp = form.querySelector('input[name="ms-text"]'); if (inp) inp.focus(); return; }
      if (m.text === text) { ui.msEdit = null; render(); return; }
      const ts = nowTs();
      m.text = text; m.updatedAt = ts; g.updatedAt = ts; // 완료 여부(done) · 진행률은 그대로 유지
      ui.msEdit = null;
      mutate(); showToast('마일스톤을 수정했어요');
    } else if (kind === 'cat-add') {
      const name = String(fd.get('name') || '').trim();
      if (!name) { showToast('카테고리 이름을 입력해 주세요'); return; }
      state.categories.push({ id: uid('cat'), name, area: AREAS.some(a => a.id === fd.get('area')) ? fd.get('area') : 'work', shade: clampShade(fd.get('shade')), createdAt: nowTs(), updatedAt: nowTs() });
      mutate(); showToast('카테고리를 추가했어요');
    } else if (kind === 'sync-form') {
      submitSyncForm(form);
    }
  }

  function handleChange(e) {
    const el = e.target;
    if (!el || !el.dataset) return;
    const ch = el.dataset.change;
    if (!ch) return;
    if (ch === 'tpl-pick') {
      const id = el.dataset.id;
      if (el.checked) tplSelected.add(id); else tplSelected.delete(id);
      const row = el.closest('.tpl-row'); if (row) row.classList.toggle('on', el.checked);
      updateTemplatePickerCount();
      return;
    }
    if (ch === 'entry-start') {
      const form = el.closest('form[data-form="entry"]');
      if (form) { refreshEntryEndOptions(form, null); syncEntryTimeUI(form); }
      return;
    }
    if (ch === 'entry-end') {
      const form = el.closest('form[data-form="entry"]');
      if (form) syncEntryTimeUI(form);
      return;
    }
    if (ch === 'entry-link-toggle') {
      const form = el.closest('form[data-form="entry"]');
      if (form) { form.dataset.linkTouched = '1'; syncEntryTimeUI(form); }
      return;
    }
    if (ch === 'entry-link-cat') return;
    if (ch === 'entry-photo' || ch === 'block-photo') { handleFormPhoto(el.files && el.files[0], el); el.value = ''; return; }
    if (ch === 'goal-slider') {
      const g = state.goals.find(x => x.id === el.dataset.id); if (!g) return;
      const v = clamp(Math.round(Number(el.value) || 0), 0, 100);
      if (g.progress === v) return;
      g.progress = v; g.updatedAt = nowTs(); mutate(); return;
    }
    if (ch === 'cat-name') {
      const c = state.categories.find(x => x.id === el.dataset.id); if (!c) return;
      const name = String(el.value || '').trim(); if (!name) { el.value = c.name; return; }
      if (c.name === name) return;
      c.name = name; c.updatedAt = nowTs(); mutate(); return;
    }
    if (ch === 'cat-area') {
      const c = state.categories.find(x => x.id === el.dataset.id); if (!c) return;
      if (c.area === el.value) return;
      c.area = el.value; c.updatedAt = nowTs(); mutate(); return;
    }
  }
  function handleInput(e) {
    const el = e.target;
    if (!el || !el.dataset) return;
    const inp = el.dataset.input;
    if (!inp) return;
    if (inp === 'report-search') {
      ui.reportQ = el.value;
      const box = $('#search-results'); if (box) box.innerHTML = searchResultsHtml(el.value);
      return;
    }
    if (inp === 'goal-slider') {
      const id = el.dataset.id; const v = clamp(Math.round(Number(el.value) || 0), 0, 100);
      const pctEl = document.querySelector(`[data-pct="${id}"]`); if (pctEl) pctEl.innerHTML = `${v}<small>%</small>`;
      const barEl = document.querySelector(`[data-bar="${id}"]`); if (barEl) barEl.style.width = v + '%';
      const valEl = document.querySelector(`[data-val="${id}"]`); if (valEl) valEl.textContent = v + '%';
      return;
    }
    if (inp === 'goal-modal-slider') {
      const out = document.querySelector('[data-goal-modal-val]'); if (out) out.textContent = el.value + '%';
    }
  }
  function handleKeydown(e) {
    if (lightbox) {
      if (e.key === 'Escape') { e.preventDefault(); closeLightbox(); return; }
      const tag = e.target && e.target.tagName;
      const typing = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
      if (!typing && e.key === 'ArrowLeft') { e.preventDefault(); lightboxStep(-1); return; }
      if (!typing && e.key === 'ArrowRight') { e.preventDefault(); lightboxStep(1); return; }
      return;
    }
    if (e.key === 'Escape') {
      if ($('#modal-root').innerHTML) { closeModal(); return; }
      if (ui.msEdit) { ui.msEdit = null; render(); return; }
      return;
    }
    if ((e.key === 'Enter' || e.key === ' ') && e.target && e.target.classList && e.target.classList.contains('tblock')) {
      e.preventDefault(); const id = e.target.dataset.id; if (id) openBlockModal({ id });
    }
  }

  // ───────────────────────── service worker / install ─────────────────────────
  let deferredPrompt = null;
  let swReg = null;
  let swHadController = false; // 앱 시작 시점에 이미 SW가 페이지를 제어하고 있었는지 (첫 등록 제외용)
  let swReloading = false;     // controllerchange 자동 새로고침 1회 제한(무한 리로드 방지)
  let swLastUpdate = 0;

  function reloadOnce() {
    if (swReloading) return;
    swReloading = true;
    try { location.reload(); } catch (e) { /* noop */ }
  }

  function requestSWUpdate(reg) {
    const r = reg || swReg || (navigator.serviceWorker && navigator.serviceWorker.registration);
    if (!r || typeof r.update !== 'function') return;
    try { Promise.resolve(r.update()).catch(() => {}); } catch (e) { /* noop */ }
  }

  // 설정 화면의 '업데이트 확인 (새로고침)' — standalone PWA에서도 탭 한 번으로 최신 버전 불러오기
  // 주의: 지우는 것은 서비스 워커 캐시(time-planner-shell-*)뿐이다.
  //       기록(time-planner-state-v2)과 동기화 설정(time-planner-sync-v1)이 든 localStorage는 절대 건드리지 않는다.
  function checkForUpdate() {
    showToast('업데이트 확인 중…', { duration: 1400 });
    let chain = Promise.resolve();
    try {
      if ('caches' in window) {
        chain = caches.keys()
          .then(keys => Promise.all(keys.filter(k => k.indexOf('time-planner-shell-') === 0).map(k => caches.delete(k))))
          .catch(() => {});
      }
    } catch (e) { /* noop */ }
    chain.then(() => {
      const sw = navigator.serviceWorker;
      if (!sw || !swReg) return null;
      if (swReg.waiting) { try { swReg.waiting.postMessage('SKIP_WAITING'); } catch (e) { /* noop */ } }
      try { return Promise.resolve(swReg.update()).catch(() => {}); } catch (e) { return null; }
    }).then(() => {
      // 새 워커가 활성화되면 controllerchange가 새로고침하지만, 아니면 여기서 한 번 새로고침
      setTimeout(() => reloadOnce(), 280);
    }).catch(() => { setTimeout(() => reloadOnce(), 0); });
  }

  function registerSW() {
    if (!('serviceWorker' in navigator)) return;
    if (!/^https?:/.test(location.protocol) || !(location.hostname === 'localhost' || location.hostname === '127.0.0.1' || location.protocol === 'https:')) return;
    const sw = navigator.serviceWorker;
    swHadController = !!sw.controller;
    // 기존 컨트롤러가 새 서비스 워커로 교체될 때(첫 등록 제외) 한 번만 자동 새로고침
    let swInitSeen = swHadController;
    sw.addEventListener('controllerchange', () => {
      if (!swInitSeen) { swInitSeen = true; return; }
      reloadOnce();
    });
    // 새 서비스 워커가 업그레이드를 알리면 ACK 후 한 번만 새로고침(무한 리로드 방지)
    sw.addEventListener('message', (e) => {
      if (!e.data || e.data.type !== 'SW_UPDATED') return;
      try { if (sw.controller) sw.controller.postMessage('SW_ACK'); } catch (err) { /* noop */ }
      reloadOnce();
    });
    // 홈 화면 PWA로 돌아올 때(visibilitychange)도 업데이트를 가볍게 확인 (30초 스로틀)
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState !== 'visible') return;
      const now = Date.now();
      if (now - swLastUpdate < 30000) return;
      swLastUpdate = now;
      requestSWUpdate();
    });
    window.addEventListener('load', () => {
      sw.register('./sw.js', { updateViaCache: 'none' }).then(reg => {
        swReg = reg;
        swLastUpdate = Date.now();
        requestSWUpdate(reg); // 등록 직후 최신 sw.js 확인
        if (reg.waiting) { try { reg.waiting.postMessage('SKIP_WAITING'); } catch (e) { /* noop */ } }
      }).catch(() => {});
    });
  }

  // ───────────────────────── init ─────────────────────────
  function init() {
    loadState();
    applyAppearance();
    if (location.hash && location.hash.length > 1) applyHash(location.hash);
    syncHash();
    // v2.4.1: 동기화 설정(localStorage 'time-planner-sync-v1')은 첫 렌더보다 먼저 복원해야 한다.
    // 예전에는 render() 뒤에 TimePlannerSync.init()이 돌아, 새로고침(#settings 유지) 직후 설정 화면이
    // Project URL · Anon Key · 동기화 코드가 빈칸이고 '지금 동기화 · 연결 해제' 버튼도 없는 채로 그려졌다.
    if (window.TimePlannerSync) {
      window.TimePlannerSync.init({
        getState: () => state,
        applyState: (s) => { state = normalizeState(s); persistLocal(); render(); },
        mergeStates,
        contentSig,
        onStatus: () => updateStatusUI()
      });
    }
    render();
    registerSW();

    document.addEventListener('click', handlePhotoOpenClick, true);
    document.addEventListener('click', handleClick);
    document.addEventListener('submit', handleSubmit);
    document.addEventListener('change', handleChange);
    document.addEventListener('input', handleInput);
    document.addEventListener('keydown', handleKeydown);
    window.addEventListener('hashchange', () => { applyHash(location.hash); syncHash(); render(); });
    window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferredPrompt = e; });
    window.addEventListener('appinstalled', () => { deferredPrompt = null; showToast('앱을 설치했어요'); });

    const imp = $('#import-file');
    if (imp) imp.addEventListener('change', () => { const f = imp.files && imp.files[0]; if (f) handleImportFile(f); imp.value = ''; });

    let lastPx = getDayHourPx() + '/' + getTbHourPx(); let rTimer = null;
    window.addEventListener('resize', () => {
      if (lightbox) fitLightboxImage();
      clearTimeout(rTimer);
      rTimer = setTimeout(() => {
        const sig = getDayHourPx() + '/' + getTbHourPx();
        if (sig !== lastPx) { lastPx = sig; render(); }
      }, 160);
    });

    updateStatusUI();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
