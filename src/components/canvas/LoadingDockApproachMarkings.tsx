import { Group, Line } from 'react-konva'
import { SCALE } from '@/constants'
import { loadingDockApproachAreas } from '@/lib/loadingDocks'
import type { Floorplan, LoadingDock, Point } from '@/types'

const HATCH_SPACING_MM = 900
const HATCH_COLOUR = '#facc15'

function hatchSegments(outline: Point[]) {
  const xs = outline.map((point) => point.x)
  const ys = outline.map((point) => point.y)
  const minX = Math.min(...xs)
  const maxX = Math.max(...xs)
  const minY = Math.min(...ys)
  const maxY = Math.max(...ys)
  const segments: number[][] = []

  for (let sum = minX + minY; sum <= maxX + maxY; sum += HATCH_SPACING_MM) {
    const hits: Point[] = []
    const add = (point: Point) => {
      if (point.x < minX - 1 || point.x > maxX + 1 || point.y < minY - 1 || point.y > maxY + 1) return
      if (!hits.some((hit) => Math.hypot(hit.x - point.x, hit.y - point.y) < 1)) hits.push(point)
    }
    add({ x: minX, y: sum - minX })
    add({ x: maxX, y: sum - maxX })
    add({ x: sum - minY, y: minY })
    add({ x: sum - maxY, y: maxY })
    if (hits.length < 2) continue
    const [start, end] = hits.sort((a, b) => a.x - b.x || a.y - b.y)
    segments.push([start.x * SCALE, start.y * SCALE, end.x * SCALE, end.y * SCALE])
  }
  return segments
}

export function LoadingDockApproachMarkings({
  floorplan,
  docks,
}: {
  floorplan: Floorplan
  docks: LoadingDock[]
}) {
  const areas = loadingDockApproachAreas(floorplan, docks)

  return (
    <Group listening={false}>
      {areas.map((outline, index) => {
        const polygon = outline.flatMap((point) => [point.x * SCALE, point.y * SCALE])
        return (
          <Group
            key={index}
            clipFunc={(context) => {
              context.beginPath()
              context.moveTo(polygon[0], polygon[1])
              for (let point = 2; point < polygon.length; point += 2) context.lineTo(polygon[point], polygon[point + 1])
              context.closePath()
            }}
          >
            {hatchSegments(outline).map((points, stripe) => (
              <Line key={stripe} points={points} stroke={HATCH_COLOUR} strokeWidth={3} strokeScaleEnabled={false} opacity={0.9} />
            ))}
            <Line points={polygon} closed stroke={HATCH_COLOUR} strokeWidth={2} strokeScaleEnabled={false} opacity={0.95} />
          </Group>
        )
      })}
    </Group>
  )
}
