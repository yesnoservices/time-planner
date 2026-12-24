/* ══════════════════════════════════════════════════════════════
   yesno planner v2 — sync.js
   Supabase 클라우드 동기화 어댑터 (설정 전에는 로컬 모드로 조용히 동작)

   - planner_state 테이블에 { id, state(jsonb), updated_at } 행 하나로 저장
   - id = 'tp_' + SHA-256('time-planner:' + 동기화 코드)  → 코드 원문은 서버에 남지 않음
   - 양방향 병합: v2 상태(entries · blocks · blockTemplates · actions · goals · actionLogs · photos)
     항목별 updatedAt + 삭제 tombstone(90일) 기준으로 최신 항목 채택 (mergeStates 는 app.js 훅)
   - v2.4.0: entry의 startMin/endMin(15분 단위)·linkedBlockId 필드도 상태 객체 그대로 보존·병합
   - v2.4.1: 설정(time-planner-sync-v1)은 init()에서 앱 첫 렌더 전에 복원되고,
     connect/disconnect/sync 외에는 saveCfg가 이 키를 지우지 않는다 (업데이트 새로고침에도 유지)
   - v2.5.0: 날짜별 할 일(dayTodos)과 tombstones.dayTodos도 상태 객체 그대로 보존·병합
   - v2.6.0: 타임블록의 memo·photoId, 실행 타임라인·To-Do 실행 기록 모달의 템플릿 칩도 상태 객체 그대로 보존·병합
   - v2.6.1: 기본 카테고리 '문화'(cat-culture) — normalizeState가 기존 원격 상태에도 자동 보완하며,
              사용자가 삭제한 tombstone(tombstones.categories)이 있으면 되살리지 않는다
   - 로컬 변경 시 디바운스 푸시(1.2s), 45초 폴링, 탭 복귀/온라인 전환 시 동기화
   ══════════════════════════════════════════════════════════════ */
(function (global) {
  'use strict';

  const CONFIG_KEY = 'time-planner-sync-v1';
  const TABLE = 'planner_state';
  const POLL_MS = 45000;

  let hooks = null;          // { getState, applyState, mergeStates, contentSig, onStatus }
  let cfg = null;            // { url, anonKey, code, lastSyncAt }
  let rowId = null;
  let status = { mode: 'local', lastSyncAt: null, error: null };
  let running = false;
  let queuedReason = null;
  let pushTimer = null;
  let pollTimer = null;
  let lastPullAt = 0;
  let timersStarted = false;

  // ───────── config storage ─────────
  function loadCfg() {
    try {
      const raw = global.localStorage.getItem(CONFIG_KEY);
      if (!raw) return null;
      const c = JSON.parse(raw);
      if (c && c.url && c.anonKey && c.code) return c;
    } catch (e) { /* noop */ }
    return null;
  }
  function saveCfg(c) {
    try {
      if (c) global.localStorage.setItem(CONFIG_KEY, JSON.stringify(c));
      else global.localStorage.removeItem(CONFIG_KEY);
    } catch (e) { /* noop */ }
  }
  function normalizeUrl(u) {
    let s = String(u || '').trim();
    if (!s) return '';
    if (!/^https?:\/\//i.test(s)) s = 'https://' + s;
    s = s.replace(/\/+$/, '');
    s = s.replace(/\/rest\/v1$/i, '');
    return s;
  }
  function apiHeaders() {
    const h = { apikey: cfg.anonKey, 'Content-Type': 'application/json' };
    if (/^eyJ/.test(cfg.anonKey)) h.Authorization = 'Bearer ' + cfg.anonKey; // JWT 형식 anon key
    return h;
  }
  async function deriveRowId(code) {
    const input = 'time-planner:' + String(code || '').trim();
    try {
      if (global.crypto && global.crypto.subtle) {
        const buf = await global.crypto.subtle.digest('SHA-256', new TextEncoder().encode(input));
        const hex = Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, '0')).join('');
        return 'tp_' + hex.slice(0, 48);
      }
    } catch (e) { /* fall through */ }
    // non-secure context fallback (djb2)
    let h = 5381;
    for (let i = 0; i < input.length; i++) h = ((h << 5) + h + input.charCodeAt(i)) >>> 0;
    return 'tp_' + h.toString(16) + '_' + input.length;
  }
  async function shortText(res) {
    try { const t = await res.text(); return String(t || '').slice(0, 140); } catch (e) { return ''; }
  }
  function setStatus(patch) {
    status = Object.assign({}, status, patch);
    if (hooks && hooks.onStatus) { try { hooks.onStatus(status); } catch (e) { /* noop */ } }
  }

  // ───────── core sync ─────────
  async function runSync(reason) {
    if (!cfg || !rowId) return status;
    if (running) {
      queuedReason = reason || 'queued';
      return status;
    }
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      setStatus({ mode: 'offline', error: null });
      return status;
    }
    running = true;
    setStatus({ mode: 'syncing', error: null });
    const base = normalizeUrl(cfg.url);
    const tableUrl = base + '/rest/v1/' + TABLE;
    try {
      const local = hooks.getState();
      const sig = hooks.contentSig || (s => JSON.stringify(s));
      const q = tableUrl + '?id=eq.' + encodeURIComponent(rowId) + '&select=id,state,updated_at';
      const res = await fetch(q, { method: 'GET', headers: apiHeaders(), cache: 'no-store' });
      if (!res.ok) throw new Error('원격 읽기 실패 (' + res.status + ') ' + (await shortText(res)));
      let rows = await res.json();
      if (!Array.isArray(rows)) rows = rows ? [rows] : [];
      const remoteRow = rows[0] || null;
      let remoteState = null;
      if (remoteRow && remoteRow.state) {
        remoteState = typeof remoteRow.state === 'string' ? JSON.parse(remoteRow.state) : remoteRow.state;
      }
      const merged = remoteState ? hooks.mergeStates(local, remoteState) : local;
      const localChanged = sig(merged) !== sig(local);
      if (localChanged) hooks.applyState(merged);
      const remoteChanged = !remoteState || sig(merged) !== sig(remoteState);
      if (remoteChanged) {
        const body = JSON.stringify([{ id: rowId, state: merged, updated_at: new Date().toISOString() }]);
        const pr = await fetch(tableUrl + '?on_conflict=id', {
          method: 'POST',
          headers: Object.assign(apiHeaders(), { Prefer: 'resolution=merge-duplicates,return=minimal' }),
          body
        });
        if (!pr.ok) throw new Error('원격 저장 실패 (' + pr.status + ') ' + (await shortText(pr)));
      }
      const now = Date.now();
      lastPullAt = now;
      cfg.lastSyncAt = now;
      saveCfg(cfg);
      setStatus({ mode: 'connected', lastSyncAt: now, error: null });
    } catch (err) {
      setStatus({ mode: 'error', error: String((err && err.message) || err) });
    } finally {
      running = false;
      if (queuedReason) {
        const r = queuedReason;
        queuedReason = null;
        if (r === 'push') schedulePush(400);
        else if (r === 'poll' || r === 'manual') setTimeout(() => runSync(r), 200);
      }
    }
    return status;
  }

  function schedulePush(ms) {
    if (!cfg) return;
    clearTimeout(pushTimer);
    pushTimer = setTimeout(() => { pushTimer = null; runSync('push'); }, ms == null ? 1200 : ms);
  }
  function notifyChange() {
    if (!cfg || !rowId) return;
    schedulePush(1200);
  }
  function startTimers() {
    if (timersStarted) return;
    timersStarted = true;
    clearInterval(pollTimer);
    pollTimer = setInterval(() => {
      if (!cfg) return;
      if (global.document && global.document.visibilityState === 'hidden') return;
      runSync('poll');
    }, POLL_MS);
    if (global.document) {
      global.document.addEventListener('visibilitychange', () => {
        if (!cfg) return;
        if (global.document.visibilityState === 'visible' && Date.now() - lastPullAt > 12000) runSync('poll');
      });
    }
    global.addEventListener('online', () => { if (cfg) runSync('online'); });
    global.addEventListener('offline', () => { if (cfg) setStatus({ mode: 'offline' }); });
  }

  // ───────── public API ─────────
  function init(opts) {
    hooks = opts || {};
    cfg = loadCfg();
    if (cfg) {
      setStatus({ mode: 'connected', lastSyncAt: cfg.lastSyncAt || null, error: null });
      deriveRowId(cfg.code).then(id => {
        rowId = id;
        startTimers();
        runSync('init');
      });
    } else {
      status = { mode: 'local', lastSyncAt: null, error: null };
      if (hooks.onStatus) { try { hooks.onStatus(status); } catch (e) { /* noop */ } }
    }
  }

  async function setup(nextCfg) {
    const url = normalizeUrl(nextCfg && nextCfg.url);
    const anonKey = String((nextCfg && nextCfg.anonKey) || '').trim();
    const code = String((nextCfg && nextCfg.code) || '').trim();
    if (!url) throw new Error('Project URL을 입력해 주세요');
    if (!anonKey) throw new Error('Anon Key를 입력해 주세요');
    if (code.length < 4) throw new Error('동기화 코드를 4자 이상 입력해 주세요');
    const id = await deriveRowId(code);
    cfg = { url, anonKey, code, lastSyncAt: 0 };
    rowId = id;
    saveCfg(cfg);
    startTimers();
    setStatus({ mode: 'syncing', error: null });
    return runSync('connect');
  }

  function disconnect() {
    clearTimeout(pushTimer);
    clearInterval(pollTimer);
    pushTimer = null;
    pollTimer = null;
    timersStarted = false;
    cfg = null;
    rowId = null;
    queuedReason = null;
    saveCfg(null);
    setStatus({ mode: 'local', lastSyncAt: null, error: null });
  }

  function syncNow() {
    if (!cfg || !rowId) return Promise.resolve(status);
    return runSync('manual');
  }

  global.TimePlannerSync = {
    init,
    setup,
    disconnect,
    syncNow,
    notifyChange,
    getConfig: () => (cfg ? { url: cfg.url, anonKey: cfg.anonKey, code: cfg.code } : null),
    getStatus: () => Object.assign({}, status),
    isConfigured: () => !!(cfg && rowId),
    deriveRowId
  };
})(typeof window !== 'undefined' ? window : globalThis);
