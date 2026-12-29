# Visual Problem-Solving Frameworks (Obsidian 플러그인)

[English](README.md) | [日本語](README.ja.md) | [简体中文](README.zh-CN.md) | [繁體中文](README.zh-TW.md) | 한국어

> 이 문서는 AI가 영어판을 번역한 것으로, 아직 사람이 검토하지 않았습니다. 잘못된 곳이 있으면 Issue나 Pull Request로 알려 주세요. 내용은 [영어판](README.md)을 기준으로 합니다.

글머리 기호 목록을 노트 안에서 바로 다이어그램으로 바꿔 주는 Obsidian 플러그인입니다. 목록 항목에 `#diagram/issue-tree` 같은 태그를 붙이면 Issue tree(이슈 트리), KPI tree, Fishbone(피시본 다이어그램), 2×2 매트릭스, 포지셔닝 맵, 벤 다이어그램, Canvas(캔버스, 비즈니스 모델 캔버스 등), Stages(단계 다이어그램), Funnel(퍼널), Cycle(순환도), Pyramid(피라미드), Concentric circles(동심원) 또는 Concept map(개념도, 인과 루프 다이어그램도 그릴 수 있음)이 됩니다.

다이어그램의 항목은 클릭하고 입력해서 편집할 수 있고, 편집할 때마다 원래 목록에 다시 기록됩니다. 목록이 언제나 유일한 기준입니다. 노트에는 그 밖의 것이 저장되지 않으므로, 플러그인이 없어도 노트는 평범한 목록으로 읽힙니다.

![목록을 입력하면 옆에 다이어그램이 그려지고, 다이어그램에서 항목을 추가하면 목록에도 줄이 늘어납니다](https://raw.githubusercontent.com/otakumesi/obsidian-visual-problem-solving-frameworks/main/docs/images/demo.gif)

데스크톱과 모바일에서 동작합니다(Obsidian 1.13 이상). [커뮤니티 플러그인 목록](https://community.obsidian.md/plugins/visual-problem-solving-frameworks)에서 설치하거나, Obsidian의 설정 → 커뮤니티 플러그인 → 탐색에서 "Visual Problem-Solving Frameworks"를 검색하세요.

## 다이어그램 종류

### 분해하기

**Issue tree**: 질문을 부분으로 나눕니다. `(+)`는 근거, `(-)`는 반론을 나타내며, 아직 아무도 답하지 않은 반론은 다이어그램 위에 나열됩니다

```
- Launch in Japan? #diagram/issue-tree
  - (+) Strong demand in user surveys
    - (-) The sample was small
      - (-) A larger study agreed
  - (+) A local partner is ready
  - (-) Localization costs are high
  - (-) Strict data rules
    - (-) We already meet them
```

![Issue tree](https://raw.githubusercontent.com/otakumesi/obsidian-visual-problem-solving-frameworks/main/docs/images/issue-tree.png)

**KPI tree**: 하위 항목으로 상위 항목을 계산합니다. `[×]`는 곱하고 `[+]`는 더합니다

```
- Revenue [×] #diagram/kpi-tree
  - Customers [+]
    - New [×]
      - Visits [6,000]
      - Conversion rate [2%]
    - Returning [380]
  - Average order value [3,000]
```

![KPI tree](https://raw.githubusercontent.com/otakumesi/obsidian-visual-problem-solving-frameworks/main/docs/images/kpi-tree.png)

**Fishbone(피시본 다이어그램)**

```
- Late deliveries #diagram/fishbone
  - People
    - New drivers
      - Short training
  - Process
    - Manual route planning
  - Equipment
    - Old trucks
  - Environment
    - Traffic at peak hours
```

![Fishbone](https://raw.githubusercontent.com/otakumesi/obsidian-visual-problem-solving-frameworks/main/docs/images/fishbone.png)

### 비교하고 배치하기

**2×2 매트릭스**(아이젠하워 매트릭스)

```
- This week #diagram/matrix
  - x: Urgent → Not urgent
  - y: Important → Not important
  - Do
    - Fix the payment bug
    - Reply to the investor
  - Schedule
    - Plan the Q3 roadmap
    - Write the hiring guide
  - Delegate
    - Book the venue
  - Delete
    - Reformat old slides
```

![2×2 matrix](https://raw.githubusercontent.com/otakumesi/obsidian-visual-problem-solving-frameworks/main/docs/images/matrix.png)

**포지셔닝 맵**을 BCG 매트릭스(성장–점유율 매트릭스, PPM)로 그린 예: 각 점은 `이름 [x, y]`로 쓰고, 세 번째 숫자는 원의 크기를 정합니다

```
- Product portfolio #diagram/positioning
  - x: Relative market share high → low [2, 0]
  - y: Market growth % low → high [0, 20]
  - Stars
  - Question marks
  - Cash cows
  - Dogs
  - Product A [1.5, 15, 300]
  - Product B [0.4, 12, 80]
  - Product C [1.2, 4, 500]
  - Product D [0.5, 6, 60]
```

![Positioning map](https://raw.githubusercontent.com/otakumesi/obsidian-visual-problem-solving-frameworks/main/docs/images/positioning.png)

**벤 다이어그램**으로 두 선택지를 비교한 예: 두 집합에 모두 속하는 항목은 교집합에 들어갑니다

```
- Job offers #diagram/venn
  - Company A
    - Higher pay
    - Near home
  - Company B
    - Remote work
    - Four-day week
  - Company A && Company B
    - Great product
    - Good team
```

![Venn diagram](https://raw.githubusercontent.com/otakumesi/obsidian-visual-problem-solving-frameworks/main/docs/images/venn.png)

**Canvas**(캔버스), 비즈니스 모델 캔버스의 예: 상자 이름 끝에 놓을 위치를 `[행, 열]`로 씁니다. `[1-2, 5-6]`처럼 범위로 쓰면 여러 칸에 걸칩니다. 대괄호 안의 금액은 상자마다 합계를 냅니다

```
- Coffee subscription #diagram/canvas
  - Key partners [1-2, 1-2]
    - Local roasters
    - Delivery service
  - Key activities [1, 3-4]
    - Picking beans
  - Key resources [2, 3-4]
    - Roaster network
  - Value propositions [1-2, 5-6]
    - Fresh beans every month
    - No need to choose
  - Customer relationships [1, 7-8]
    - Taste survey
  - Channels [2, 7-8]
    - Website
    - Social media
  - Customer segments [1-2, 9-10]
    - Home coffee fans
  - Cost structure [3, 1-5]
    - Beans [1,200]
    - Shipping [600]
  - Revenue streams [3, 6-10]
    - Monthly plan [2,400]
    - Gift boxes [300]
```

![Canvas](https://raw.githubusercontent.com/otakumesi/obsidian-visual-problem-solving-frameworks/main/docs/images/canvas.png)

### 단계와 흐름

**Stages(단계 다이어그램)**: 왼쪽에서 오른쪽으로 순서대로

```
- Hiring #diagram/stages
  - Apply
    - Online form
  - Screen
    - Résumé review
  - Interview
    - Two rounds
  - Offer
```

![Stages](https://raw.githubusercontent.com/otakumesi/obsidian-visual-problem-solving-frameworks/main/docs/images/stages.png)

**Funnel(퍼널)**: 각 단계에서 다음 단계로 얼마나 넘어가는지 보여 줍니다

```
- Signup funnel #diagram/funnel
  - Visited the site [10000]
  - Started signing up [1800]
  - Finished signing up [900]
  - Active after a week [400]
```

![Funnel](https://raw.githubusercontent.com/otakumesi/obsidian-visual-problem-solving-frameworks/main/docs/images/funnel.png)

### 계층

**Pyramid(피라미드)**: 좁은 꼭대기부터 넓은 바닥까지 층을 나눕니다

```
- Maslow's hierarchy of needs #diagram/pyramid
  - Self-actualization
  - Esteem
    - Respect from others
  - Love and belonging
  - Safety
  - Physiological needs
```

![Pyramid](https://raw.githubusercontent.com/otakumesi/obsidian-visual-problem-solving-frameworks/main/docs/images/pyramid.png)

### 관계

**Concept map(개념도)**을 인과 루프 다이어그램으로 그린 예: R은 강화 루프, B는 균형 루프를 나타냅니다

```
- #diagram/concept-map
  - Customers - (+) -> Word of mouth
  - Word of mouth - (+) -> Customers
  - Customers - (+) -> Support load
  - Support load - (-) -> Service quality
  - Service quality - (+) -> Customers
```

![Concept map](https://raw.githubusercontent.com/otakumesi/obsidian-visual-problem-solving-frameworks/main/docs/images/concept-map.png)

## 쓰는 법

```
- Why did sales drop? #diagram/issue-tree
  - Fewer customers
    - Fewer new customers
  - Lower spend per customer

- Revenue [×] #diagram/kpi-tree
  - Customers [+]
    - New [120]
    - Returning [380]
  - Average order value [3,000]

- Revenue [1,800,000 ×] #diagram/kpi-tree  ← 연산자 앞에 목표값을 씁니다
  - Customers [500]
  - Average order value             ← 값이 없는 하위 항목이 하나뿐이면 목표에 필요한 값(3,600)을 보여 줍니다

- Sales dropped #diagram/fishbone  ← 피시본(이시카와) 다이어그램: 루트가 머리
  - People                     ← 하위 항목은 뼈이며, 위아래로 번갈아 놓입니다
    - Many new staff         ← 손자 항목은 뼈를 따라 놓이는 원인
      - Training once a year  ← 더 깊은 항목은 원인 아래에 달립니다
  - Methods
  - Tools

- Tasks #diagram/matrix
  - x: Urgent → Not urgent ← 축 이름(생략 가능)
  - y: Important → Not important
  - Do                     ← 나머지 하위 항목 중 처음 네 개가 사분면:
    - Finish the poster  ←   왼쪽 위, 오른쪽 위, 왼쪽 아래, 오른쪽 아래
  - Schedule
  - Delegate
  - Delete

- Stakeholders #diagram/positioning  ← 축 이름(생략 가능)은 끝에 범위 [시작, 끝]을 쓸 수 있습니다
  - x: Interest low → high [0, 10]
  - y: Power low → high [0, 10]
  - Keep satisfied         ← 숫자가 없는 하위 항목은 네 모서리의 이름:
  - Manage closely         ←   왼쪽 위, 오른쪽 위, 왼쪽 아래, 오른쪽 아래
  - Monitor
  - Keep informed          ← 아래는 [x, y]에 놓이는 점. 세 번째 숫자는 원의 크기
  - Sponsor [8, 9]
  - Finance [3, 7, 120]

- Job offers #diagram/venn   ← 하위 항목은 두세 개의 집합과 그 교집합
  - Company A
    - Higher pay             ← 집합 아래의 항목은 그 집합에만 속합니다
  - Company B
    - Remote work
  - Company A && Company B
    - Room to decide         ← 교집합은 집합 이름을 &&로 잇습니다

- Retrospective #diagram/canvas  ← 하위 항목은 격자에 놓이는 상자
  - Keep [1, 1]              ← [행, 열]: 상자를 놓을 위치
    - Short check-ins        ← 그 아래 항목은 상자 안의 항목
  - Problem [2, 1]
  - Try [1-2, 2]             ← 범위로 쓰면 여러 칸에 걸침: 2열의 1–2행

- Hiring #diagram/stages           ← 단계 다이어그램: 하위 항목이 화살표 모양으로 왼쪽에서 오른쪽으로
  - Apply
    - Online form            ← 손자 항목은 그 단계 아래에 나열됩니다
  - Screen
  - Interview
  - Offer

- Literature screening #diagram/funnel  ← 퍼널: 하위 항목은 단계이며, 위에서 아래로
  - Found by search [1000]          ← [수]를 쓰면 남은 비율(↓ 12%)이 표시됩니다. 연도 같은 다른 숫자는 이름의 일부
    - Database: Scopus           ← 손자 항목은 그 단계 옆에 나열됩니다
  - Kept after abstracts [120]
  - Kept after full text [25]

- PDCA #diagram/cycle               ← 순환도: 루트가 가운데
  - Plan                       ← 하위 항목은 맨 위부터 시계 방향으로 놓이고, 마지막에서 처음으로 돌아갑니다
    - Set a goal             ← 손자 항목은 단계 바깥의 메모
  - Do
  - Check
  - Act

- Maslow's hierarchy #diagram/pyramid  ← 피라미드: 하위 항목은 층이며, 좁은 꼭대기부터 바닥까지
  - Self-actualization
  - Esteem
    - Respect from others        ← 손자 항목은 그 층 옆에 나열됩니다
  - Love and belonging
  - Safety
  - Physiological needs

- Circles of control #diagram/circles  ← 동심원: 하위 항목은 고리이며, 안쪽에서 바깥쪽으로
  - Control
    - My actions                 ← 손자 항목은 고리 안에 놓입니다
  - Influence
  - Concern

- #diagram/concept-map              ← 한 줄에 연결선 하나
  - Photosynthesis - (makes) -> Oxygen
  - Respiration - (uses) -> Oxygen    ← 이름이 같으면 같은 개념: Oxygen에 들어오는 선이 둘
  - Plant -> Sunlight             ← 관계 이름 없음
  - Predator <- (eats) - Prey     ← 역방향(Prey → Predator)
  - Cat <- (likes) -> Dog         ← 양방향. A <-> B로도 쓸 수 있음
  - Sea - (borders) - Land        ← 방향 없음. A -- B로도 쓸 수 있음
  - Plant                         ← 아직 연결선이 없는 개념

- #diagram/concept-map              ← 인과 루프: 관계를 + 또는 -로 쓰면 부호로 그려집니다
  - Population - (+) -> Births
  - Births - (+) -> Population
  - Deaths - (-) -> Population
```

KPI tree(드라이버 트리라고도 하며, 위의 두 번째 예)에서는 항목 끝에 그 값을 `[6,000]`이나 `[2%]`처럼 씁니다. 끝에 `[×]`, `[+]`, `[−]`, `[÷]`를 쓴 상위 항목은 하위 항목을 쓴 순서대로 계산됩니다. `[−]`와 `[÷]`는 첫 번째 하위 항목에서 나머지를 빼거나 나머지로 나눕니다(`[*]`, `[x]`, `[-]`, `[/]`도 쓸 수 있습니다). 계산된 값은 이름 아래에, 연산자는 두 번째 이후 하위 항목 앞에 표시되므로, 가지 하나가 수식처럼 읽힙니다. 예에서는 Customers = 500, Revenue = 1,500,000이 표시됩니다. 상위 항목에도 실적이나 목표 같은 자기 값을 연산자 앞에 쓸 수 있습니다: `[18,000,000 ×]`(또는 `[18,000,000] [×]`). 모든 하위 항목에 값이 들어가기 전까지는 상위 항목에 이 값이 표시되고, 값이 없는 하위 항목이 하나만 남으면 그 항목에 목표에 이르는 데 필요한 값이 표시됩니다. 그래서 목표에서 출발해 분해해 나갈 수 있습니다. 모든 하위 항목에 값이 들어간 뒤, 상위 항목의 값이 계산값과 1%보다 크게 다르면 계산값 옆에 표시되고 그 줄은 문제로 나열됩니다. `[=1,500,000 ×]`처럼 `=` 뒤에 쓴 값은 계산값을 적어 둔 메모일 뿐이며, 플러그인은 이를 무시합니다.

포지셔닝 맵에서는 x가 클수록 오른쪽, y가 클수록 위쪽입니다. 축 줄 끝의 범위 `[시작, 끝]`은 그 축을 고정하며, `시작`이 왼쪽 끝이나 아래쪽 끝입니다. 그래서 `[2, 0]`은 큰 값을 왼쪽에 놓습니다. 범위가 없으면 축은 0부터 가장 큰 값보다 큰 어림수까지입니다. 점선은 각 범위의 가운데에서 맵을 나눕니다. 점은 전각 `［ ］`와 `，` 또는 `、`로도 쓸 수 있습니다.

벤 다이어그램의 교집합은 `&&` 대신 `∩`로 이름을 이을 수도 있으며, 양쪽에 공백을 하나씩 둡니다(전각 `＆＆`도 됩니다). 집합 이름에는 `R&D`나 `Research ＆ Development`처럼 `&`나 `＆`를 넣을 수 있습니다.

캔버스의 행과 열은 왼쪽 위를 1로 하여 셉니다. 위치를 쓰지 않은 상자는 다음 빈칸에 들어가고, 어느 상자에도 위치가 없으면 보통의 격자로 늘어섭니다. 캔버스의 너비는 가장 오른쪽 상자까지이며, 빈틈은 비어 있는 채로 남습니다. `Cash [300]`처럼 끝에 대괄호로 금액을 쓴 항목은 그 상자의 합계에 들어갑니다. 위치는 전각 `［ ］`와 `，`나 `、`로 써도 됩니다.

개념도의 줄은 들여쓰지 않아도 되지만, 들여쓰면 입력이 줄어듭니다. 어떤 개념 아래에 쓴 줄은 연결선의 시작을 생략할 수 있으며, 그러면 그 개념에서 시작합니다. 예를 들어 `- Water` 아래에 `- (contains) -> Oxygen`이나 `-> Oxygen`을 쓰거나, 이름 없는 연결선이면 `- Oxygen`만 씁니다. 화살표는 `→ ← ↔ —`로, 괄호는 전각 `（ ）`로도 쓸 수 있습니다. 다이어그램에서 추가한 줄은 어떤 키보드에서도 입력하기 쉬운 `-`, `->`, `( )`를 씁니다.

피라미드 템플릿은 매슬로의 욕구 단계이고, KPI tree 템플릿은 매출을 고객 수와 객단가로 분해합니다. 삽입 메뉴에는 그 밖에도 5 Whys 템플릿("왜?"를 물을 때마다 한 단계 깊어지는 이슈 트리), 인과 루프 템플릿, OODA 루프(관찰·판단·결정·행동의 순환), 마케팅 퍼널(인지·관심·고려·구매·충성), AARRR 퍼널, 골든 서클(왜·어떻게·무엇을 동심원으로), 빈 2×2 매트릭스(이름 없는 사분면 4개)와 프리셋인 아이젠하워 매트릭스, 효과–노력 매트릭스, SWOT 분석, 앤소프 매트릭스가 있습니다. 벤 다이어그램에는 템플릿 두 개(두 집합과 그 교집합, 세 집합)와 3C 분석 프리셋이 있습니다. 3C 분석은 고객·경쟁사·자사로, `Customer && Company`는 고객이 원하지만 경쟁사는 제공하지 않는 것입니다. 포지셔닝 맵에는 빈 템플릿과 프리셋 세 개가 있습니다: 이해관계자 맵(관심도와 영향력), 리스크 맵(발생 가능성과 영향도, 1부터 5까지), BCG 매트릭스(PPM: 상대 시장 점유율과 시장 성장률, 매출을 원의 크기로, 네 모서리에 스타·물음표·캐시카우·개). 캔버스에는 빈 캔버스 템플릿과 프리셋 4개가 있습니다: 비즈니스 모델 캔버스, 린 캔버스, 재무상태표(자산·부채·자본, 금액 포함), KPT 회고(Keep·Problem·Try).

- 설정에 적은 단어로 시작하는 항목은 다이어그램에 그려지지 않습니다. 목록에는 있어야 하지만 그림에는 넣고 싶지 않은 줄, 예를 들어 다른 사람이나 도구가 남긴 댓글(예: `💬`로 시작하는 항목)에 쓰세요. 그런 항목은 목록에 그대로 남고, 속한 항목과 함께 움직입니다
- 줄 끝의 블록 ID(`^abc123`)는 편집해도 유지됩니다

## 프레임워크 삽입

- 빈 항목(`- `만 있는 줄)에 커서를 두면 줄 오른쪽 끝에 `+`가 나타납니다. 클릭해서 프레임워크를 고르세요
- `/`를 입력한 뒤 `framework`나 `insert`를 입력해 명령을 찾습니다(Obsidian의 슬래시 명령을 씁니다. 명령 이름은 항상 영어입니다)
- 항목 안에서 ` #diagram/`를 입력하면 종류의 자동 완성 후보가 나옵니다. 그 항목에 아직 하위 항목이 없으면 템플릿의 하위 항목도 함께 추가됩니다

`+`나 명령으로 삽입하면 프레임워크가 곧바로 다이어그램으로 표시되고, 루트 항목을 바로 입력할 수 있습니다.

### 나만의 스니펫

자주 쓰는 다이어그램을 저장해 두고 템플릿처럼 다시 삽입할 수 있습니다. 다이어그램의 복사 메뉴에서 "스니펫으로 저장…"을 고르고(명령 "Save diagram as snippet"도 됩니다) 이름을 붙이면, 다이어그램의 글머리 기호 목록이 `Diagram snippets` 폴더에 노트로 저장됩니다. 스니펫은 `+` 메뉴와 "Insert framework…"의 맨 위에 이름순으로 나옵니다. 스니펫은 일반 노트이므로 직접 쓰거나 고쳐도 되고, 지우려면 그 노트를 삭제하면 됩니다. `#diagram/…` 항목으로 시작하지 않는 스니펫은 다이어그램으로 바꾸지 않고 글머리 기호 그대로 삽입합니다.

## 다이어그램이 표시되는 곳

- **편집기 안**: 항목에 커서를 두고 명령 "Toggle diagram / bullets"를 실행하거나(설정 → 단축키에서 단축키를 지정할 수 있으며, 플러그인은 기본으로 지정하지 않습니다), `#diagram/…` 줄 오른쪽 끝의 아이콘을 클릭합니다. 그 항목과 아래 줄들이 그 자리에서 다이어그램이 됩니다. 다이어그램 도구 모음의 "목록" 버튼(되돌아가는 화살표 포함)으로 목록으로 돌아갑니다. 각 노트는 Obsidian을 닫을 때까지 다이어그램으로 바꾼 항목을 기억합니다
- **읽기 보기와 마우스오버 미리보기**: 다이어그램이 그 자리에 그려집니다. "목록으로 보기 / 다이어그램으로 보기"로 전환합니다
- **사이드 패널**(명령 "Open diagram pane"): 열려 있는 노트의 다이어그램을 보여 줍니다. 입력하는 대로 목록을 따라가며, 항목을 클릭하면 편집기의 커서가 그 줄로 이동합니다. 열기 전까지는 표시되지 않습니다

## 설정

- **다이어그램에 표시하지 않을 항목**: 이 단어들로 시작하는 항목과 그 아래 줄은 다이어그램에서 빠집니다. 한 줄에 하나씩. 기본값은 비어 있음
- **입력 보조**: 방해가 되는 것은 끄세요. 기본으로 모두 켜져 있습니다
  - **태그 자동 완성**: 목록 줄에서 `#diagram/`를 입력하면 삽입할 수 있는 프레임워크를 나열합니다. 끄면 Obsidian의 일반 태그 자동 완성이 대신 나옵니다
  - **빈 줄에 + 버튼 표시**: 빈 목록 줄 오른쪽에 프레임워크 메뉴를 여는 `+` 버튼을 표시합니다. 꺼도 `/` 명령으로 프레임워크를 삽입할 수 있습니다
  - **태그가 있는 줄에 다이어그램 아이콘 표시**: `#diagram/…` 줄 오른쪽 끝에 다이어그램으로 바꾸는 아이콘을 표시합니다. 꺼도 명령 "Toggle diagram / bullets"로 바꿀 수 있습니다
- **메뉴에 표시할 프레임워크**: `+` 메뉴, `/` 명령, `#diagram/` 자동 완성에서 프레임워크를 켜거나 끄고, 드래그로 순서를 바꿉니다("순서 초기화" 버튼은 기본 순서로 되돌립니다. 기본 순서는 위의 "다이어그램 종류"처럼 계열별로 묶고 자주 쓰는 것을 앞에 두며, 각 종류 뒤에 그 템플릿이 이어집니다). 꺼도 이미 쓴 다이어그램에는 영향이 없습니다
- **태그 접두사**: 프레임워크를 표시하는 태그입니다. 기본값 `diagram`이면 `#diagram/issue-tree`로 씁니다. `#diagram/`이 이미 쓰고 있는 태그와 겹치면 바꾸세요
- **스니펫 폴더**: 스니펫을 읽어 오고 저장하는 폴더입니다. 기본값은 `Diagram snippets`이며, 그 안의 하위 폴더에 있는 노트도 포함됩니다
- **언어**: 자동(Obsidian의 표시 언어를 따름), English, 日本語, 简体中文, 繁體中文, 한국어. 다이어그램, 버튼, 알림의 글자가 바뀝니다(열려 있는 다이어그램은 다시 그릴 때 바뀝니다). 명령 이름은 영어 그대로입니다

## 다이어그램에서 작업하기

목록을 쓰지 않고 다이어그램에서만 만들 수도 있습니다. 빈 목록 항목 끝의 + 에서 템플릿을 고르고, 항목을 선택하면 나타나는 버튼으로 추가하거나 고칩니다. 목록은 그때그때 기록됩니다.

![다이어그램의 버튼만으로 issue tree를 만들고 마지막에 목록으로 돌아간 모습](https://raw.githubusercontent.com/otakumesi/obsidian-visual-problem-solving-frameworks/main/docs/images/demo-gui.gif)

| 동작 | 트리 계열(이슈 트리, KPI tree, 피시본, 단계 다이어그램, 퍼널, 순환도, 피라미드, 동심원) | 개념도 |
|---|---|---|
| 클릭 | 선택(사이드 패널에서는 편집기의 커서도 이동) | 같음 |
| Tab / Enter | 하위 항목 추가 / 같은 단계 항목 추가 | 그 개념에서 연결선 추가 / 다음 줄 추가 |
| F2, 더블클릭 | 이름 바꾸기 | 개념 이름 바꾸기(그 개념이 나오는 모든 줄에서) |
| 연결선 라벨 더블클릭 | — | 관계 편집 |
| Del | 하위 항목과 함께 삭제 | 그 개념을 쓰거나 그 개념으로 이어지는 줄을 삭제(그 아래 줄은 남음) |
| 다른 항목 위로 드래그 | 그 아래로 이동 | 둘을 연결(`source -> target` 줄을 추가) |
| 방향키 | 개요 순서대로 항목 사이를 이동 | 같음 |

2×2 매트릭스에서는 사분면에서 Tab을 누르면 그 안에 항목이 추가되고, 항목에서 Tab이나 Enter를 누르면 다음 항목이 추가되며, 항목을 다른 사분면으로 드래그하면 그쪽으로 옮겨집니다.

벤 다이어그램에서는 집합이나 교집합에서 Tab을 누르면 그 안에 항목이 추가되고, 제목에서 Tab을 누르면 집합이 추가됩니다(최대 세 개). 아직 목록 항목이 없는 교집합에 항목을 넣으려면 그 교집합을 탭하고 "＋항목"을 누르세요. `A && B` 목록 항목과 그 항목이 함께 추가됩니다. 항목을 다른 영역으로 드래그하거나, "이동"을 누르고 그 영역을 탭하면 옮겨집니다. 아직 목록 항목이 없는 교집합으로 옮기면 `A && B` 같은 항목이 하나 추가됩니다. 집합 이름을 바꾸면 교집합 안의 이름도 함께 바뀝니다.

포지셔닝 맵에서는 점을 드래그해 옮깁니다. 목록 항목의 숫자도 그에 맞게 바뀌며, 축 범위의 10분의 1 단위로 반올림됩니다. 휴대폰이나 태블릿에서는 점을 탭하고 "이동"을 누른 뒤 놓을 곳을 탭하세요. 제목에서 Tab을 누르거나 점에서 Tab이나 Enter를 누르면 가운데에 점이 추가됩니다. 점의 이름을 바꿔도 숫자는 그대로입니다.

캔버스에서는 상자에서 Tab을, 항목에서 Enter를 누르면 항목이 추가됩니다. 마우스로는 상자를 드래그해 옮기고, 왼쪽·오른쪽·아래 가장자리를 드래그해 크기를 바꿉니다. 항목을 다른 상자로 드래그하면 그 상자로 옮겨집니다. 휴대폰이나 태블릿에서는 상자를 탭하면 넓힐 수 있는 방향에만 가는 막대가 나타납니다. 막대를 탭하면 한 칸 넓어지고, 안쪽의 작은 화살표를 탭하면 한 칸 줄어듭니다. "이동"을 누른 뒤 빈칸을 탭하면 상자를 옮길 수 있습니다. 빈칸의 +는 그 자리에 상자를 추가하고, 오른쪽의 가는 + 열은 새 열에 상자를 추가합니다. 가장 오른쪽 열이 다시 비면 캔버스가 좁아집니다. 상자를 옮기거나 크기를 바꾸면 모든 상자에 위치를 써 넣으므로, 다른 상자는 움직이지 않습니다.

캔버스, 2×2 매트릭스, 벤 다이어그램, 포지셔닝 맵에서는 여러 항목(캔버스에서는 상자 안의 항목, 포지셔닝 맵에서는 점)을 골라 한꺼번에 삭제할 수 있습니다. 마우스로는 빈 곳에서 드래그하거나 어디서든 Shift+드래그하면 범위로 선택되고, Shift+클릭으로 하나씩 더하거나 뺄 수 있습니다. 휴대폰이나 태블릿에서는 항목을 탭하고 "선택"을 누른 뒤 다른 항목을 이어서 탭하세요. 그런 다음 Del이나 "삭제"를 누르고 확인하면 하위 항목과 함께 삭제됩니다.

항목을 클릭하거나 탭하면 옆에 작은 동작 말풍선이 나타납니다: 하위 항목이나 같은 단계 항목 추가(개념도에서는 연결선이나 다음 줄), 편집, 이동(개념도에서는 연결), 삭제. 옮길 때는 "이동"을 누른 뒤 새 상위 항목, 개념 또는 사분면을 클릭하거나 탭합니다. 휴대폰이나 태블릿에서는 이 방법으로 편집하고, 밀어서 넘기면 평소처럼 다이어그램이 스크롤됩니다. 마우스로는 드래그도 할 수 있습니다.

휴대폰이나 태블릿에서는 화면보다 넓은 다이어그램이 너비에 맞게 줄어든 상태로 열립니다(최소 절반 크기). 도구 모음의 배율 버튼에는 지금 크기가 표시되며, 누르면 크기를 고르거나 다시 너비에 맞출 수 있습니다. 크기를 한 번 고르면 다이어그램은 그 크기를 유지합니다.

[Outliner](https://github.com/vslinko/obsidian-outliner) 플러그인과 함께 쓰면 좋습니다. 목록 자체를 고칠 수 있게 해 주는데, 예를 들어 하위 항목과 함께 항목을 위아래로 옮기거나 들여쓰기를 바꾸고, 가지를 접을 수 있습니다. 다이어그램은 목록을 따라가므로 바꿀 때마다 다시 그려집니다.

### 근거와 반론(논증 지도)

이슈 트리에서 항목을 `(+)`로 시작하면 근거, `(-)`로 시작하면 반론이 됩니다(전각 `（＋）`와 `（－）`도 됩니다). 근거에는 파란 표시, 반론에는 빨간 표시가 붙습니다. 주장에 대한 반론 중 아래에 `(-)`가 없는 것(아직 재반론이 없는 것)은 점선 테두리로 표시되고, 다이어그램 위의 막대에 이런 답하지 않은 반론이 나열됩니다. 반론 아래의 `(-)`는 재반론입니다. 주장을 지지하는 것이므로 그 자체는 나열되지 않습니다. 다이어그램에서 항목 이름을 바꿔도 표시는 유지됩니다. 삽입 메뉴에 "Argument map" 템플릿이 있습니다.

```
- We should move to a four-day week #diagram/issue-tree
  - (+) Productivity went up in trials
    - (-) Only in some industries   ← 아직 답하지 않음
  - (-) Customer support gets thinner
    - (-) Shifts can cover it       ← 재반론이므로 이 반론은 답을 받음
```

### 루프

다이어그램은 루프, 즉 화살표를 따라 출발점으로 돌아오는 경로를 찾습니다(양방향 연결선은 양쪽 방향 모두 셉니다. 방향 없는 연결선은 세지 않습니다). 각 루프의 가운데에 배지가 붙습니다:

- **R1, R2, …** 강화 루프: 모든 연결선에 부호가 있고, 그중 `-`의 수가 짝수
- **B1, B2, …** 균형 루프: 모든 연결선에 부호가 있고, 그중 `-`의 수가 홀수
- **↻1, ↻2, …** 부호 없는 연결선이 하나 이상 있는 루프

배지 위에 마우스를 올리면 그 루프의 연결선과 개념이 강조되고, 클릭하면 강조가 유지됩니다. 루프는 최대 30개까지 표시됩니다.

### 여러 노트에서 함께 쓰는 개념

개념을 `[[Oxygen]]`이나 `[[Oxygen|O2]]`처럼 링크만으로 쓰면, 같은 노트로 링크하는 모든 개념도에서 같은 개념이 됩니다. 개념도의 도구 모음에서 **다른 노트**를 누르면, 다른 노트의 개념도가 이 개념들에 잇는 연결선도 그려집니다. 이 선은 점선이며 여기서는 편집할 수 없습니다. 클릭하면 그 선이 쓰인 노트가 열립니다. 공유된 개념에 닿는 연결선만 그려지고, 다른 개념도의 나머지는 그려지지 않습니다.

이를 찾기 위해, 그리고 **다른 노트**가 켜져 있을 때만, 플러그인은 볼트에서 개념도 태그가 있는 노트를 읽습니다. 볼트 밖으로 나가는 것은 없습니다. 플러그인은 네트워크 요청을 전혀 하지 않습니다.

### 잘못 썼을 때

다이어그램은 그릴 수 있는 만큼 그리고, 위의 막대에 고칠 줄과 그 이유를 나열합니다. 하나를 클릭하면 그 줄로 이동합니다. 다음을 찾아냅니다: 읽을 수 없는 관계(`A - (makes) B`는 개념 하나가 됨), 한쪽 끝이 빠진 화살표, 2×2 매트릭스의 다섯 번째 사분면, 벤 다이어그램의 네 번째 집합, 두세 개의 집합을 가리키지 않는 교집합, 포지셔닝 맵의 다섯 번째 모서리 이름(대개 숫자가 빠진 점), 축에 쓴 범위를 벗어난 점, 같은 칸에 겹친 캔버스의 상자, 하위 항목에서 계산한 값과 다른 KPI tree의 값.

노트가 편집기에 열려 있으면 다이어그램에서의 편집은 편집기를 거치므로, 편집기 안의 다이어그램에 포커스가 있을 때도 Cmd+Z로 되돌릴 수 있습니다.

## 요구 사항

Obsidian 1.13 이상, 데스크톱과 모바일. 0.1.3 버전부터 설정은 Obsidian 1.13에서 추가된 설정 API를 쓰므로 설정 검색에도 나옵니다. Obsidian 1.8.7부터 1.12까지에서는 그 버전에서 동작하는 0.1.2 버전이 설치됩니다.

## AI 에이전트용

다이어그램에 대해 채팅 AI에 물어보려면, 다이어그램 도구 모음의 "복사"(휴대폰에서는 아이콘)를 누르거나 다이어그램 안에 커서를 두고 명령 "Copy diagram for AI"를 실행한 뒤 채팅에 붙여 넣으세요. 다이어그램의 목록(KPI tree가 계산한 값은 `[=1,500,000 ×]` 형태로 들어감), 고칠 줄, 그리고 아래 스킬에서 가져온 그 종류의 다이어그램을 플러그인이 읽는 방법이 함께 복사되므로, AI가 노트에 다시 붙여 넣을 수 있는 목록으로 답할 수 있습니다. "JSON으로 복사"(그리고 명령 "Copy diagram as JSON")는 같은 다이어그램을 구조화된 데이터로 줍니다.

이 저장소에는 에이전트 스킬 [`skills/visual-problem-solving-frameworks/`](skills/visual-problem-solving-frameworks/SKILL.md)가 들어 있습니다. `SKILL.md` 스킬을 읽는 AI 에이전트(Claude Code, Codex, Gemini CLI, Cursor, GitHub Copilot 등)가 노트를 쓸 때 이 다이어그램을 쓰도록 가르칩니다. 구조가 도움이 되는 곳에 작은 다이어그램을 넣고, 요청하면 그리고, 이미 있는 다이어그램을 읽고 고칩니다. 이 플러그인의 파서로 노트를 읽어 각 다이어그램의 구조와 고칠 줄을 출력하는 검사 도구도 함께 들어 있습니다. 검사 도구에는 Node.js 18 이상만 있으면 됩니다:

```
node skills/visual-problem-solving-frameworks/scripts/check.mjs path/to/note.md
```

[skills](https://github.com/vercel-labs/skills) CLI(Node.js 22.20 이상)로 스킬을 설치하려면, 볼트에서 작업하는 에이전트가 쓰도록 볼트 폴더에서 다음을 실행하세요:

```
cd path/to/your/vault
npx skills add otakumesi/obsidian-visual-problem-solving-frameworks
```

`-a claude-code`(또는 `codex`, `cursor`, …)를 붙이면 어느 에이전트에 넣을지 고를 수 있고, `-g`를 붙이면 이 볼트만이 아니라 모든 폴더에 설치합니다. 나중에 `npx skills update`를 실행하면 새 버전을 받을 수 있습니다.

직접 설치하려면 `skills/visual-problem-solving-frameworks` 폴더를 에이전트의 스킬 폴더에 복사하세요. 예를 들어 Claude Code는 `~/.claude/skills/`, 공유 폴더를 읽는 에이전트는 프로젝트의 `.agents/skills/`입니다. 에이전트마다 찾는 위치가 다르니 쓰는 에이전트의 문서를 확인하세요. 스킬을 지원하지 않는 에이전트에는 `AGENTS.md` 등에서 `SKILL.md`를 가리켜 주세요.

## 요청과 기여

원하는 다이어그램이나 프레임워크가 있거나 제대로 동작하지 않는 것이 있으면 [Issue](https://github.com/otakumesi/obsidian-visual-problem-solving-frameworks/issues)를 열어 주세요. 어디에 쓰고 싶은지, 목록으로 어떻게 쓰고 싶은지 알려 주시면 도움이 됩니다. Pull Request도 환영합니다. AI 코딩 에이전트(Claude Code나 Codex 등)에게 먼저 저장소를 읽힌 뒤 변경의 대부분을 쓰게 하는 것을 권합니다. `AGENTS.md`(Claude Code는 `CLAUDE.md`를 통해 읽음)에 코드 구성과 확인할 것이 적혀 있습니다. 열기 전에 `npm test`와 `npm run typecheck`가 통과하는지 확인해 주세요(아래 "빌드와 테스트" 참고).

새 언어와 번역 수정도 환영합니다. 플러그인의 모든 글은 어느 언어든 AI가 썼습니다. 영어와 일본어는 제가 직접 확인하지만, 간체 중국어, 번체 중국어, 한국어는 AI 번역을 그대로 쓰고 있으며 아직 아무도 확인하지 않았습니다. 이 README도 AI 번역입니다. 언어를 추가하거나 고치려면 `src/lang/`의 파일을 추가하거나 고치는 Pull Request를 보내 주세요(영어와 일본어는 `src/i18n.ts`에 있습니다). 원하시면 번역한 README도 함께 보내 주세요.

## 빌드와 테스트

```
npm run dev        # 소스 맵과 함께 dist/에 빌드하고, 바뀌면 다시 빌드
npm run build      # main.js, manifest.json, styles.css의 배포용(압축) 빌드를 dist/에
npm run build:skill  # tools/check.ts로 스킬의 검사 도구(skills/…/scripts/check.mjs)를 다시 빌드. npm run build도 이 단계를 실행
npm test           # 편집 함수의 테스트
npm run typecheck
```

배포하려면 `npm version patch`(또는 minor/major)를 실행하고 태그를 push하세요. GitHub Actions가 빌드하고 배포 초안을 만듭니다.

`harness/index.html`은 Obsidian 없이 다이어그램을 써 볼 수 있는 페이지입니다. `npm run harness`로 빌드하고 `python3 -m http.server`로 여세요.
