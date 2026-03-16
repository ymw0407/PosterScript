# 단계 A: 공유 서버 구현

packages/ 안에 @posterscript/share-server 패키지를 추가해줘.

## 역할

.poster 파일 내용을 받아서 짧은 ID를 발급하고,
playground가 그 ID로 내용을 조회할 수 있는 간단한 REST API 서버.

## 기술 스택

- Hono (경량 웹 프레임워크, pnpm add hono)
- 저장소: 일단 메모리 Map으로 시작 (나중에 Redis/DB 교체 쉽게)
- 포트: 4000

## API

### POST /share

요청:

```json
{ "content": ".poster 파일 전체 내용 (string)" }
```

응답:

```json
{
  "id": "aB3xK9",
  "url": "http://localhost:5173/playground?p=aB3xK9"
}
```

- id: nanoid로 6자리 생성 (pnpm add nanoid)
- content를 메모리 Map에 저장
- 24시간 후 만료 (setTimeout으로 Map에서 삭제)

### GET /share/:id

응답:

```json
{ "content": ".poster 파일 전체 내용" }
```

- 없는 id면 404

### CORS

모든 origin 허용 (playground에서 호출하므로)

## 파일 구조

```
packages/share-server/
├── src/
│   └── index.ts
└── package.json
```

## package.json scripts

```json
{
  "dev": "tsx watch src/index.ts",
  "start": "node dist/index.js",
  "build": "tsup src/index.ts"
}
```

구현 후 pnpm --filter @posterscript/share-server dev 로 실행 확인.
서버가 뜨면 다음 단계로 넘어가기 전에 알려줘.

---

# 단계 B: playground 연동

playground에서 share-server를 활용하도록 수정해줘.

## 1. URL 파라미터 로딩

페이지 로드 시 URL에 ?p=[id]가 있으면:

- GET http://localhost:4000/share/[id] 호출
- 응답의 content를 에디터에 setValue()
- 즉시 render() 호출
- 로딩 중에는 "불러오는 중..." 표시

## 2. "링크 공유" 버튼

topbar에 PNG 저장 버튼 옆에 추가.
클릭 시:

- POST http://localhost:4000/share 로 현재 에디터 내용 전송
- 응답받은 url을 클립보드에 복사
- 버튼 텍스트 잠깐 "복사됨!" 으로 변경 후 원래대로

## 환경변수

VITE_SHARE_SERVER_URL=http://localhost:4000
(배포 시 실제 서버 URL로 교체할 수 있게)

---

# 단계 C: CLI generate 연동

packages/cli/src/generate.ts 에서
포스터 생성 후 자동으로 share-server에 업로드하도록 수정.

## 변경사항

생성 완료 후:

1. SHARE_SERVER_URL 환경변수 확인 (없으면 http://localhost:4000)
2. POST /share 로 생성된 .poster 내용 전송
3. 응답받은 url 출력:

```
✓ poster.poster 생성됨

▶ playground에서 확인:
  http://localhost:5173/playground?p=aB3xK9

  (링크는 24시간 후 만료됩니다)
```

4. --open 플래그 있으면 브라우저 자동 오픈 (open 패키지 사용)

---

# 단계 D: Claude 커맨드용 엔드포인트 추가

share-server에 엔드포인트 하나 더 추가:

### GET /share/:id/raw

Content-Type: text/plain 으로 .poster 내용만 반환.
(Claude가 링크로 걸 때 미리보기 용도)

그리고 POST /share 응답에 raw_url도 추가:

```json
{
  "id": "aB3xK9",
  "url": "http://localhost:5173/playground?p=aB3xK9",
  "raw_url": "http://localhost:4000/share/aB3xK9/raw"
}
```

---

# 단계 E: 배포 설정

share-server를 Railway 또는 Render에 배포할 수 있도록
Dockerfile 또는 설정 파일 추가.

## Dockerfile

```dockerfile
FROM node:20-alpine
WORKDIR /app
COPY packages/share-server/package.json .
RUN npm install
COPY packages/share-server/dist ./dist
CMD ["node", "dist/index.js"]
```

## 환경변수 목록 정리 (.env.example)

```
# share-server
PORT=4000
SHARE_SERVER_URL=https://your-server.railway.app

# playground (Vite)
VITE_SHARE_SERVER_URL=https://your-server.railway.app

# CLI
SHARE_SERVER_URL=https://your-server.railway.app
ANTHROPIC_API_KEY=sk-ant-...
```

README.md에 배포 방법 섹션 추가:

- Railway 배포 방법 (railway up)
- 환경변수 설정 방법
- playground와 share-server URL 연결 방법

모든 단계 완료 후 전체 흐름 테스트:

1. pnpm --filter share-server dev (4000 포트)
2. pnpm dev (playground 5173 포트)
3. posterscript generate "미니멀 포스터" --open
4. 브라우저에서 playground 자동 오픈 + 렌더링 확인
5. "링크 공유" 버튼 클릭 → URL 클립보드 복사 확인
