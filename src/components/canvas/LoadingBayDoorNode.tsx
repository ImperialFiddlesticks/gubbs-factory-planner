import { Circle, Group, Line } from 'react-konva'
import { SCALE } from '@/constants'
import { loadingDockPerimeter, loadingDockPointAt, loadingDockSpans, nearestLoadingDockPosition } from '@/lib/loadingDocks'
import { CANVAS, COLORS } from '@/theme'
import { usePlanner } from '@/store'
import type { Floorplan, LoadingBayDoor } from '@/types'

export function LoadingBayDoorNode({
  door,
  floorplan,
  selected,
  interactive,
  fit,
}: {
  door: LoadingBayDoor
  floorplan: Floorplan
  selected: boolean
  interactive: boolean
  fit: number
}) {
  const select = usePlanner((state) => state.select)
  const update = usePlanner((state) => state.updateLoadingBayDoor)
  const spans = loadingDockSpans(door, floorplan)
  if (!spans.length) return null
  const colour = selected ? CANVAS.selected : COLORS.blue
  const perimeter = loadingDockPerimeter(floorplan)
  const startOffset = ((door.boundaryOffsetMm - door.widthMm / 2) % perimeter + perimeter) % perimeter
  const endOffset = (startOffset + door.widthMm) % perimeter
  const startPoint = loadingDockPointAt(floorplan, startOffset)
  const endPoint = loadingDockPointAt(floorplan, endOffset)
  const middle = loadingDockPointAt(floorplan, door.boundaryOffsetMm)
  const offsetAt = (node: { x: () => number; y: () => number }) =>
    nearestLoadingDockPosition(node.x() / SCALE, node.y() / SCALE, floorplan)?.offsetMm
  const moveDoor = (node: { x: () => number; y: () => number }) => {
    const offset = offsetAt(node)
    if (offset !== undefined) update(door.id, { boundaryOffsetMm: offset })
  }
  const resizeFromStart = (node: { x: () => number; y: () => number }) => {
    const offset = offsetAt(node)
    if (offset === undefined) return
    const widthMm = (endOffset - offset + perimeter) % perimeter
    if (widthMm > 0) update(door.id, { boundaryOffsetMm: (offset + widthMm / 2) % perimeter, widthMm })
  }
  const resizeFromEnd = (node: { x: () => number; y: () => number }) => {
    const offset = offsetAt(node)
    if (offset === undefined) return
    const widthMm = (offset - startOffset + perimeter) % perimeter
    if (widthMm > 0) update(door.id, { boundaryOffsetMm: (startOffset + widthMm / 2) % perimeter, widthMm })
  }

  return (
    <Group
      id={door.id}
      name="loading-bay-door"
      listening={interactive}
      onClick={(event) => { event.cancelBubble = true; select(door.id) }}
      onTap={(event) => { event.cancelBubble = true; select(door.id) }}
      onMouseEnter={(event) => { if (interactive) event.target.getStage()?.container().style && (event.target.getStage()!.container().style.cursor = 'pointer') }}
      onMouseLeave={(event) => { if (interactive) event.target.getStage()?.container().style && (event.target.getStage()!.container().style.cursor = '') }}
    >
      {spans.map((span, index) => {
        const points = [span.start.x * SCALE, span.start.y * SCALE, span.end.x * SCALE, span.end.y * SCALE]
        return (
          <Group key={index}>
            <Line points={points} stroke={CANVAS.floor} strokeWidth={12} strokeScaleEnabled={false} lineCap="butt" hitStrokeWidth={16} />
            <Line points={points} stroke={colour} strokeWidth={selected ? 6 : 5} strokeScaleEnabled={false} lineCap="butt" />
          </Group>
        )
      })}
      {interactive && middle && (
        <Circle
          name="loading-bay-door-move-handle"
          x={middle.x * SCALE}
          y={middle.y * SCALE}
          radius={(selected ? 6 : 4) / fit}
          fill={colour}
          stroke="white"
          strokeWidth={1.5 / fit}
          draggable
          onDragStart={(event) => { event.cancelBubble = true; select(door.id) }}
          onDragEnd={(event) => { event.cancelBubble = true; moveDoor(event.target) }}
          onMouseEnter={(event) => { const container = event.target.getStage()?.container(); if (container) container.style.cursor = 'move' }}
          onMouseLeave={(event) => { const container = event.target.getStage()?.container(); if (container) container.style.cursor = '' }}
        />
      )}
      {interactive && selected && startPoint && endPoint && ([
        { key: 'start', point: startPoint, resize: resizeFromStart },
        { key: 'end', point: endPoint, resize: resizeFromEnd },
      ]).map(({ key, point, resize }) => (
        <Circle
          key={key}
          name="loading-bay-door-resize-handle"
          x={point.x * SCALE}
          y={point.y * SCALE}
          radius={5 / fit}
          fill="white"
          stroke={colour}
          strokeWidth={2 / fit}
          draggable
          onDragStart={(event) => { event.cancelBubble = true; select(door.id) }}
          onDragEnd={(event) => { event.cancelBubble = true; resize(event.target) }}
          onMouseEnter={(event) => { const container = event.target.getStage()?.container(); if (container) container.style.cursor = 'ew-resize' }}
          onMouseLeave={(event) => { const container = event.target.getStage()?.container(); if (container) container.style.cursor = '' }}
        />
      ))}
    </Group>
  )
}
