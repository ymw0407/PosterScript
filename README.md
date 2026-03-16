# PosterScript

> LLM이 포스터를 생성하고, 텍스트만 정확히 수정하고, PNG로 내보내는 오픈 포맷

---

## 왜 PosterScript인가

| 방법 | 문제점 |
|------|--------|
| AI 이미지 생성 | 글자 하나 바꾸면 전체 재생성, 디자인이 달라짐 |
| HTML/CSS 생성 | AI가 레이아웃 계산 실수, 픽셀 단위 오류 잦음 |
| **PosterScript** | `.poster` 파일이 상태로 존재 → `content`만 수정, 디자인 유지 |

## 동작 방식

```
사용자: "콘서트 포스터 만들어줘"
  → Claude가 .poster 파일 생성

사용자: "날짜를 9월로 바꿔줘"
  → Claude가 해당 @text의 content만 수정
  → 렌더러가 그 줄만 업데이트
  → 나머지 디자인 그대로 유지

사용자: "PNG로 저장해줘"
  → exportPNG() → 다운로드
```

## 파일 구조

```
posterscript/
├── docs/
│   ├── SPEC.md              # 언어 스펙
│   ├── LLM_SYSTEM_PROMPT.md # AI 앱 연동용 시스템 프롬프트
│   └── START_PROMPT.md      # Claude Code 개발 시작 프롬프트
├── packages/
│   ├── parser/              # @posterscript/parser
│   ├── renderer/            # @posterscript/renderer
│   ├── cli/                 # posterscript CLI
│   └── share-server/        # 공유 링크 API 서버
├── playground/              # 웹 데모
├── examples/                # 예시 .poster 파일
│   ├── concert.poster
│   ├── product.poster
│   └── minimal.poster
└── CLAUDE.md                # Claude Code 컨텍스트
```

## 로컬 개발

```bash
pnpm install

# 터미널 1: share-server (포트 4000)
pnpm --filter @posterscript/share-server dev

# 터미널 2: playground (포트 5173)
pnpm dev

# CLI로 포스터 생성 (ANTHROPIC_API_KEY 필요)
npx posterscript generate "미니멀 재즈 포스터" --open
```

## 배포

### share-server (Railway)

```bash
# 1. share-server 빌드
pnpm --filter @posterscript/share-server build

# 2. Railway CLI로 배포
cd packages/share-server
railway up

# 3. 환경변수 설정 (Railway 대시보드)
PORT=4000
PLAYGROUND_URL=https://your-playground.vercel.app
```

### share-server (Docker)

```bash
# 프로젝트 루트에서 빌드
pnpm --filter @posterscript/share-server build
docker build -f packages/share-server/Dockerfile -t posterscript-share .
docker run -p 4000:4000 -e PLAYGROUND_URL=https://your-playground.vercel.app posterscript-share
```

### playground (Vercel / Netlify)

```bash
# 빌드
pnpm build

# 환경변수 설정
VITE_SHARE_SERVER_URL=https://your-server.railway.app
```

배포된 playground는 `dist/` 디렉토리를 정적 호스팅하면 됩니다.

### 환경변수 요약

| 변수 | 사용처 | 기본값 | 설명 |
|------|--------|--------|------|
| `PORT` | share-server | `4000` | 서버 포트 |
| `PLAYGROUND_URL` | share-server | `http://localhost:5173` | 공유 링크에 포함될 playground URL |
| `VITE_SHARE_SERVER_URL` | playground | `http://localhost:4000` | playground가 호출할 share-server URL |
| `SHARE_SERVER_URL` | CLI | `http://localhost:4000` | CLI가 호출할 share-server URL |
| `ANTHROPIC_API_KEY` | CLI | — | Claude API 키 (`generate` 명령어용) |

`.env.example` 파일을 복사해서 `.env`로 만들어 사용하세요.

## LLM 연동

`docs/LLM_SYSTEM_PROMPT.md`의 내용을 시스템 프롬프트로 사용하면
Claude, ChatGPT 모두 즉시 PosterScript 포맷으로 포스터를 생성합니다.

## 언어 스펙

`docs/SPEC.md` 참조

### 빠른 예시

```
@canvas
  size: 800x1100

@bg
  color: #070010

@image
  id: hero
  src: https://images.unsplash.com/photo-1493225457124?w=800
  x: 0  y: 0  w: 100%  h: 60%
  fit: cover

@text
  id: title
  @editable
  content: 포스터 제목
  x: 40  y: 640
  font: Bebas Neue
  size: 80
  color: #ffffff
```
