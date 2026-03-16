# Renderer Rules

packages/renderer/ 및 playground/ 작업 시 적용됩니다.

## 핵심 규칙

- **Vanilla JS 전용** — React, Vue 등 프레임워크 사용 금지
- 렌더링은 절대좌표(position: absolute) 기반
- 캔버스는 고정 픽셀 크기, 외부에서 scale로 조절
- 폰트는 Google Fonts API로 동적 로드

## 렌더링 구조

```
<div id="poster-canvas" style="position:relative; width:{W}px; height:{H}px; overflow:hidden">
  <!-- @bg -->
  <div class="ps-bg" ...>
  <!-- @image -->
  <img class="ps-image" style="position:absolute; left:{x}px; top:{y}px; ...">
  <!-- @shape -->
  <div class="ps-shape" style="position:absolute; ...">
  <!-- @text -->
  <div class="ps-text" style="position:absolute; ...">텍스트 내용</div>
</div>
```

## @editable 텍스트 동작

- `data-editable="true"` 속성 추가
- 클릭 → outline 표시 (편집 가능 표시)
- 더블클릭 → contentEditable=true, 커서 배치
- blur / ESC → 편집 종료, `onEdit(id, newContent)` 콜백 호출

## PNG 내보내기

html2canvas 또는 dom-to-image-more 사용:
```javascript
export async function exportPNG(canvas: HTMLElement, scale = 2): Promise<Blob>
```

## 폰트 로딩

Google Fonts URL로 동적 로드, 렌더링 전 fonts.ready 대기:
```javascript
async function loadFont(fontName: string): Promise<void>
```
