# 소크라테스 포털 데이터 모델 (Luanti 연결 1단계)

> 2026-12-17 · 코드 읽기만 하고 정리함(앱 파일은 고치지 않음). 기준: socratic-portal 커밋 `29793e6`
> 목적: 게임(Luanti)에서 받은 응답을 교사 리포트(#R, `apps/question-report`)에 넣기 위한 '응답 1건' 모양 정하기

## 1. 지금 구조 한 줄 요약

- **서버 없음.** 7개 앱이 모두 각 브라우저의 `localStorage`에만 저장한다.
- 교사 리포트는 두 길로 자료를 모은다.
  1. **같은 기기의 localStorage** — 교사 기기에서 직접 연 앱 기록(서클 보드·투표판 같은 교사 화면 앱이 주로 해당)
  2. **붙여 넣기** — 학생이 앱에서 복사한 줄을 교사가 리포트에 붙여 넣음(`parsePaste`, 리포트 539행)
- 즉 학생 기기 기록은 지금도 **"텍스트 줄"로만** 리포트에 들어온다. → 게임 응답도 이 줄 형식으로 맞추면 리포트를 거의 고치지 않고 붙일 수 있다.

## 2. 앱별 저장 키와 모양

| 차시 | 앱(폴더) | localStorage 키 | 저장 모양(핵심만) | 리포트가 읽는 것 |
|---|---|---|---|---|
| 1 | 질문 폭풍 `question-storm` | `question-storm-v1` | `{name, focus, qs:[{t}], example?}` | **질문 개수만**(`s.storm`). 문장은 안 읽음 |
| 2 | 질문 분류 카드 `question-sort` | `question-sort-v1` | `{name, quiz:{}, mine:[{t, oc:"open"/"closed", k:유형}], flip}` · 폭풍 기록을 불러와 시작 | 유형(k)이 붙은 질문 |
| 3 | 질문 사다리 코치 `question-coach` | `question-coach-v1` | `{name, topic, steps:[{q, type, pick}]}` · 워크시트로 발문 보내기 | 각 층 질문 + 사다리 경로(trail) |
| 4 | 질문 투표판 `question-vote` (교사 화면) | `question-vote-v1` | `{topic, mode, people, reveal, cards:[{id, votes, from:[이름], …}]}` | 이름별 투표 참여 수 |
| 5 | 아테네 시민 챌린지 `athens-citizen` | `athens-citizen-v1` | `{name, turns:[{q, type, reply}]}` · 코치 기록 읽음 | 각 질문 + 유형 |
| 6 | 소크라테스 서클 `socratic-circle` (교사 화면) | `socratic-circle-v1` | `{topic, students:[{id,name}], inner, outer, round, log:[{sid,type,round,t,q?}], votes:{pre,post}, inbox:[{name,type,q,trail,used}]}` | 발언 수·유형, 확신도 전후, 받은 질문 |
| 7 | 질문 만들기 워크시트 `question-worksheet` | `qmake-draft-v1` | `{_rung, name, source, prompt, e1, c_len, c_src, c_word, c_etc, …}` (화면의 `data-k` 칸 그대로) | 발문·층·채운 칸 수 |
| 기록 | 질문 성장 리포트 `question-report` | `question-report-v1` | `{pasted:[…], storms:{이름:개수}, checks:{pre,post}, notes}` | — |
| 교사 메뉴 | 포털 `index.html` | `socratic-portal-teacher-v1` | 수업 준비 체크 | — |

- 앱에 `example`/`sample` 표시가 있으면 예시 화면이라 저장·집계에서 뺀다.
- 학생 구분은 **이름 문자열 하나뿐**(`name`). 모둠·번호 칸은 없다. `"이름없음"`은 리포트가 버린다.

## 3. 질문 유형과 사다리 층 (공통 코드)

| 키 | 이름 | 층 |
|---|---|---|
| `clar` | 🔍 명료화 | 1층 사실 확인 |
| `evid` | 📎 이유·증거 | 2층 연결·설명 |
| `assm` | 🧱 가정 | 2층 |
| `view` | 👓 관점 | 3층 전이·주장 |
| `cons` | 🌊 결과 | 3층 |
| `meta` | ❓ 질문의 질문 | 3층 |

리포트는 유형 키가 위 6개 중 하나가 아니면 그 질문을 **버린다**(`addQ`에서 `T[type]` 확인).

## 4. 리포트가 받아 주는 텍스트 형식 (지금 있는 것)

```
⟦질문⟧ 이름 | 유형키 | 질문 문장 | 경로(clar>evid>cons) | 앱키
성찰: 한 줄 성찰            ← 바로 위 ⟦질문⟧ 학생에게 붙음

이름: 민수                   ← 질문 폭풍 목록(개수만 셈)
초점: 거짓말은 나쁘다…
1. 첫 질문
2. 둘째 질문
```

- 앱키: `storm` `sort` `coach` `vote` `athens` `circle` `ws` (없으면 `paste`)
- 같은 이름+같은 질문은 한 번만 들어감(중복 제거)
- 질문 문장 안에 `|`가 있으면 깨짐 → 게임 쪽에서 `|`를 다른 글자로 바꿔야 함

## 5. 정한 것: 응답 1건 JSON (브리지 저장 단위)

```json
{
  "source": "luanti",
  "lesson": 1,
  "app": "storm",
  "student": "1모둠-민수",
  "group": 1,
  "type": null,
  "text": "왜 아테네 사람들은 소크라테스를 싫어했을까?",
  "trail": [],
  "meta": {"pillar": 1, "player": "minsu01"},
  "ts": "2026-12-20T10:12:00+09:00"
}
```

| 필드 | 필수 | 설명 |
|---|---|---|
| `source` | ○ | `luanti` / `web` |
| `lesson` | ○ | 1~7 |
| `app` | ○ | 위 앱키. 차시↔앱키: 1 storm · 2 sort · 3 coach · 4 vote · 5 athens · 6 circle · 7 ws |
| `student` | ○ | 리포트의 학생 이름과 **글자까지 같아야** 한 사람으로 묶임 |
| `group` | – | 모둠 번호(지금 포털에는 없는 칸, 리포트 필터용으로 새로 씀) |
| `type` | 2·3·5차시 ○ | 유형키 6개 중 하나. 1차시(폭풍)는 `null` |
| `text` | ○ | 질문(또는 주장·성찰) 문장 |
| `trail` | – | 사다리 경로. 3차시만 |
| `meta` | – | 게임 정보(기둥 번호, 게임 계정명 등) |
| `ts` | ○ | 서버가 받은 시각(브리지가 채움) |

계획서 초안 JSON에서 `type`·`trail` 두 칸을 더했다(리포트가 유형 없는 질문을 버리기 때문).

### 리포트로 넘기는 방법 (4단계 제안)

브리지에 `GET /api/answers.txt?lesson=&source=` 를 두고(구현됨) **위 4절 텍스트 형식으로** 내보내면, 리포트는 "서버에서 불러오기" 버튼 하나만 추가해 기존 `parsePaste()`에 그대로 넣을 수 있다. 앱 7개와 리포트 집계 코드는 그대로 둔다.

- 1차시(폭풍) → `이름:` + 번호 목록 블록(개수 집계)
- 2·3·5차시 → `⟦질문⟧` 줄 (앱키 `sort`/`coach`/`athens`)
- **한 주소로 묶음(4단계 결정·완료):** 리포트의 보안 정책 `connect-src 'self'` 때문에 브리지가 포털 파일도 함께 내보낸다(포트 8090 하나, `/api`는 같은 주소). 앱 보안 정책은 그대로 둠. 포털의 `bridge.js`는 `/api/health`가 `socratic-bridge`로 답할 때만 켜지므로 GitHub Pages 판은 지금처럼 동작한다.
- 7차시 → 지금 리포트는 워크시트를 이 기기 저장소에서만 읽고 텍스트 형식이 없음 → **새 줄 형식이 필요**(8단계에서 정함)

## 6. 이번에 알게 된 주의점

1. **1차시 질문 문장이 리포트에 안 보인다.** 리포트는 폭풍 질문을 개수로만 센다. MVP 완료 기준("교사 리포트에 2건")을 '질문 개수 2'로 볼지, 리포트에 폭풍 문장 목록을 새로 보여 줄지 정해야 한다.
2. **이름이 유일한 열쇠.** 게임 계정명(영문)과 포털 이름(한글)이 다르면 다른 학생이 된다. **결정(12-17): `모둠-이름` 그대로**(예: `1모둠-민수`). 모드는 처음 접속 때 이 이름을 한 번 입력받아 `mod_storage`에 저장하고, `group`은 이름 앞 숫자에서 뽑는다. 학생은 웹 앱에도 같은 글자로 입력해야 한다(띄어쓰기 포함).
3. **모둠 정보가 포털에 없다.** `group`은 브리지·게임에서만 쓰고, 리포트 필터는 4단계에서 새로 만든다.
4. GitHub Pages 판은 지금처럼 브리지 없이 동작해야 하므로 리포트의 "서버에서 불러오기"는 브리지 주소가 응답할 때만 보이게 한다.
