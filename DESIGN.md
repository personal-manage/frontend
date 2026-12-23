---
name: 통합 관리 프로그램
description: 기록과 숫자를 차분하게 읽고 쓰는 밝은 업무 화면
colors:
  primary: "#0a625d"
  primary-hover: "#074c48"
  primary-active: "#053b38"
  primary-soft: "#e3f0ee"
  on-primary: "#ffffff"
  background: "#ffffff"
  surface: "#ffffff"
  surface-muted: "#f5f7f6"
  row-hover: "#f6f9f8"
  nav-selected: "#eef4f3"
  text: "#17201f"
  text-secondary: "#586361"
  line: "#dee3e2"
  line-nav: "#b9c3c1"
  line-strong: "#808b89"
  chart-grid: "#f1f3f3"
  disabled: "#747e7c"
  disabled-background: "#eceeee"
  gain: "#c81e34"
  loss: "#1f4fd1"
  flat: "#5c5f62"
  error: "#984300"
  error-background: "#fff5ed"
  warning: "#6f5600"
  warning-background: "#fffae3"
typography:
  page:
    fontFamily: "'Pretendard Variable', Pretendard, -apple-system, 'Apple SD Gothic Neo', 'Malgun Gothic', sans-serif"
    fontSize: "22px"
    fontWeight: 600
    lineHeight: 1.35
    letterSpacing: "-0.01em"
  figure:
    fontSize: "19px"
    fontWeight: 600
    lineHeight: 1.4
  section:
    fontSize: "17px"
    fontWeight: 600
    lineHeight: 1.4
  subsection:
    fontSize: "15px"
    fontWeight: 600
    lineHeight: 1.5
  body:
    fontSize: "15px"
    fontWeight: 400
    lineHeight: 1.5
  control:
    fontSize: "14px"
    fontWeight: 500
    lineHeight: 1.2
  label:
    fontSize: "13px"
    fontWeight: 500
    lineHeight: "20px"
  caption:
    fontSize: "12px"
    fontWeight: 400
    lineHeight: "18px"
rounded:
  sm: "2px"
  md: "4px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "12px"
  lg: "16px"
  xl: "24px"
  xxl: "40px"
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    typography: "{typography.control}"
    rounded: "{rounded.md}"
    height: "38px"
    padding: "0 18px"
  button-primary-hover:
    backgroundColor: "{colors.primary-hover}"
  button-primary-active:
    backgroundColor: "{colors.primary-active}"
  button-primary-disabled:
    backgroundColor: "{colors.disabled-background}"
    textColor: "{colors.disabled}"
  button-outlined:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.text}"
    typography: "{typography.control}"
    rounded: "{rounded.md}"
    height: "38px"
    padding: "0 14px"
  button-outlined-hover:
    backgroundColor: "{colors.primary-soft}"
    textColor: "{colors.primary}"
  button-text:
    textColor: "{colors.primary}"
    typography: "{typography.control}"
    rounded: "{rounded.md}"
    height: "38px"
    padding: "0 14px"
  button-text-hover:
    backgroundColor: "{colors.primary-soft}"
  button-small:
    typography: "{typography.label}"
    height: "30px"
    padding: "0 10px"
  input:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.text}"
    typography: "{typography.body}"
    rounded: "{rounded.md}"
    height: "38px"
    padding: "0 10px"
  input-disabled:
    backgroundColor: "{colors.disabled-background}"
    textColor: "{colors.disabled}"
  nav-item:
    textColor: "{colors.text}"
    rounded: "{rounded.md}"
    height: "36px"
    padding: "0 12px"
  nav-item-selected:
    backgroundColor: "{colors.nav-selected}"
    textColor: "{colors.primary}"
  table-row:
    textColor: "{colors.text}"
    height: "44px"
    padding: "4px 12px"
  table-row-hover:
    backgroundColor: "{colors.row-hover}"
  tag:
    textColor: "{colors.text}"
    typography: "{typography.label}"
    rounded: "{rounded.sm}"
    padding: "0 8px"
---

# Design System: 통합 관리 프로그램

주식, 일정, 가계부와 로그인까지 **모든 화면의 표준**이다. 여기에 없는 모양이 필요하거나 여기서 벗어나야 하면 먼저 확인을 받고, 정해지면 이 문서를 고친 뒤 만든다.

**값의 원본은 `src/app/theme.ts` 하나다.** 위의 값은 그것을 옮겨 적은 것이며, 테마에 아직 넣지 않은 값은 위의 값을 그대로 넣는다. 값을 바꿀 때는 두 파일을 같은 커밋에서 고친다. 화면 코드에는 색상 코드를 쓰지 않고 테마 값만 쓴다.

## Overview

**Creative North Star: "잘 정리한 장부"**

흰 종이에 선을 긋고 항목 이름과 값을 줄 맞춰 적은 장부처럼 만든다. 사무적이고 차분하며, 사용자가 쓴 글과 숫자가 화면에서 가장 먼저 읽힌다. 꾸밈으로 눈길을 끌지 않고 정렬, 선, 글자 굵기로 순서를 만든다.

**Key Characteristics:**

- 흰 바탕 하나에 선과 여백으로만 나눈다. 구역을 상자나 카드에 담지 않는다.
- 왼쪽의 항목 이름과 오른쪽의 내용이라는 한 가지 기준선을 화면 끝까지 지킨다.
- 강조색은 청록 하나다. 빨강과 파랑은 손익과 등락에만 쓴다.
- 글자는 작은 차이로 층을 나눈다. 큰 제목이나 큰 숫자로 압도하지 않는다.

## Colors

무채색에 가까운 바탕에 짙은 청록 하나를 쓰고, 나머지 색은 정해진 뜻이 있을 때만 나온다.

### Primary

- **짙은 청록** (`primary`): 주요 버튼, 링크, 선택한 항목, 초점 테두리, 차트에 직접 그린 선.
- **옅은 청록** (`primary-soft`): 버튼에 올렸을 때, 선택한 도구, 성공 알림의 바탕.

### Neutral

- **먹색** (`text`): 본문과 제목. 화면 제목 아래와 큰 구역을 나누는 진한 선에도 쓴다.
- **회녹색** (`text-secondary`): 항목 이름, 도움말, 날짜, 입력 예시.
- **옅은 선** (`line`): 구역과 표의 행 사이.
- **메뉴 선** (`line-nav`): 메뉴와 본문 사이의 세로 선.
- **진한 회색 선** (`line-strong`): 입력란과 보조 버튼의 테두리, 표 머리글 아래. 바탕과 3:1 이상이어야 한다.

### Semantic

- **빨강** (`gain`): 이익, 오른 봉. **파랑** (`loss`): 손실, 내린 봉. **회색** (`flat`): 0.
- **주황 갈색** (`error`): 오류. 이익의 빨강과 헷갈리지 않게 색조를 다르게 했다.
- **황토색** (`warning`): 경고.

### Named Rules

**The 뜻 있는 색 Rule.** 빨강과 파랑은 손익과 등락 말고는 쓰지 않는다. 오류, 삭제, 안내에 빌려 쓰지 않는다. 가계부의 수입과 지출 색은 아직 정하지 않았으므로 필요할 때 먼저 확인한다.

**The 색만으로는 안 됨 Rule.** 손익에는 `+`와 `-`, 오류와 알림에는 아이콘과 문구, 선택한 항목에는 굵기나 테두리를 함께 쓴다. 화면을 흑백으로 바꿔도 뜻이 남아야 한다.

**The 대비 Rule.** 글자는 바탕과 4.5:1 이상, 입력란 테두리와 초점 표시는 3:1 이상이다. 사용할 수 없는 상태만 예외다.

## Typography

**Font:** Pretendard 가변 글꼴 하나만 쓴다. 한글과 숫자의 굵기가 고르고 작은 크기에서도 잘 읽힌다. 외부 주소에서 받지 않고 앱에 함께 묶는다.

크기는 일곱 단계(22, 19, 17, 15, 14, 13, 12px), 굵기는 세 가지(400, 500, 600)뿐이다.

### Hierarchy

| 이름 | 쓰는 곳 | MUI 테마의 자리 |
|---|---|---|
| `page` | 화면 제목. 화면마다 하나 | `h1` |
| `section` | 구역 제목 | `h2` |
| `subsection` | 구역 안의 작은 제목 | `h3` |
| `figure` | 통계 숫자 | `h4`(모양만. 제목 태그로 쓰지 않는다) |
| `body` | 본문, 표의 값, 입력한 글 | `body1` |
| `control` | 버튼 | `button`. 영문을 대문자로 바꾸지 않는다 |
| `label` | 입력란 이름, 표 머리글, 탭, 작은 버튼. 항목 이름은 굵기 400 | `body2` |
| `caption` | 도움말, 차트의 글자, 표 안의 덧붙임 | `caption` |

### Named Rules

**The 숫자 정렬 Rule.** 금액, 수량, 날짜, 시각에는 폭이 같은 숫자(`font-variant-numeric: tabular-nums`)를 쓴다. 표와 입력란의 금액과 수량은 오른쪽으로 맞추고, 숫자와 단위는 줄이 나뉘지 않게 한다.

**The 한글 줄바꿈 Rule.** `word-break: keep-all`과 `overflow-wrap: anywhere`를 함께 쓴다. 긴 글의 폭은 46em을 넘기지 않고 줄 간격은 1.65다. 긴 글을 쓰는 입력란은 1.6이다.

## Layout

### 화면 틀

- 왼쪽에 메뉴(216px), 오른쪽에 본문을 둔다. 둘 사이에 1px 세로 선(`line-nav`)이 **화면 위에서 본문 끝까지 끊기지 않고** 이어진다. 메뉴와 본문의 바탕은 같은 흰색이다.
- 메뉴 맨 위에 앱 이름, 그 아래에 영역 메뉴를 둔다. 스크롤해도 메뉴는 제자리에 있다.
- 본문은 최대 1160px이고 좌우 여백은 40px이다. 본문이 더 넓은 화면에서는 가운데에 둔다.
- 본문 위에는 높이 60px의 줄을 고정한다. 왼쪽에 화면 제목이나 뒤로 가는 링크, 오른쪽에 그 화면의 버튼을 둔다.

### 구역

- 구역은 왼쪽 항목 이름 칸(168px)과 오른쪽 내용으로 나눈다. 표, 차트처럼 폭이 필요한 것만 전체 폭을 쓴다.
- 구역 사이는 옅은 선과 위아래 24px이다. 여러 항목을 묶은 큰 구역(예: 종목)의 시작에는 진한 선(`text`)을 쓴다.
- 이름과 값을 여러 칸으로 놓을 때 위아래 구역의 칸 시작 위치를 맞춘다.
- 간격은 4, 8, 12, 16, 24, 40px에서 고른다. MUI의 `spacing(1)`은 8px이다.

### 좁은 화면

| 폭 | 바뀌는 것 |
|---|---|
| 1100px 이하 | 항목 이름 칸 120px, 좌우 여백 32px. 칸이 많은 줄은 나눈다 |
| 800px 이하 | 메뉴를 접고 위에 48px 줄과 메뉴 버튼을 둔다. 항목 이름은 내용 위로 올린다. 좌우 여백 16px, 화면 제목 20px, 위 줄 52px, 버튼과 입력란 42px, 작은 버튼 38px, 표의 행 52px, 메뉴 항목 44px |

두 폭을 테마의 `breakpoints`에 넣는다. 375px에서도 페이지에 가로 스크롤이 생기지 않아야 한다. 넓은 표처럼 줄일 수 없는 것만 그 안에서 옆으로 넘긴다.

## Elevation & Depth

본문은 평평하다. 그림자와 바탕색의 차이로 층을 만들지 않고 선과 여백으로 나눈다. 고정된 줄도 그림자 없이 흰 바탕과 선만 쓴다. 화면 위에 잠시 뜨는 달력, 선택 목록, 확인 창만 MUI의 그림자로 본문과 구분한다.

## Shapes

- 버튼, 입력란, 알림, 선택 표시의 모서리는 4px, 태그와 글 속 코드는 2px이다. 알약 모양은 쓰지 않는다.
- 테두리는 1px이다. 초점 표시와 선택한 탭의 밑줄만 2px이다.
- 아이콘은 선으로 된 한 가지 모양을 쓰고 크기는 18px이다. 도움말 옆에서는 14px이다.

## Components

MUI 컴포넌트를 쓰고 모양은 테마에서 한 번만 정한다. 바탕색이 바뀌는 움직임은 0.15초, 메뉴가 열리는 움직임은 0.2초다. 움직임 줄이기 설정을 따르며, 꾸미기 위한 움직임은 두지 않는다.

### Buttons

- **주요**: 채운 청록. 한 화면에 하나만 둔다(저장, 새로 쓰기).
- **보조**: 흰 바탕에 테두리(조회, 추가). **글자**: 테두리 없음(취소, 초기화, 제거). 되돌아가는 동작은 먹색으로 쓴다.
- 초점은 2px 청록 테두리를 2px 띄워 보인다. 다섯 가지 상태(기본, 올림, 초점, 누름, 사용 안 함)가 모두 구분되어야 한다.
- 저장 중에는 버튼을 막고 안에 회전 표시와 "저장 중"을 보인다. 버튼의 폭과 자리가 크게 바뀌지 않게 한다.
- 아이콘만 있는 버튼은 이름(`aria-label`)을 붙인다.
- 화면 아래에 고정하는 버튼은 고정된 줄 안에 두어 표의 값을 가리지 않는다.

### Inputs

- 이름은 입력란 위에 항상 보인다. 입력 예시로 이름을 대신하지 않는다. 반드시 넣어야 하면 이름 뒤에 `*`를 붙인다.
- 단위(원, 주)는 입력란 안 오른쪽에, 도움말은 아래에 둔다.
- 초점은 청록 테두리다. 오류는 테두리, 이름, 아래 문구를 주황 갈색으로 바꾸고 아이콘을 붙이며, 문구에는 고치는 방법을 적는다.
- 저장할 때 오류가 있으면 위 줄에 개수를 보이고 첫 오류로 옮긴다. 입력한 값은 지우지 않는다.
- 날짜와 시각은 `2026-01-09 08:20`처럼 쓴다.
- 폼의 순서와 기준선은 같은 내용을 보는 화면과 같게 한다.

### Tables

- 세로 선과 줄무늬 없이 가로 선만 쓴다. 머리글 위는 진한 선, 아래는 진한 회색 선이다. 행은 44px이다.
- 첫 열은 왼쪽 끝, 마지막 열은 오른쪽 끝을 본문의 기준선에 맞춘다. 글자는 왼쪽, 금액과 날짜는 오른쪽 정렬이다.
- 행에 올리면 옅은 바탕을 깔고 링크에 밑줄을 보인다. 좁은 화면에서도 비교하는 표를 카드로 바꾸지 않는다.
- DataGrid를 쓰는 화면도 같은 모양으로 맞춘다.

### Values

- 이름은 작고 옅게, 값은 본문 크기로 쓴다. 금액은 천 단위 쉼표와 단위를 붙이고, 손익은 부호까지 쓴다(`+150,000원`, `-20,000원`).
- **0과 값 없음을 구분한다.** 0은 `0원`, 입력하지 않은 값은 "미입력"처럼 글자로 쓴다. 빈칸이나 `-` 하나로 두지 않는다.
- 합계에서 빠진 것이 있으면 바로 옆이나 아래에 수를 적는다("3개 종목 중 1개 미입력").
- 자동으로 불러온 값에는 출처와 기준 시각을 함께 보인다.

### Tags

테두리만 있는 작은 이름표다. 고른 분류를 보일 때 쓰며 바탕색으로 종류를 나누지 않는다.

### Navigation

- 메뉴에서 지금 있는 항목은 옅은 바탕, 청록 글자, 굵기 600으로 보인다. 옆에 굵은 색 띠를 두지 않는다.
- 탭은 글자와 청록 밑줄이다. 쪽 번호는 지금 쪽에만 테두리를 둔다.

### States

- **불러오는 중**: 화면이나 차트 위에 2px 청록 진행 막대를 보인다. 이미 있던 내용은 지우지 않는다.
- **비어 있음**: 왜 비었는지와 다음에 할 일을 적고 버튼을 둔다. 아직 하나도 없는 것과 조건에 맞는 것이 없는 것을 구분한다.
- **오류**: 무엇이 안 됐는지와 다시 시도할 방법을 그 자리에 보인다. 일부를 못 불러와도 나머지는 계속 쓸 수 있게 한다.
- **알림**: 아이콘, 테두리, 옅은 바탕을 쓴다. 성공은 청록, 안내는 회색이다. 안내에 파랑을 쓰지 않는다.
- **바꿀 수 없음**: 도구를 흐리게 남기지 말고 없앤 뒤 이유를 한 줄로 적는다.

### Charts

- 시간에 따른 가격은 오른 봉 빨강, 내린 봉 파랑이다. 격자는 `chart-grid`, 축과 값의 글자는 `caption`과 `text-secondary`다.
- 사용자가 그린 선은 청록이다. 사고판 시점은 먹색 화살표와 "매수", "매도" 글자로 표시해 봉의 색과 섞이지 않게 한다.
- 보기만 하는 차트는 틀 없이 위아래 선만, 도구가 있는 차트는 1px 테두리 안에 도구 줄을 둔다. 고른 도구는 옅은 청록 바탕이다.
- 불러오기 전과 뒤에 아래 내용이 크게 밀리지 않도록 자리를 미리 잡는다. 비어 있음과 오류도 그 자리에 보인다.
- 마우스 휠은 페이지 스크롤에 쓰고, 확대는 버튼으로도 할 수 있게 한다.
- TradingView 로고와 링크를 지우거나 가리지 않는다.

## Do's and Don'ts

### Do:

- **Do** 새 화면을 만들 때 메뉴, 위 줄, 항목 이름 칸, 구역 선을 그대로 쓰고 내용만 바꾼다.
- **Do** 색, 글자, 간격은 테마 값으로 쓴다.
- **Do** 존댓말로 짧게 쓰고, 버튼에는 하는 일을 적는다("저장", "종목 추가").
- **Do** 1440px과 375px에서 넘침, 잘림, 줄바꿈을 확인한다.

### Don't:

- **Don't** 구역을 카드, 그림자, 색 바탕으로 감싸지 않는다.
- **Don't** 메뉴와 본문 사이의 세로 선을 없애거나 중간에서 끊지 않는다.
- **Don't** 청록 말고 새 강조색을 더하거나 그라데이션, 반투명 유리 효과를 쓰지 않는다.
- **Don't** 이익의 빨강(`#c81e34`)을 오류나 삭제에, 손실의 파랑(`#1f4fd1`)을 링크나 안내에 쓰지 않는다.
- **Don't** 정해진 단계에 없는 글자 크기나 다른 글꼴을 쓰지 않는다.
- **Don't** 어두운 테마를 만들지 않는다.
