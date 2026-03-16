# PosterScript Specification v0.1

PosterScript는 LLM이 포스터를 생성하고 수정하기 위한 선언형 텍스트 포맷입니다.
렌더러가 `.poster` 파일을 읽어 브라우저에 시각화하고, PNG로 내보낼 수 있습니다.

## 설계 원칙

1. **LLM 친화적** — 의미론적 키워드, 픽셀 계산 불필요
2. **결정론적** — 같은 파일 = 항상 같은 결과
3. **부분 수정 가능** — 텍스트 한 줄 바꿔도 전체가 유지됨
4. **플랫폼 독립** — 특정 서비스에 종속 없음

---

## 파일 구조

```
@canvas
  size: 800x1100

@bg
  color: #0a0010

@image
  id: hero
  src: https://...
  x: 0  y: 0  w: 100%  h: 60%

@text
  id: headline
  @editable
  content: 포스터 제목
  x: 40  y: 640
  size: 64
  color: #ffffff
```

- 파일은 `@블록`의 연속입니다
- 각 블록은 `@타입`으로 시작하고, 들여쓴 `key: value` 속성이 따라옵니다
- 다음 `@블록`이 시작되면 이전 블록이 끝납니다
- `//`로 시작하는 줄은 주석입니다

---

## 블록 타입

### `@canvas` (필수, 첫 번째)

캔버스 크기를 정의합니다.

| 속성 | 타입 | 필수 | 설명 |
|------|------|------|------|
| size | `WxH` | ✓ | 캔버스 크기 (px) |

```
@canvas
  size: 800x1100
```

---

### `@bg`

배경색 또는 배경 이미지를 설정합니다.

| 속성 | 타입 | 기본값 | 설명 |
|------|------|--------|------|
| color | hex \| rgb() \| linear-gradient() | #ffffff | 배경색 |
| image | url | — | 배경 이미지 URL |
| opacity | 0–1 | 1 | 투명도 |

```
@bg
  color: #0a0010

@bg
  color: linear-gradient(to bottom, #1a0030, #000010)

@bg
  image: https://example.com/bg.jpg
  opacity: 0.5
```

---

### `@image`

이미지 요소입니다.

| 속성 | 타입 | 필수 | 기본값 | 설명 |
|------|------|------|--------|------|
| id | string | ✓ | — | 고유 식별자 |
| src | url | ✓ | — | 이미지 URL |
| x | px \| % | ✓ | — | 좌측 위치 |
| y | px \| % | ✓ | — | 상단 위치 |
| w | px \| % | ✓ | — | 너비 |
| h | px \| % | ✓ | — | 높이 |
| fit | cover \| contain \| fill | — | cover | object-fit |
| opacity | 0–1 | — | 1 | 투명도 |
| radius | px | — | 0 | 모서리 둥글기 |

```
@image
  id: hero-photo
  src: https://example.com/concert.jpg
  x: 0  y: 0
  w: 100%  h: 65%
  fit: cover
  opacity: 0.8
```

---

### `@text`

텍스트 요소입니다. `@editable` 플래그가 있으면 LLM이 `content`만 수정합니다.

| 속성 | 타입 | 필수 | 기본값 | 설명 |
|------|------|------|--------|------|
| id | string | ✓ | — | 고유 식별자 |
| content | string | ✓ | — | 텍스트 내용 (`\n`으로 줄바꿈) |
| x | px \| % | ✓ | — | 좌측 위치 |
| y | px \| % | ✓ | — | 상단 위치 |
| w | px \| % | — | auto | 너비 (없으면 텍스트 길이) |
| h | px \| % | — | auto | 높이 (없으면 텍스트 높이) |
| font | string | — | sans-serif | 폰트명 (Google Fonts) |
| size | number (px) | — | 16 | 폰트 크기 |
| weight | 100–900 \| bold \| normal | — | 400 | 굵기 |
| color | hex \| rgb() \| rgba() | — | #000000 | 글자색 |
| align | left \| center \| right | — | left | 가로 정렬 |
| valign | top \| middle \| bottom | — | top | 세로 정렬 (h 있을 때) |
| line-height | number | — | 1.35 | 행간 배수 |
| tracking | number (px) | — | 0 | 자간 |
| uppercase | true \| false | — | false | 대문자 변환 |
| opacity | 0–1 | — | 1 | 투명도 |
| bg | hex \| rgb() | — | — | 텍스트 배경색 |
| radius | px | — | 0 | 배경 모서리 (bg 있을 때) |

**플래그**
- `@editable` — LLM이 `content` 값만 수정할 수 있음을 표시. 다른 속성은 건드리지 않음.

```
@text
  id: artist-name
  @editable
  content: NOVA ECLIPSE
  x: 40  y: 620
  w: 500
  font: Bebas Neue
  size: 72
  color: #ffffff
  tracking: 3
  uppercase: true

@text
  id: cta-button
  @editable
  content: 티켓 구매하기
  x: 40  y: 980
  w: 200  h: 52
  font: Noto Sans KR
  size: 15
  color: #ffffff
  weight: 600
  align: center
  valign: middle
  bg: #7c3aff
  radius: 8
```

---

### `@shape`

도형(사각형) 요소입니다.

| 속성 | 타입 | 필수 | 기본값 | 설명 |
|------|------|------|--------|------|
| id | string | ✓ | — | 고유 식별자 |
| x | px \| % | ✓ | — | 좌측 위치 |
| y | px \| % | ✓ | — | 상단 위치 |
| w | px \| % | ✓ | — | 너비 |
| h | px \| % | ✓ | — | 높이 |
| fill | hex \| rgb() \| linear-gradient() | — | transparent | 채우기 색 |
| radius | px | — | 0 | 모서리 둥글기 |
| opacity | 0–1 | — | 1 | 투명도 |
| border | string | — | — | 테두리 (예: `1px solid #fff`) |

```
@shape
  id: accent-line
  x: 40  y: 600
  w: 60  h: 4
  fill: #7c3aff
  radius: 2

@shape
  id: dark-overlay
  x: 0  y: 50%
  w: 100%  h: 50%
  fill: linear-gradient(to bottom, transparent, #000000)
```

---

## 좌표 · 단위

| 표기 | 의미 |
|------|------|
| `40` | 40px |
| `40%` | 캔버스 너비(x, w) 또는 높이(y, h)의 40% |
| `100%` | 전체 너비 또는 높이 |

- `x`, `w` → 캔버스 너비 기준
- `y`, `h` → 캔버스 높이 기준

---

## 멀티라인 content

`\n`으로 줄바꿈을 표현합니다:

```
@text
  id: headline
  @editable
  content: 인공지능의\n미래를 만나다
```

---

## 렌더링 순서

블록이 선언된 순서대로 그립니다 (나중에 선언된 블록이 위에 그려짐).

---

## LLM 사용 가이드

### 포스터 생성

자연어 요청을 받으면 전체 `.poster` 파일을 생성합니다.

```
// 콘서트 포스터 예시
@canvas
  size: 800x1100

@bg
  color: #070010

@image
  id: hero
  src: https://images.unsplash.com/photo-1493225457124?w=800
  x: 0  y: 0  w: 100%  h: 60%
  fit: cover
  opacity: 0.75

@shape
  id: gradient-fade
  x: 0  y: 45%  w: 100%  h: 55%
  fill: linear-gradient(to bottom, transparent, #070010 60%)

@shape
  id: accent
  x: 40  y: 640  w: 56  h: 4
  fill: #a855f7
  radius: 2

@text
  id: artist
  @editable
  content: NOVA ECLIPSE
  x: 40  y: 656
  font: Bebas Neue
  size: 80
  color: #ffffff
  tracking: 2

@text
  id: date
  @editable
  content: 2025년 9월 20일 토요일
  x: 40  y: 762
  font: Noto Sans KR
  size: 16
  color: rgba(255,255,255,0.6)

@text
  id: venue
  @editable
  content: 올림픽공원 체조경기장
  x: 40  y: 788
  font: Noto Sans KR
  size: 14
  color: rgba(255,255,255,0.4)

@text
  id: cta
  @editable
  content: 티켓 예매
  x: 40  y: 1020
  w: 160  h: 48
  font: Noto Sans KR
  size: 15
  weight: 600
  color: #ffffff
  align: center
  valign: middle
  bg: #a855f7
  radius: 6
```

### 부분 수정

`@editable` 블록의 `content` 값만 바꿉니다. 다른 속성(x, y, size, color 등)은 절대 변경하지 않습니다.

**요청: "아티스트 이름을 SOLAR WINDS로 바꿔줘"**
```
// 수정 전
@text
  id: artist
  @editable
  content: NOVA ECLIPSE

// 수정 후 (content만 변경, 나머지 속성은 그대로)
@text
  id: artist
  @editable
  content: SOLAR WINDS
```

**요청: "날짜를 10월 5일 일요일로 바꿔줘"**
```
// content: 2025년 9월 20일 토요일
// →
// content: 2025년 10월 5일 일요일
```

### 금지 사항

- `@editable`이 없는 블록의 속성 변경 금지
- 레이아웃(x, y, w, h) 무단 변경 금지
- id 변경 금지
- 이미지 src 무단 변경 금지 (명시적 요청 시에만)
