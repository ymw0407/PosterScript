# Parser Rules

packages/parser/ 작업 시 적용됩니다.

## 핵심 규칙

- **Zero dependencies** — package.json의 dependencies는 비워야 함. devDependencies만 허용
- 파서는 절대 throw하지 않음. 모르는 블록/속성은 무시하고 계속 파싱
- 모든 파싱 결과는 `ParseResult<PosterAST>` 타입으로 반환

## 타입 구조

```typescript
type ParseResult<T> = { ok: true; value: T } | { ok: false; errors: ParseError[] }

interface PosterAST {
  canvas: { width: number; height: number }
  blocks: Block[]
}

type Block = BgBlock | ImageBlock | TextBlock | ShapeBlock

interface TextBlock {
  type: 'text'
  id: string
  editable: boolean
  x: number
  y: number
  w: number | null
  h: number | null
  content: string
  font: string
  size: number
  weight: string
  color: string
  align: 'left' | 'center' | 'right'
  valign: 'top' | 'middle' | 'bottom'
  lineHeight: number
  tracking: number
  uppercase: boolean
  opacity: number
  bg: string | null
  radius: number
}
```

## % 단위 처리

파싱 시점에 px로 변환:
- x, w → canvas.width * (value / 100)
- y, h → canvas.height * (value / 100)

## 테스트 요구사항

모든 블록 타입에 대해:
- 정상 파싱
- % 단위 변환
- 누락된 선택 속성 → 기본값 적용
- 알 수 없는 속성 → 무시 (에러 없음)
- @editable 플래그 인식
- 멀티라인 content (\n)
