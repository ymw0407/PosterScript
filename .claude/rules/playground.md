# Playground Rules

playground/ 작업 시 적용됩니다.

## UI 구조

```
┌─────────────────────────────────────────────────────┐
│  topbar: 로고 | 예시 선택 | PNG 내보내기 버튼        │
├──────────────────────┬──────────────────────────────┤
│  왼쪽: .poster 에디터 │  오른쪽: 렌더러 미리보기      │
│  (textarea 또는     │  (실시간 업데이트)             │
│   Monaco Editor)    │                               │
└──────────────────────┴──────────────────────────────┘
```

## 동작 규칙

- 에디터 변경 → 300ms debounce → 렌더러 업데이트
- 렌더러에서 @editable 텍스트 수정 → 에디터의 해당 content 줄 자동 동기화
- 예시 포스터: concert / product / minimal (SPEC.md 예시 기반)
- Ctrl+Enter → 즉시 렌더링

## 예시 파일 위치

examples/concert.poster, examples/product.poster, examples/minimal.poster를 import해서 사용
