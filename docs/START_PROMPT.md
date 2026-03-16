# PosterScript — Claude Code 시작 프롬프트

이 파일을 열어서 내용을 복사한 뒤 `claude` CLI에 붙여넣으세요.
단계별로 진행하며, 각 단계 완료 후 다음 단계로 넘어가세요.

---

## 1단계: 프로젝트 초기화

```
@docs/SPEC.md 를 읽고 PosterScript 언어 스펙을 파악해줘.

그 다음 pnpm workspace 모노레포를 초기화해줘:
- 루트 package.json (workspace 설정)
- packages/parser/package.json (이름: @posterscript/parser, zero deps)
- packages/renderer/package.json (이름: @posterscript/renderer)
- playground/package.json (vite + typescript)
- 공통 tsconfig.base.json

pnpm install까지 실행해줘. 다음 단계로 넘어가기 전에 알려줘.
```

---

## 2단계: 파서 구현

```
packages/parser/ 를 구현해줘.

@docs/SPEC.md 의 스펙을 기반으로:
1. src/types.ts — PosterAST, 모든 Block 타입, ParseResult 타입
2. src/parser.ts — parse(source: string): ParseResult<PosterAST>
   - @canvas, @bg, @image, @text, @shape 블록 파싱
   - % 단위 → px 변환 (canvas 크기 기준)
   - @editable 플래그 인식
   - content의 \n 처리
   - 모르는 블록/속성 무시 (throw 금지)
   - 기본값 적용 (SPEC.md 참조)
3. src/index.ts — 퍼블릭 API export
4. src/__tests__/ — Vitest 테스트
   - 각 블록 타입 파싱 테스트
   - % 단위 변환 테스트
   - @editable 플래그 테스트
   - 누락 속성 기본값 테스트
   - examples/ 폴더의 .poster 파일 3개 파싱 테스트

구현 후 pnpm test:parser 실행해서 통과 확인. 결과 알려줘.
```

---

## 3단계: 렌더러 구현

```
packages/renderer/ 를 구현해줘.

@posterscript/parser 를 사용해서:
1. src/render.ts — renderPoster(source: string, container: HTMLElement, options?) 함수
   - PosterAST를 DOM으로 변환
   - 각 블록을 position: absolute 요소로 렌더링
   - @bg: background-color/image 설정
   - @image: <img> 요소, object-fit 적용
   - @shape: <div> 요소, background/border-radius 적용
   - @text: <div> 요소, 모든 타이포그래피 스타일 적용
   - @editable 블록: data-editable="true", 클릭/더블클릭 편집 동작
   - Google Fonts 동적 로드 (font 속성 기반)
   - \n → 줄바꿈 처리
   - linear-gradient fill 처리
2. src/export.ts — exportPNG(container: HTMLElement, scale?: number): Promise<Blob>
   - html2canvas 또는 dom-to-image-more 사용
3. src/index.ts — 퍼블릭 API export

@editable 텍스트 편집 동작:
- 클릭: outline 표시 (편집 가능 표시)
- 더블클릭: contentEditable=true, 커서 끝에 배치
- blur/ESC: 편집 종료, onEdit(id, newContent) 콜백 호출
- options에 onEdit 콜백 추가

완료 후 알려줘.
```

---

## 4단계: 플레이그라운드 구현

```
playground/ 를 구현해줘.

Vite + Vanilla TypeScript:
1. 레이아웃
   - 상단 topbar: "PosterScript" 로고 | 예시 선택 드롭다운 | "PNG 저장" 버튼
   - 왼쪽 패널: textarea 에디터 (.poster 코드)
   - 오른쪽 패널: 렌더러 미리보기 (자동 스케일)
   - 하단 상태바: 캔버스 크기, 블록 수

2. 동작
   - 에디터 변경 → 300ms debounce → renderPoster() 호출
   - 렌더러에서 @editable 편집 → onEdit 콜백 → 에디터의 해당 content 줄 업데이트
   - Ctrl+Enter → 즉시 렌더링
   - "PNG 저장" → exportPNG() → 파일 다운로드

3. 예시 파일 로드
   - examples/concert.poster, product.poster, minimal.poster를 raw import
   - 드롭다운 선택 시 에디터에 로드 후 즉시 렌더링

4. 반응형 미리보기
   - 오른쪽 패널 크기에 맞게 캔버스 자동 scale
   - scale = panelWidth / canvas.width

디자인: 다크 테마, 모노스페이스 에디터 폰트, 깔끔한 개발자 도구 느낌

완료 후 pnpm dev 실행해서 확인. 결과 알려줘.
```

---

## 5단계: 검증

```
전체 시스템을 검증해줘:

1. examples/concert.poster 로드 → 렌더링 확인
2. @editable 텍스트 수정 → 에디터 동기화 확인
3. PNG 내보내기 동작 확인
4. 다음 시나리오 테스트:
   - concert.poster에서 artist-name content를 "SOLAR WINDS"로 변경
   - 에디터의 해당 줄이 업데이트되는지 확인
   - 다른 블록(x, y, size 등)은 변경 없음 확인

문제 있으면 수정하고, 완료되면 pnpm build 실행해서 빌드 성공 확인.
```
