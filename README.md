# 🖤 두들 플래너 (Doodle Planner) v2.1.0

**블랙 앤 화이트(Black & White) 두들 플래너 스타일의 시간 기록 다이어리 PWA**입니다.
캘린더(월간·연간·주간·일간) · 행동 & 습관(오늘의 행동 · 성공·실패 표 · 행동 트래커) · 타임박스(Plan vs Actual) · 시간 레포트 · 목표 관리까지 10가지 핵심 화면을 담았어요.
아이폰 · 아이패드 · 데스크톱(크롬/사파리)에서 반응형으로 동작하고, 홈 화면에 추가하면 오프라인에서도 앱처럼 쓸 수 있습니다.

- 라이브: **https://yesnoservices.github.io/time-planner/**
- v1(시간가치 플래너)의 시급·금액 환산 기능은 완전히 제거하고, 순수 시간/비율/밸런스 기록에 집중했습니다.

---

## 1. 바로 열어 보기

```bash
cd time-planner
python3 -m http.server 8080
# 브라우저에서 http://localhost:8080 접속
```

- `https://` 또는 `localhost`에서만 서비스 워커(PWA 오프라인 캐시)가 등록됩니다.
- 파일을 더블클릭(`file://`)해도 화면 · 기록 · 로컬 저장은 그대로 동작합니다. (서비스 워커만 꺼짐)

## 2. 파일 구성

| 파일 | 역할 |
| --- | --- |
| `index.html` | 앱 셸(헤더 · 뷰 컨테이너 · 하단 탭바 · 모달/토스트 루트 · 폰트 로드) |
| `styles.css` | 블랙 앤 화이트 디자인 토큰(라이트/다크 · 흑백 8단계 톤 · 폰트 스택) · 반응형 레이아웃 |
| `app.js` | 상태 관리 · 계산 · 렌더링 · 드래그 타임라인 · 이벤트 (바닐라 JS, 빌드 도구 없음) |
| `sync.js` | Supabase 클라우드 동기화 어댑터 (미설정 시 로컬 모드로 조용히 동작) |
| `manifest.json` | PWA 매니페스트 (이름 · 아이콘 · standalone · 바로가기) |
| `sw.js` | 서비스 워커 — 앱 셸 오프라인 캐시 (`time-planner-shell-v2.1.0`) |
| `icons/icon.svg`, `maskable.svg` | 앱 아이콘 원본 SVG (풀블리드 딥 블랙 + 화이트 플래너 심볼) |
| `icons/icon-192.png`, `icon-512.png`, `maskable-512.png`, `apple-touch-icon.png`, `favicon-32.png`, `favicon-16.png` | 생성된 PNG 아이콘 (안쪽 원형 프레임 없음) |
| `icons/favicon.svg` | 파비콘 |
| `verify/` | 자동 검증 스위트 · 로그 · 스크린샷 · `TEST_REPORT.md` (배포에는 포함하지 않음) |

## 3. 10가지 핵심 화면

화면은 해시 라우트로 이동합니다: `#calendar/month` · `#calendar/year` · `#calendar/week` · `#calendar/day` · `#actions/today` · `#actions/table` · `#actions/tracker` · `#timebox` · `#report` · `#goals` · `#settings`

### ① 캘린더 — 월간 / 연간 / 주간 / 일간 (상단 세그먼트 탭으로 전환)
- **월간**: 월별 달력 그리드. 날짜마다 할 일/기록 요약(✓ 완료 표시), 타임블록 카테고리 점, **사진 썸네일**을 보여줘요. 날짜를 누르면 그 날의 일간 보기로 이동합니다. `◀ 오늘 ▶`로 달을 옮겨요.
- **연간**: 좌측에 `JAN` ~ `DEC` 12개월이 세로로 고정(`position: sticky; left: 0`)되고, 우측에는 1~31일 날짜 셀이 가로로 이어져 좌우로 스크롤해요. 각 셀 우측 상단에 날짜 숫자, 안에는 대표 사진 썸네일과 체크/메모 요약(✓·메모·+N)이 표시됩니다. 그 달에 없는 날짜(2월 29~31일, 4월 31일 등)는 연한 비활성 칸이에요. 오늘 셀은 강조되고, 셀을 누르면 일간으로, 월 이름을 누르면 월간으로 이동해요. 상단에 `< 2026 >` 연도 이동 · `오늘` · `월간 보기` 버튼이 있어요.
- **주간**: 월~일 7개 요일이 상단에 가로로 나열되고 각 요일의 계획과 기록이 그 아래로 세로로 이어지는 7열 세로형 컬럼 뷰예요. 좁은 화면에서는 7열 그리드 컨테이너 내부만 가로 스크롤되고(오늘이 있는 주는 오늘 컬럼이 가운데로 자동 정렬), 7열 세로 구조는 그대로 유지됩니다. 상단에 손글씨 월 타이틀(`DECEMBER 2026`) · 주 범위 · `< 오늘 >` 네비게이션. 각 컬럼은 요일·날짜 헤더 → 계획 메모 박스(할 일/메모 요약 + `＋ 추가`) → 타임블록(계획/실행, `09:00–11:00` 시간순)과 행동 기록(✓/△) 순서로 이어져요.
- **일간**: 좌측은 06:00~24:00 시간대별 체크/메모 리스트(시간 미지정 메모 행 포함), 우측은 06:00~24:00 타임라인 블록이에요. 시간대의 `＋`로 기록을 추가하고, 타임라인은 빈 곳 클릭(30분 슬롯) 또는 드래그로 새 블록을 만들 수 있어요. 블록을 끌어 옮기고, 아래 손잡이로 길이를 조절하고, 클릭해서 수정/삭제합니다.

### ② 행동 & 습관 — 오늘의 행동 / 성공·실패 표 / 행동 트래커
- **오늘의 행동**: 상단 원형 달성률 게이지(`N%`, 완료/전체)와 오늘의 행동 체크리스트. 하위 항목이 있는 행동은 일부만 체크하면 ‘보통(partial)’으로 계산되고, 모두 체크하면 완료가 돼요. 행동 추가/수정/삭제(하위 항목은 한 줄에 하나씩 입력).
- **성공·실패 표**: 행동별 월~일 주간 표. 요일 칸을 누르면 `미기록 → O(성공) → △(보통) → X(실패)` 순서로 순환하고, 주간 성공 수가 자동으로 집계돼요. `◀ 범위 ▶`로 주를 이동합니다.
- **행동 트래커**: 행동 × 1~31일 흑백 스퀘어 매트릭스. 완료는 블랙 사각형, 보통은 회색, 미기록/실패는 빈 칸이에요. 칸을 눌러 완료를 바로 토글할 수 있어요.

### ③ 타임박스 뷰 (Plan vs Actual)
- 상단 날짜(이동 `◀ 오늘 ▶`)와 계획/실행 전체 시간 요약.
- 좌측 **계획(Plan)** 점선 타임블록 vs 우측 **실행(Actual)** 실선 타임블록 — 00:00~24:00 2단 시간표.
- 빈 곳 클릭(30분 기본) · 드래그로 시간 범위 선택 → 블록 추가, 블록 드래그로 이동, 아래 손잡이로 리사이즈, 클릭으로 제목 · 구분(계획/실행) · 시간(15분 단위) · 카테고리 수정, 삭제(실행취소 토스트).

### ④ 시간 레포트
- 주간(월~일) / 월간 전환, 이전·다음 기간 이동, 오늘 버튼. **실행(Actual) 타임블록**을 기준으로 계산합니다.
- 총 기록 시간 · 기록 블록 수 · 기록한 날 · 하루 평균.
- **카테고리별 시간 도넛 차트**(흑백 8단계 톤) + 카테고리별 시간·비율 리스트와 비율 바.
- **시간대별 집중 분포**: 0~23시 24개 막대와 가장 집중한 시간 안내.
- **육각 레이더 밸런스 차트**: 일·작업 / 성장·배움 / 건강·운동 / 관계·소통 / 휴식·회복 / 정리·생활 6개 영역의 균형.
- **전체 기록 키워드 검색**: 기간과 상관없이 타임블록(제목·카테고리)과 기록(제목·메모)을 검색하고, 결과를 누르면 해당 날짜의 타임박스/일간으로 이동합니다.

### ⑤ 목표 관리
- 목표 카드: 제목 · 기간(`YYYY.MM.DD ~ YYYY.MM.DD`) · D-day/완료 배지 · 큰 진행률(`0~100%`) · 진행률 바.
- **세부 마일스톤 체크리스트**: 추가(카드 안 입력칸) · 체크 · 삭제. 체크할 때마다 진행률이 자동 재계산(`완료 수 / 전체 × 100`)되고, **슬라이더**로 직접 조정할 수도 있어요.
- 목표 추가/수정/삭제, 전체 / 진행 중 / 완료 필터.

## 4. 블랙 앤 화이트 디자인 & 앱 아이콘

- 화이트(`#FFFFFF`) / 라이트 오프화이트(`#F4F4F2`) 바탕에 선명한 블랙(`#111111`) 타이포그래피, `#E5E5E5` 1px 보더, **블랙 pill 활성 버튼**.
- 카테고리 색 대신 **흑백 8단계 톤**(`--sh0` 가장 진한 블랙 → `--sh7` 가장 옅은 그레이)을 사용해 도넛 차트 · 타임블록 왼쪽 포인트 바 · 월간 점에 적용했습니다. 타임블록은 옅은 그레이 배경 + 셰이드 포인트로 가독성을 지켜요.
- 다크 모드는 같은 흑백 톤의 반전(배경 `#0B0B0B`, 잉크 `#F5F5F5`, 톤 반전)입니다.
- 앱 아이콘은 **풀블리드 딥 블랙(`#0E0E0E`) 배경 + 화이트 플래너 페이지 + 블랙 체크 심볼**, 안쪽 원형 프레임 없이 사각 영역을 꽉 채운 구도이며 작은 크기에서도 심볼이 또렷합니다. `maskable-512.png`는 같은 디자인을 중앙 안전 영역(80%) 안에 배치했습니다.

## 5. 폰트 & 테마 (설정 화면)

- 모드: **라이트 / 다크 / 시스템** (헤더의 달 아이콘으로 빠르게 전환)
- 폰트 5종: **프리텐다드(기본) · 노토 산스 KR · 노토 세리프 KR · 개구 손글씨(Gaegu) · 나눔 펜 스크립트** — Google Fonts + jsDelivr Pretendard, 오프라인 시 시스템 폰트로 대체.
- 손글씨 폰트를 고르면 앱 전체가 손글씨로 바뀌고, 기본 폰트에서도 월 타이틀(`DECEMBER`) · 날짜 · 메모(`--font-hand: Gaegu`)가 두들 감성 손글씨로 표시됩니다.
- 카테고리 관리: 이름 · 영역(레이더 6축) · 흑백 톤(스와치 클릭으로 순환) · 추가/삭제(쓰던 블록은 첫 카테고리로 이동).

## 6. 사진 첨부 (로컬 이미지)

- 기록(할 일/메모) 모달에서 `사진 선택` → 브라우저에서 바로 **최대 560px JPEG(품질 0.72)로 압축**해 `state.photos`에 저장(data URL)하고 기록에 연결합니다.
- 월간 셀 · 연간 날 셀(대표 사진) · 주간 컬럼 · 일간 목록에 썸네일로 미리보기가 표시되고, JSON 백업/클라우드 동기화에도 함께 포함됩니다.
- 브라우저 `localStorage`(약 5MB) 한도를 아끼기 위해 압축하며, 공간이 부족하면 안내 토스트를 띄웁니다.

## 7. PWA · 백업 · 클라우드 동기화

- `manifest.json` + `sw.js`(`time-planner-shell-v2.1.0`)로 앱 셸 14개 파일을 오프라인 캐시. 홈 화면에 추가하면 standalone 앱으로 열려요.
- 모든 데이터는 `localStorage`의 `time-planner-state-v2`에 즉시 저장.
- 설정 → **JSON 내보내기 / JSON 가져오기(덮어쓰기 확인 모달) / 전체 초기화**. 내보낸 파일에는 기록·타임블록·행동·목표·사진이 모두 들어 있고, v1 백업 파일도 자동으로 변환해 가져옵니다.
- v1(`time-planner-state-v1`) 데이터가 남아 있으면 첫 실행 시 v2로 조용히 이전합니다(기록 → 기록+타임블록, 할 일 → 기록, 습관 → 행동, 카테고리는 영역을 자동 추정).

### Supabase 클라우드 동기화 설정

1. Supabase 프로젝트 → **SQL Editor**에서 아래 SQL을 한 번 실행:

```sql
create table if not exists public.planner_state (
  id text primary key,
  state jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.planner_state enable row level security;

create policy "planner_state_anon_all"
  on public.planner_state for all
  to anon
  using (true) with check (true);
```

2. 앱 → 설정 → 클라우드 동기화에 **Project URL**(`https://xxxx.supabase.co`) · **Anon Key** · **동기화 코드**(기기끼리 같은 값, 4자 이상)를 넣고 **연결 및 동기화**.
3. 동작 방식
   - 동기화 코드 원문은 서버에 저장되지 않고, 기기에서 `SHA-256('time-planner:' + 코드)` 해시로 바꾼 행 ID(`tp_....`)만 저장됩니다.
   - **양방향 병합**: 컬렉션별 `updatedAt` 최신 항목 채택 + 삭제 `tombstones`(90일) · 행동 체크 로그 · 사진 · 설정(`settingsUpdatedAt`)까지 병합합니다.
   - **자동 동기화**: 로컬 변경 후 1.2초 디바운스 푸시 · 45초 폴링(탭이 보일 때만) · 탭 복귀/온라인 전환 시 동기화 · 수동 **지금 동기화**.
   - 연결 해제해도 이 기기의 데이터는 그대로 남습니다.
4. 보안 메모: 위 정책은 anon 키로 `planner_state` 행을 읽고 쓸 수 있게 합니다(개인용에 적합). 더 강한 보안이 필요하면 Supabase Auth 로그인과 사용자별 RLS 정책을 추가하세요.

## 8. 홈 화면에 추가

- **iPhone · iPad (Safari)**: 공유 → ‘홈 화면에 추가’
- **Android (Chrome)**: 메뉴(⋮) → ‘앱 설치’ / ‘홈 화면에 추가’
- **데스크톱 Chrome · Edge**: 주소창 오른쪽 설치 아이콘
- **Mac Safari**: 파일 → ‘Dock에 추가’

## 9. 데이터 구조 요약 (`time-planner-state-v2`)

```
{
  version: 2,
  settings: { theme: 'light'|'dark'|'system', font: 'pretendard'|'notosans'|'notoserif'|'gaegu'|'nanumpen' },
  categories: [{ id, name, area: 'work'|'learn'|'health'|'people'|'rest'|'life', shade: 0..7, createdAt, updatedAt }],
  entries:    [{ id, date, hour: 6..24|null, title, memo, done, photoId, createdAt, updatedAt }],       // 달력의 할 일·기록·메모
  blocks:     [{ id, date, kind: 'plan'|'actual', title, start, end, categoryId, createdAt, updatedAt }], // 타임박스/일간 타임라인
  actions:    [{ id, name, subitems: [{ id, text }], createdAt, updatedAt }],                             // 행동
  actionLogs: { 'YYYY-MM-DD|actionId': { status: 'done'|'partial'|'miss'|'', subs: { subId: true }, updatedAt } },
  goals:      [{ id, title, startDate, endDate, progress: 0..100, milestones: [{ id, text, done }], createdAt, updatedAt }],
  photos:     { photoId: { id, dataUrl, createdAt, updatedAt } },
  tombstones: { categories, entries, blocks, actions, goals, actionLogs, photos },
  updatedAt, settingsUpdatedAt, deviceId
}
```

## 10. 배포 메모

- 정적 사이트라서 GitHub Pages / Vercel / Netlify 등에 이 폴더를 그대로 올리면 됩니다. 라우팅은 해시(`#calendar/month` 등)만 쓰므로 별도 rewrite 설정이 필요 없어요.
- 배포처: `yesnoservices/time-planner` `main` 브랜치 → **https://yesnoservices.github.io/time-planner/**
- 앱을 수정해 배포할 때는 `sw.js`의 `CACHE_NAME` 버전을 올려 주세요.

## 11. 검증

`verify/tests/`의 Playwright(Python) 스위트(v1~v6)로 실제 Chromium 렌더링을 검증했습니다.

- **699 PASS / 0 FAIL** — 데스크톱(1440×950) · 아이패드(820×1180) · 모바일(390×844) × 10개 핵심 화면(+설정): 콘솔 에러 0건 · 페이지 가로 넘침 0px(연간/주간은 내부 스크롤 컨테이너만 스크롤) · 금액/시급 요소 0건
- 연간/주간 레이아웃 검증: 연간 = 좌측 고정(`sticky; left:0`) JAN~DEC 열 + 우측 1~31일 가로 스크롤(셀 365 + 없는 날짜 비활성 칸 7, 우측 상단 날짜 숫자, 사진·요약·점, 오늘 강조, 내부 스크롤 시 월 라벨 고정 확인) · 주간 = 월~일 상단 가로 나열 + 7열 세로형 컬럼(같은 상단 좌표·좌→우 순서, 계획 메모 박스 → 타임블록·행동 기록 세로 순서, 좁은 화면에서 7열 그리드 내부만 가로 스크롤·오늘 컬럼 자동 정렬)
- 조작 검증: 기록·사진 첨부·타임블록 드래그 생성/이동/리사이즈/실행취소, 행동 체크·성공/실패 순환·트래커, 타임박스, 레포트 계산(시드 직접 계산과 일치), 목표 진행률 자동/수동, 카테고리 관리, JSON 백업/복원/초기화, v1 이전
- PWA/동기화: 서비스 워커 `time-planner-shell-v2.1.0` 캐시 · 오프라인 새로고침 · Supabase 모의 서버로 연결/병합/자동 푸시/오류/해제
- 상세: [`verify/TEST_REPORT.md`](verify/TEST_REPORT.md) · 실행 로그 `verify/test-logs/` · 스크린샷 `verify/screenshots/` (51장 + 라이브 반영 확인 6장)

```bash
cd verify && python3 run_all.py
```
