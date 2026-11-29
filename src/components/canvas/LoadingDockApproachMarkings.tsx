import { Group, Line } from 'react-konva'
import { SCALE } from '@/constants'
import { loadingDockApproachAreas } from '@/lib/loadingDocks'
import type { Floorplan, LoadingDock, Point } from '@/types'

const HATCH_SPACING_MM = 900
const MIN_HATCH_SPACING_PX = 8
const HATCH_COLOUR = '#facc15'

function hatchSegments(outline: Point[], spacingMm: number) {
  if (outline.length < 4) return []
  const origin = outline[0]
  const along = { x: outline[1].x - origin.x, y: outline[1].y - origin.y }
  const outward = { x: outline[3].x - origin.x, y: outline[3].y - origin.y }
  const width = Math.hypot(along.x, along.y)
  const depth = Math.hypot(outward.x, outward.y)
  if (width <= 0 || depth <= 0) return []
  const u = { x: along.x / width, y: along.y / width }
  const v = { x: outward.x / depth, y: outward.y / depth }
  const segments: number[][] = []

  for (let diagonal = spacingMm; diagonal < width + depth; diagonal += spacingMm) {
    const hits: { along: number; outward: number }[] = []
    const add = (distanceAlong: number, distanceOutward: number) => {
      if (distanceAlong < -1 || distanceAlong > width + 1 || distanceOutward < -1 || distanceOutward > depth + 1) return
      if (!hits.some((hit) => Math.hypot(hit.along - distanceAlong, hit.outward - distanceOutward) < 1)) {
        hits.push({ along: distanceAlong, outward: distanceOutward })
      }
    }
    add(0, diagonal)
    add(width, diagonal - width)
    add(diagonal, 0)
    add(diagonal - depth, depth)
    if (hits.length < 2) continue
    const [start, end] = hits.sort((a, b) => a.along - b.along || a.outward - b.outward)
    const toWorld = (point: { along: number; outward: number }): Point => ({
      x: origin.x + u.x * point.along + v.x * point.outward,
      y: origin.y + u.y * point.along + v.y * point.outward,
    })
    const first = toWorld(start)
    const last = toWorld(end)
    segments.push([first.x * SCALE, first.y * SCALE, last.x * SCALE, last.y * SCALE])
  }
  return segments
}

export function LoadingDockApproachMarkings({
  floorplan,
  docks,
  fit,
}: {
  floorplan: Floorplan
  docks: LoadingDock[]
  fit: number
}) {
  const areas = loadingDockApproachAreas(floorplan, docks)
  // Keep hatch marks separated on screen so several docks do not merge into a
  // solid block of stripes when the user zooms out to see the whole floor.
  const spacingMm = Math.max(HATCH_SPACING_MM, MIN_HATCH_SPACING_PX / Math.max(SCALE * fit, 0.000001))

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
            {hatchSegments(outline, spacingMm).map((points, stripe) => (
              <Line key={stripe} points={points} stroke={HATCH_COLOUR} strokeWidth={3} strokeScaleEnabled={false} opacity={0.9} />
            ))}
            <Line points={polygon} closed stroke={HATCH_COLOUR} strokeWidth={2} strokeScaleEnabled={false} opacity={0.95} />
          </Group>
        )
      })}
    </Group>
  )
}
