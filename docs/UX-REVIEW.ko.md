# TAO Office 화면별 검수

[기존 화면 기록](https://github.com/mycyi1994-hash/TAO-OFFICE/blob/549ab05c80098158cf07a5f43f6199267fe025b5/docs/UX-REVIEW.ko.md)과 같은 시연 상황을 사용했습니다. 점수는 매기지 않았습니다. 데스크톱은 1440 × 900, 휴대폰은 390 × 844에서 Chromium으로 촬영했습니다.

## [01 팀 홈](screens/home.png)

문서를 열어야 검토 사유와 다음 행동을 판단할 수 있었습니다.

1. 검토 요청과 최근 업무에서 담당자, 제목, 시각의 열을 맞췄습니다. 공동 담당자도 함께 보입니다.  [Linear Inbox](https://linear.app/docs/inbox)
2. 행에서 Space로 본문을 펼치고 ↑↓로 옮겨 읽습니다. Esc로 닫고 제목을 눌러 결재로 갑니다.  [Linear Peek](https://linear.app/docs/peek)
3. 진행 중인 업무만 바로 골라 볼 수 있습니다.  [Linear Filters](https://linear.app/docs/filters)
4. 닫아 둔 업무가 있을 때만 이어쓰기 행이 나타납니다.  [ThinkUI](https://github.com/Dionisselami/thinkui)

## [02 직원 업무 공간](screens/profile.png)

목록에서 문서를 열고 돌아올 때마다 담당자와 대화 맥락을 다시 찾아야 했습니다.

1. 상태를 고르고 목록에서 문서를 바꾸면 옆에서 본문과 근거를 읽을 수 있습니다.  [Notion Views](https://www.notion.com/help/views-filters-and-sorts)
2. 최근 대화와 공동 담당자를 문서 옆에 뒀습니다. 공동 담당자 이름으로 업무 공간을 옮깁니다.  [Tower](https://www.moatai.io/product/tower-screen-01-agent-home-finance-2026-07-17.png)
3. 후속 업무에 현재 문서의 제목과 본문 앞부분을 넣습니다. 이전 초안이 있으면 그 내용을 보존합니다.  [Taste](https://github.com/Leonxlnx/taste-skill)

## [03 픽셀 오피스](screens/pixel-office.png)

좌석에서 사람을 바꿔도 검토 목록의 범위가 명확하지 않았습니다.

1. 팀 전체와 선택한 직원의 검토 대기를 전환합니다. 공동 담당도 포함하고 빈 목록에서 전체로 돌아갑니다.  [Linear Filters](https://linear.app/docs/filters)
2. 좌석별 미전송 초안을 필기 아이콘으로 표시합니다. 다른 자리에서 돌아오면 이어서 작성할 수 있습니다.  [MoatAI](https://www.moatai.io/)
3. 방향키로 실제 배치에서 가까운 자리로 이동하고 Enter로 선택합니다.  [WAI Grid](https://www.w3.org/WAI/ARIA/apg/patterns/grid/)
4. 배치 편집 중 직전 자리 교환을 되돌릴 수 있습니다.  [Voxyz](https://x.com/Voxyz_ai/status/2138356949754286327)

## [04 대화와 위임](screens/mobile-chat.png)

준비물 세 줄 중 하나만 다른 사람에게 맡기는 과정이 번거로웠습니다.

1. 구조화된 답변에서 지급 전 항목만 선택합니다. 선택 수를 표시하고 0개일 때 위임을 막습니다.  [ThinkUI](https://github.com/Dionisselami/thinkui)
2. 같은 화면에서 담당자를 고릅니다. 선택한 내용과 담당자가 수정 가능한 업무 창으로 넘어갑니다.  [Linear Slack](https://linear.app/docs/slack)
3. 체크 영역을 넓히고 입력창이 여러 줄로 커지게 했습니다. 한글 조합 도중 Enter로 전송되지 않습니다.  [UI UX Pro Max](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill)

## [05 팀 회의](screens/pixel-meeting.png)

발언 원문과 결정 사항, 실제 담당자와 기한을 따로 추적하기 어려웠습니다.

1. 인용할 발언을 메모에 담습니다. 메모와 대화 양쪽에서 인용을 해제할 수 있습니다.  [Notion Meeting Notes](https://www.notion.com/help/ai-meeting-notes)
2. 후속 업무에 담당자와 기한을 붙여 회의록에 남깁니다. 자동 발송이나 자동 배정은 없습니다.  [Google Docs](https://support.google.com/drive/answer/65129?hl=en)
3. 답변을 마친 실제 인원수를 표시합니다. 이전 발언을 읽는 동안 새 답변이 와도 읽는 위치를 유지합니다.  [Voxyz](https://x.com/Voxyz_ai/status/2138356949754286327)

## 검증 방법

단일 HTML은 체험 데이터만 담고 있습니다. [브라우저 검사 기록](../evidence/browser.txt)과 [실조회 증거](EVIDENCE.md)를 구분합니다. 외부 실조회가 확인된 경로는 SN19입니다. SN13, SN22, SN64, SN75는 모의 검증입니다. 입력 중인 초안은 현재 탭을 새로 고치기 전까지만 유지됩니다.

```sh
npm run offline
node tests/team-home.mjs
node tests/office-seats.mjs
npm run build
npm run preview
# 별도 터미널
APP_URL=http://127.0.0.1:3000/ npm run test:browser
```

## 참고한 자료와 적용 범위

- [MoatAI](https://www.moatai.io/)의 팀원 명부, 금융 담당자 홈, 관계도와 도면 보기를 살폈습니다. 직원과 연결된 문서를 읽는 구조를 택했습니다. 지식 그래프와 직급 진행 표시를 추가할 근거는 없었습니다.
- [Linear Inbox](https://linear.app/docs/inbox), [Peek](https://linear.app/docs/peek), [Filters](https://linear.app/docs/filters)와 Notion의 [보기](https://www.notion.com/help/views-filters-and-sorts), [할 일](https://www.notion.com/help/home-and-my-tasks)을 대조했습니다. 대기 목록은 한 줄에서 주체와 문서를 확인할 수 있게 정리하고 상세 내용은 선택 후에 보여 줍니다.
- [Mazi가 소개한 목록](https://x.com/maziinspo/status/2138274207863861461)과 직접 지정한 다섯 저장소의 중복을 합치면 12개입니다. 아래는 참고한 공개 가이드 및 예제입니다. 인증이 필요한 ThinkUI 화면 검색과 Animatix 라이브러리 코드는 사용하지 않았습니다.

| 자료 | 검토 결과 |
|---|---|
| [ThinkUI](https://github.com/Dionisselami/thinkui) | 빈 상태, 오류, 초안 복구와 선택을 검토했습니다. 공개된 anti-slop과 UI taste 지침도 참고했습니다. |
| [Animatix Skill](https://github.com/Dionisselami/animatix-skill) | [Tactile controls](https://animatix.dev/resources/tactile-controls)의 누름 피드백을 참고했습니다. 네이티브 컨트롤과 CSS로 동작을 구현했습니다. |
| [Taste](https://github.com/Leonxlnx/taste-skill) | 입력 옆에서 바뀌는 결과를 보게 했습니다. 큰 지표 카드와 중복 현황표를 피했습니다. |
| [Impeccable](https://github.com/pbakaus/impeccable) | 세로 정렬, 상태 기호, 저대비 텍스트, 숫자 폭과 터치 영역을 점검했습니다. |
| [Emil](https://github.com/emilkowalski/skills) | 키보드 이동, 짧은 전환과 동작 줄이기를 적용하고 break-ui 및 fix-layout-shift 관점에서 확인했습니다. |
| [UI UX Pro Max](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill) | 작은 화면의 조작 범위, 포커스, 체크박스의 레이블과 한글 입력을 검토했습니다. |
| [Frontend Design](https://github.com/anthropics/skills) | 제품의 개성을 직원 초상과 서울 오피스 도트 그림에 집중했습니다. 업무 내용은 산세리프로 읽습니다. |
| [Awesome Design MD](https://github.com/VoltAgent/awesome-design-md) | 컴포넌트의 타이포그래피와 간격을 대조했습니다. 타사 디자인 체계 전체를 이식하지 않았습니다. |
| [Hallmark](https://github.com/Nutlope/hallmark) | 맥락이 없는 설명 문구와 장식용 상태 표시를 줄였습니다. |
| [Logo Design](https://github.com/kaankiziltug/logo-design-skill) | 축소한 크기에서 두 기존 로고가 구분되는지 검토했습니다. 로고는 유지했습니다. |
| [Dimensional Drawing](https://github.com/enesozturk/dimensional-drawing) | 픽셀 좌석의 깊이와 이름표 위치를 검토했습니다. 회전하는 도면과 3D 장식은 제외했습니다. |
| [GSAP](https://github.com/greensock/gsap-skills) | 성능 관련 가이드를 검토했습니다. 단순 피드백은 CSS로 충분해 새 런타임 의존성은 추가하지 않았습니다. |

### [Voxyz의 20개 사례](https://x.com/Voxyz_ai/status/2138356949754286327)

아래 표는 양쪽 제품에서 선택한 방법과 생략한 이유를 함께 남깁니다. 기존에 있던 기능은 유지로 구분했습니다.

| 사례 | 판단 |
|---|---|
| 01 낙관적 갱신, 03 되돌리기 | 로컬 선택과 자리 이동만 즉시 반영합니다. 직전 자리 교환을 되돌릴 수 있습니다. 승인이나 체인 조회는 성공을 미리 표시하지 않습니다. |
| 02 선택 즉시 업로드 | 문서 업로드가 없는 화면이라 적용하지 않았습니다. |
| 04 로딩 뼈대, 05 이전 결과 유지 | BANNS는 이미 있는 수치를 남기고 요청 상태를 구분합니다. 즉시 읽는 로컬 목록에 가짜 로딩을 넣지 않았습니다. |
| 06 가리킬 때 미리 가져오기, 10 다음 항목 선조회 | 문서와 미리보기는 이미 기기에 있습니다. 외부 조회와 유료 요청은 사용자가 실행합니다. |
| 07 누름 상태 | 좌석 선택, 체크박스와 행의 즉각적인 피드백을 유지하거나 보강했습니다. |
| 08 응답 스트리밍, 09 작업 단계, 16 남은 시간 | TAO에서 실제 발언 완료 수를 표시합니다. 모의 타이핑과 임의의 남은 시간은 생략했습니다. |
| 11 저해상도 이미지 전환, 18 레이아웃 이동 방지 | 초상과 도트 장면의 크기는 먼저 정합니다. 도트가 흐려지는 확대 효과는 제외했습니다. |
| 12 실시간 검색, 19 명령 팔레트 | 기존 Ctrl/⌘ K 검색의 한글 조합과 방향키를 재검사하고 문서 이동과 사이드바 단축키를 추가했습니다. |
| 13 이동 대기, 15 지연 로드 | 기존 오피스 지연 로딩과 안내를 유지합니다. 짧은 전환에 추가 대기 화면은 넣지 않았습니다. |
| 14 가상 목록 | 10명 규모의 명부는 모두 탐색 가능하게 둡니다. |
| 17 백그라운드 작업 | 저장, 결재, 송신을 자동으로 시작하지 않습니다. |
| 20 화면 전환 | 짧은 상태 전환만 사용합니다. 동작 줄이기 설정을 따릅니다. |
