import { ACCESS_ROAD_WIDTH_MM } from '@/store'
import { ACCESS_ROAD_COLOUR } from '@/components/canvas/TruckLogisticsNodes'
import { useEffect, useRef, useState } from 'react'
import type Konva from 'konva'
import type { KonvaEventObject } from 'konva/lib/Node'
import { Circle, Group, Label, Layer, Line, Rect, Shape, Stage, Tag, Text } from 'react-konva'
import { MapToolbar } from '@/components/MapToolbar'
import { ConveyorEnds } from '@/components/canvas/ConveyorBody'
import { CommentMarkers } from '@/components/canvas/CommentMarkers'
import { ClearanceZone, Machine, MachineBody, type Outline } from '@/components/canvas/MachineNode'
import { GHOST_ID, type DragState } from '@/components/canvas/shared'
import { PillarBody, PillarNode } from '@/components/canvas/PillarNode'
import { WallBody, WallNode } from '@/components/canvas/WallNode'
import { LoadingDockGlyph, LoadingDockNode } from '@/components/canvas/LoadingDockNode'
import { LoadingDockApproachMarkings } from '@/components/canvas/LoadingDockApproachMarkings'
import { LoadingBayNode } from '@/components/canvas/LoadingBayNode'
import { LoadingBayDoorNode } from '@/components/canvas/LoadingBayDoorNode'
import { ForkliftGlyphWithLabel, TruckLogisticsNodes } from '@/components/canvas/TruckLogisticsNodes'
import { ZoneNode, ZoneShape } from '@/components/canvas/ZoneNode'
import { CoverageCircle, UtilityGlyph, UtilityNode } from '@/components/canvas/UtilityNode'
import { PowerLoadTags, SupplyLines } from '@/components/canvas/SupplyLines'
import { supplyLines } from '@/lib/validation'
import { WalkingRoutes } from '@/components/canvas/WalkingRoutes'
import { SCALE } from '@/constants'
import { getMachineType, machineTypeFor } from '@/data/catalog'
import { UTILITY_LAYER, utilityVisible } from '@/data/layers'
import { DEFAULT_PILLAR_SIZE, DEFAULT_WALL_THICKNESS, MIN_WALL_LENGTH } from '@/data/structures'
import { UTILITY_KINDS } from '@/data/utilities'
import { MIN_ZONE_SIZE, ZONE_KINDS, zoneArea } from '@/data/zones'
import { conveyorRuns, snapConveyor, snapMachineToConveyor } from '@/lib/conveyors'
import { keepOnFloor } from '@/lib/placement'
import { floorCorners } from '@/lib/floorShapes'
import { DEFAULT_LOADING_DOCK_DEPTH_MM, DEFAULT_LOADING_DOCK_HEIGHT_MM, DEFAULT_LOADING_DOCK_WIDTH_MM, loadingDockBounds, loadingDockIssue, loadingDockPointAt, nearestLoadingDockPosition } from '@/lib/loadingDocks'
import { DEFAULT_WAREHOUSE_DOOR_WIDTH_MM, LOADING_BAY_DRAW_MARGIN_MM, MIN_LOADING_BAY_SIZE_MM, loadingBayBounds, loadingBayCentroid, loadingBayContainsRect, loadingBayIssue, loadingBayWorldBounds, nearestLoadingBayForDoor } from '@/lib/loadingBays'
import { DEFAULT_BARRIER_THICKNESS_MM, DEFAULT_FORKLIFT_ROUTE_WIDTH_MM, DEFAULT_PEDESTRIAN_ROUTE_WIDTH_MM, boundaryEntryProblem, crossingPlacementAt, findTruckLogisticsIssues, forkliftFootprint, isValidLogisticsPolygon, pathOverlapsOuterWall, pathOverlapsWalls, pedestrianRouteOverlapsTruckRoute, safetyBarrierBlocksLoadingDockApproach } from '@/lib/truckLogistics'
import {
  bodyBox,
  bodyRect,
  boxesOverlap,
  pillarBox,
  snapToWall,
  straightenWall,
  wallBox,
  wallLength,
  type Box,
} from '@/lib/geometry'
import { findLayoutIssues, idsWithIssues, needsByMachine } from '@/lib/validation'
import { useElementSize } from '@/lib/useElementSize'
import { markPlaced, wobble } from '@/lib/animations'
import { CommentBubble } from '@/components/CommentBubble'
import { MapLegend } from '@/components/MapLegend'
import { SupplyChainOverlay } from '@/components/canvas/SupplyChainOverlay'
import { playSound } from '@/lib/sound'
import { usePlanner, type Placing, type PlannerState } from '@/store'
import { CANVAS, CANVAS_MONO_FONT } from '@/theme'
import type { Floorplan, ForkliftInstance, LoadingBay, LoadingBayDoor, LoadingDock, MachineInstance, Pillar, Point, TruckType, Utility, Wall, Zone, ZoneKind } from '@/types'

interface FloorCanvasProps {
  floorplan: Floorplan | null
}

export function FloorCanvas({ floorplan }: FloorCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const size = useElementSize(containerRef)
  const placing = usePlanner((s) => s.placing)
  const [placementError, setPlacementError] = useState<{ placing: Placing; message: string } | null>(null)
  const [gripenCursorActive, setGripenCursorActive] = useState(false)
  const gripenCursorImage = useRef<HTMLImageElement>(null)
  const gripenCursorPosition = useRef<Point>({ x: 0, y: 0 })

  return (
    <main
      ref={containerRef}
      data-guide-target="floor"
      className={`planner-canvas relative min-h-0 min-w-0 overflow-hidden ${placing && gripenCursorActive ? 'gripen-cursor-active' : ''}`}
      style={{ backgroundColor: CANVAS.background }}
      onMouseMove={(event) => {
        const target = event.target
        if (!(target instanceof Element) || !target.closest('.konvajs-content')) {
          setGripenCursorActive(false)
          return
        }
        const bounds = event.currentTarget.getBoundingClientRect()
        gripenCursorPosition.current = { x: event.clientX - bounds.left, y: event.clientY - bounds.top }
        const { x, y } = gripenCursorPosition.current
        gripenCursorImage.current?.style.setProperty('transform', `translate3d(${x - 9}px, ${y - 9}px, 0)`)
        setGripenCursorActive(true)
      }}
      onMouseLeave={() => setGripenCursorActive(false)}
    >
      {floorplan && size.width > 0 && <FloorStage key={floorplan.id} floorplan={floorplan} size={size} onPlacementError={(message) => { if (placing) setPlacementError({ placing, message }) }} />}
      {placing && gripenCursorActive && <img
        ref={gripenCursorImage}
        src="/gripen-cursor.png"
        alt=""
        aria-hidden="true"
        draggable={false}
        className="pointer-events-none absolute left-0 top-0 z-50 h-[51px] w-14 select-none object-contain will-change-transform"
        style={{ transform: `translate3d(${gripenCursorPosition.current.x - 9}px, ${gripenCursorPosition.current.y - 9}px, 0)` }}
      />}
      <PlacingHint error={placementError?.placing === placing ? placementError.message : null} />
    </main>
  )
}

function placingName(p: Placing) {
  if (p.kind === 'machine') return getMachineType(p.typeId)?.name
  if (p.kind === 'forklift') return 'forklift'
  if (p.kind === 'pillar') return 'Pillar'
  if (p.kind === 'wall') return 'Wall'
  if (p.kind === 'zone') return ZONE_KINDS[p.zoneKind].name
  if (p.kind === 'loadingDock') return 'Loading dock'
  if (p.kind === 'loadingBay') return 'Loading bay'
  if (p.kind === 'loadingBayDoor') return 'Warehouse door'
  if (p.kind === 'logistics-path') return p.logisticsKind === 'truck-route' ? 'forklift route' : p.logisticsKind === 'access-road' ? 'access road' : p.logisticsKind === 'pedestrian-route' ? 'pedestrian route' : 'safety barrier'
  if (p.kind === 'logistics-rectangle') return 'forklift parking spot'
  if (p.kind === 'barrier-clearance') return 'protected keep-clear area'
  if (p.kind === 'logistics-point') return p.logisticsKind === 'crossing' ? 'pedestrian crossing' : `${p.logisticsKind.replaceAll('-', ' ')} station`
  return UTILITY_KINDS[p.utilityKind].name
}

/** Instruction strip shown at the top of the work area while placing. */
function PlacingHint({ error }: { error: string | null }) {
  const placing = usePlanner((s) => s.placing)
  const commentDraft = usePlanner((s) => s.commentDraft)
  if (commentDraft) {
    return (
      <div className="pointer-events-none absolute top-3 left-1/2 -translate-x-1/2 rounded-md bg-foreground/90 px-3 py-1.5 text-xs text-background shadow">
        Pin comment on the floor · Click a location · Esc to cancel
      </div>
    )
  }
  if (!placing) return null
  if (placing.kind === 'zone') {
    return (
      <div className="pointer-events-none absolute top-3 left-1/2 -translate-x-1/2 rounded-md bg-foreground/90 px-3 py-1.5 text-xs text-background shadow">
        Drawing a <span className="font-semibold">{ZONE_KINDS[placing.zoneKind].name}</span> zone · Press and
        drag on the floor · Esc or right-click to cancel
      </div>
    )
  }
  if (placing.kind === 'wall') {
    return (
      <div className="pointer-events-none absolute top-3 left-1/2 -translate-x-1/2 rounded-md bg-foreground/90 px-3 py-1.5 text-xs text-background shadow">
        Drawing a <span className="font-semibold">Wall</span> ·{' '}
        {placing.start ? 'Click to set the end' : 'Click to set the start'} · Esc or right-click to
        cancel
      </div>
    )
  }
  if (placing.kind === 'loadingDock') {
    return (
      <div className="pointer-events-none absolute top-3 left-1/2 -translate-x-1/2 rounded-md bg-foreground/90 px-3 py-1.5 text-xs text-background shadow">
        Placing a <span className="font-semibold">Loading dock</span> · Click the outer boundary · Red preview means it overlaps another dock · Esc to cancel
      </div>
    )
  }
  if (placing.kind === 'loadingBayDoor') {
    return <div className={`pointer-events-none absolute top-3 left-1/2 -translate-x-1/2 rounded-md px-3 py-1.5 text-xs shadow ${error ? 'bg-destructive text-destructive-foreground' : 'bg-foreground/90 text-background'}`}>
      Click the hall wall to place a <span className="font-semibold">Warehouse door</span>. The nearest loading bay will connect automatically · Esc to cancel
      {error && <span className="ml-2">{error}</span>}
    </div>
  }
  if (placing.kind === 'loadingBay') {
    return (
      <div className={`pointer-events-none absolute top-3 left-1/2 -translate-x-1/2 rounded-md px-3 py-1.5 text-xs shadow ${error ? 'bg-destructive text-destructive-foreground' : 'bg-foreground/90 text-background'}`}>
        {placing.drawMode === 'rectangle'
          ? <>Draw a <span className="font-semibold">Loading bay</span> · Press and drag from one corner to the opposite · Esc to cancel</>
          : <>Draw a <span className="font-semibold">Loading bay</span> · Click outline corners, then press Enter to finish · Esc to cancel</>}
        {error && <span className="ml-2">{error}</span>}
      </div>
    )
  }
  if (placing.kind === 'logistics-path') {
    return <div className={`pointer-events-none absolute top-3 left-1/2 -translate-x-1/2 rounded-md px-3 py-1.5 text-xs shadow ${error ? 'bg-destructive text-destructive-foreground' : 'bg-foreground/90 text-background'}`}>
      Drawing <span className="font-semibold">{placingName(placing)}</span> · Click vertices, press Enter to finish · Esc to cancel
      {error && <span className="ml-2">{error}</span>}
    </div>
  }
  if (placing.kind === 'logistics-rectangle') {
    return <div className="pointer-events-none absolute top-3 left-1/2 -translate-x-1/2 rounded-md bg-foreground/90 px-3 py-1.5 text-xs text-background shadow">Draw a forklift parking rectangle · Press and drag · Esc to cancel</div>
  }
  if (placing.kind === 'barrier-clearance') {
    return <div className="pointer-events-none absolute top-3 left-1/2 -translate-x-1/2 rounded-md bg-foreground/90 px-3 py-1.5 text-xs text-background shadow">Draw the protected keep-clear outline · Click corners, then the first point to finish · Enter to finish · Esc to cancel</div>
  }
  if (placing.kind === 'logistics-point') {
    return <div className={`pointer-events-none absolute top-3 left-1/2 -translate-x-1/2 rounded-md px-3 py-1.5 text-xs shadow ${error ? 'bg-destructive text-destructive-foreground' : 'bg-foreground/90 text-background'}`}>
      {placing.logisticsKind === 'crossing' ? 'Click a forklift route with an adjacent pedestrian route to place a crossing' : <>Placing <span className="font-semibold">{placingName(placing)}</span> · Click to place · Esc to cancel</>}
      {error && <span className="ml-2">{error}</span>}
    </div>
  }
  return (
    <div className="pointer-events-none absolute top-3 left-1/2 -translate-x-1/2 rounded-md bg-foreground/90 px-3 py-1.5 text-xs text-background shadow">
      Placing <span className="font-semibold">{placingName(placing)}</span> · Click to place
      {(placing.kind === 'machine' || placing.kind === 'forklift') && ' · R to rotate'}
      {placing.kind === 'utility' && placing.utilityKind === 'exit' && ' on a wall'} · Esc or
      right-click to cancel
    </div>
  )
}

/** What is being moved right now (ghost or drag), at its live position. */
type Active =
  | { kind: 'machine'; item: MachineInstance }
  | { kind: 'forklift'; item: ForkliftInstance }
  | { kind: 'utility'; item: Utility }
  | { kind: 'pillar'; item: Pillar }
  | { kind: 'wall'; item: Wall }
  | { kind: 'loadingDock'; item: LoadingDock & Point }
  | { kind: 'loadingBay'; item: LoadingBay & Point }
  | { kind: 'loadingBayDoor'; item: LoadingBayDoor }

function FloorStage({
  floorplan,
  size,
  onPlacementError,
}: {
  floorplan: Floorplan
  size: { width: number; height: number }
  onPlacementError: (message: string) => void
}) {
  const loadingBays = usePlanner((s) => s.loadingBays)
  const loadingBayDoors = usePlanner((s) => s.loadingBayDoors)
  const truckTypes = usePlanner((s) => s.truckTypes)
  const forkliftInstances = usePlanner((s) => s.forkliftInstances)
  const truckParkingSpots = usePlanner((s) => s.truckParkingSpots)
  const truckServiceStations = usePlanner((s) => s.truckServiceStations)
  const truckRoutes = usePlanner((s) => s.truckRoutes)
  const pedestrianRoutes = usePlanner((s) => s.pedestrianRoutes)
  const pedestrianCrossings = usePlanner((s) => s.pedestrianCrossings)
  const safetyBarriers = usePlanner((s) => s.safetyBarriers)
  const placing = usePlanner((s) => s.placing)
  const [pointer, setPointer] = useState<{ x: number; y: number } | null>(null)
  const [loadingBayDragActive, setLoadingBayDragActive] = useState(false)
  const availableTruckTypes = placing?.kind === 'forklift' && placing.preset && !truckTypes.some((item) => item.id === placing.typeId)
    ? [...truckTypes, { ...placing.preset, id: placing.typeId }]
    : truckTypes
  const bayBounds = loadingBayWorldBounds(floorplan, loadingBays)
  const logisticsPoints = [
    ...forkliftInstances.flatMap((instance) => {
      const type = availableTruckTypes.find((item) => item.id === instance.typeId)
      return type ? forkliftFootprint(type, instance) ?? [] : []
    }),
    ...truckParkingSpots.flatMap((item) => item.outline),
    ...truckRoutes.flatMap((item) => expandPoints(item.points, item.usableWidthMm / 2)),
    ...pedestrianRoutes.flatMap((item) => expandPoints(item.points, item.usableWidthMm / 2)),
    ...safetyBarriers.flatMap((item) => [...expandPoints(item.points, item.thicknessMm / 2), ...(item.keepClearOutline ?? [])]),
    ...truckServiceStations.map(({ x, y }) => ({ x, y })),
    ...pedestrianCrossings.map(({ x, y }) => ({ x, y })),
  ].filter((point) => Number.isFinite(point.x) && Number.isFinite(point.y))
  const contentBounds = logisticsPoints.length ? {
    minX: Math.min(bayBounds.minX, ...logisticsPoints.map((point) => point.x)),
    minY: Math.min(bayBounds.minY, ...logisticsPoints.map((point) => point.y)),
    maxX: Math.max(bayBounds.maxX, ...logisticsPoints.map((point) => point.x)),
    maxY: Math.max(bayBounds.maxY, ...logisticsPoints.map((point) => point.y)),
  } : bayBounds
  const exteriorMargin = placing?.kind === 'loadingBay' ? LOADING_BAY_DRAW_MARGIN_MM : 0
  const worldBounds = {
    minX: contentBounds.minX - exteriorMargin,
    minY: contentBounds.minY - exteriorMargin,
    maxX: contentBounds.maxX + exteriorMargin,
    maxY: contentBounds.maxY + exteriorMargin,
  }
  const worldW = (worldBounds.maxX - worldBounds.minX) * SCALE
  const worldH = (worldBounds.maxY - worldBounds.minY) * SCALE
  // The map toolbar sits at the bottom, so the floor uses the space above it.
  const viewH = size.height - TOOLBAR_SPACE
  // Fit the hall and any exterior bays together without moving their shared world coordinates.
  const baseFit = Math.min(
    (size.width - 2 * VIEW_PADDING) / worldW,
    (viewH - 2 * VIEW_PADDING) / worldH,
  )
  const [zoom, setZoom] = useState(1)
  const [pan, setPan] = useState({ x: 0, y: 0 })
  const [panActive, setPanActive] = useState(false)
  const [navigationTool, setNavigationTool] = useState<'select' | 'hand'>('select')
  const panStart = useRef<{ pointer: Point; pan: Point } | null>(null)
  const spacePan = useSpacePan()
  const panningEnabled = navigationTool === 'hand' || spacePan
  const fit = baseFit * zoom
  // Keep the full world bounds centred at the current zoom, then apply any user panning.
  const originX = Math.round((size.width - worldW * fit) / 2 - worldBounds.minX * SCALE * fit + pan.x)
  const originY = Math.round((viewH - worldH * fit) / 2 - worldBounds.minY * SCALE * fit + pan.y)

  // Floor corners in layer px, flat [x0, y0, x1, y1, ...] for Konva.
  const floorPoints = floorCorners(floorplan).flatMap((p) => [p.x * SCALE, p.y * SCALE])
  const clipToFloor = (ctx: Konva.Context) => {
    ctx.beginPath()
    for (let i = 0; i < floorPoints.length; i += 2) {
      ctx.lineTo(floorPoints[i], floorPoints[i + 1])
    }
    ctx.closePath()
  }

  const machines = usePlanner((s) => s.machines)
  const utilities = usePlanner((s) => s.utilities)
  const pillars = usePlanner((s) => s.pillars)
  const walls = usePlanner((s) => s.walls)
  const zones = usePlanner((s) => s.zones)
  const loadingDocks = usePlanner((s) => s.loadingDocks)
  const lockStructures = usePlanner((s) => s.lockStructures)
  const selectedId = usePlanner((s) => s.selectedId)
  const selectedIds = usePlanner((s) => s.selectedIds)
  const selectMany = usePlanner((s) => s.selectMany)
  const singlePieceId = usePlanner((s) => s.singlePieceId)
  const layers = usePlanner((s) => s.layers)
  const comments = usePlanner((s) => s.comments)
  const commentDraft = usePlanner((s) => s.commentDraft)
  const select = usePlanner((s) => s.select)
  const addMachine = usePlanner((s) => s.addMachine)
  const addForkliftInstance = usePlanner((s) => s.addForkliftInstance)
  const addUtility = usePlanner((s) => s.addUtility)
  const addPillar = usePlanner((s) => s.addPillar)
  const addWall = usePlanner((s) => s.addWall)
  const setWallStart = usePlanner((s) => s.setWallStart)
  const setZoneStart = usePlanner((s) => s.setZoneStart)
  const addZone = usePlanner((s) => s.addZone)
  const addLoadingDock = usePlanner((s) => s.addLoadingDock)
  const addLoadingBay = usePlanner((s) => s.addLoadingBay)
  const addLoadingBayDoor = usePlanner((s) => s.addLoadingBayDoor)
  const setLoadingBayStart = usePlanner((s) => s.setLoadingBayStart)
  const setLoadingBayPoints = usePlanner((s) => s.setLoadingBayPoints)
  const setLogisticsPoints = usePlanner((s) => s.setLogisticsPoints)
  const addLogisticsPoint = usePlanner((s) => s.addLogisticsPoint)
  const addLogisticsRectangle = usePlanner((s) => s.addLogisticsRectangle)
  const setLogisticsRectangleStart = usePlanner((s) => s.setLogisticsRectangleStart)
  const setBarrierKeepClearPoints = usePlanner((s) => s.setBarrierKeepClearPoints)
  const updateSafetyBarrier = usePlanner((s) => s.updateSafetyBarrier)
  const cancelPlacing = usePlanner((s) => s.cancelPlacing)
  const addLocationComment = usePlanner((s) => s.addLocationComment)
  const cancelCommentPlacement = usePlanner((s) => s.cancelCommentPlacement)

  const layerRef = useRef<Konva.Layer>(null)
  const [drag, setDrag] = useState<DragState | null>(null)
  /** Selection box being dragged out on empty floor, in mm; `add` when Shift was held. */
  const [box, setBox] = useState<{ start: Point; end: Point; add: boolean } | null>(null)
  /** A temporary two-point tape measurement, in floor millimetres. */
  const [measuring, setMeasuring] = useState(false)
  const [measureStart, setMeasureStart] = useState<Point | null>(null)
  const [measureEnd, setMeasureEnd] = useState<Point | null>(null)
  const [measureDrag, setMeasureDrag] = useState<{
    kind: 'start' | 'end' | 'line'
    pointer: Point
    start: Point
    end: Point
  } | null>(null)

  function zoomAround(nextZoom: number, anchor: Point) {
    const boundedZoom = Math.max(0.25, Math.min(4, nextZoom))
    if (boundedZoom === zoom) return
    const oldFit = baseFit * zoom
    const nextFit = baseFit * boundedZoom
    const oldOriginX = (size.width - worldW * oldFit) / 2 - worldBounds.minX * SCALE * oldFit + pan.x
    const oldOriginY = (viewH - worldH * oldFit) / 2 - worldBounds.minY * SCALE * oldFit + pan.y
    const mapX = (anchor.x - oldOriginX) / oldFit
    const mapY = (anchor.y - oldOriginY) / oldFit
    const nextOriginX = (size.width - worldW * nextFit) / 2 - worldBounds.minX * SCALE * nextFit
    const nextOriginY = (viewH - worldH * nextFit) / 2 - worldBounds.minY * SCALE * nextFit
    setZoom(boundedZoom)
    setPan({
      x: anchor.x - nextOriginX - mapX * nextFit,
      y: anchor.y - nextOriginY - mapY * nextFit,
    })
  }

  function zoomAtCenter(nextZoom: number) {
    zoomAround(nextZoom, { x: size.width / 2, y: viewH / 2 })
  }

  function fitToView() {
    setZoom(1)
    setPan({ x: 0, y: 0 })
  }

  // Bring items into view when asked (e.g. a warning clicked in the top bar): pan so their
  // middle sits in the centre of the work area, at the current zoom, then give them a shake.
  // Requests made before this floor was shown are ignored.
  const focusRequest = usePlanner((s) => s.focusRequest)
  const [handledFocus, setHandledFocus] = useState(focusRequest?.key)
  if (focusRequest && focusRequest.key !== handledFocus) {
    setHandledFocus(focusRequest.key)
    const centre = itemsCentre(focusRequest.ids, usePlanner.getState(), floorplan)
    if (centre) {
      const dx = size.width / 2 - (originX + centre.x * SCALE * fit)
      const dy = viewH / 2 - (originY + centre.y * SCALE * fit)
      setPan((p) => ({ x: p.x + dx, y: p.y + dy }))
    }
  }
  // After the pan has been drawn, shake what the warning is about (not on first showing).
  const shownFocus = useRef(handledFocus)
  useEffect(() => {
    if (handledFocus === shownFocus.current) return
    shownFocus.current = handledFocus
    const ids = usePlanner.getState().focusRequest?.ids ?? []
    const timer = window.setTimeout(() => {
      for (const id of ids) {
        const node = layerRef.current?.findOne(`#${id}`)
        if (node) wobble(node)
      }
    }, 120)
    return () => window.clearTimeout(timer)
  }, [handledFocus])

  function changeNavigationTool(tool: 'select' | 'hand') {
    if (tool === 'hand') {
      if (placing) cancelPlacing()
      if (commentDraft) cancelCommentPlacement()
      // One mode at a time: panning ends measuring.
      if (measuring) toggleMeasuring()
    }
    setNavigationTool(tool)
  }

  /** Turns the measuring tape on or off (clearing any tape); measuring uses the select tool. */
  function toggleMeasuring() {
    setMeasureStart(null)
    setMeasureEnd(null)
    setMeasureDrag(null)
    if (!measuring) setNavigationTool('select')
    setMeasuring((active) => !active)
  }

  usePlacingKeys()
  useSelectionKeys(onPlacementError)

  const activePointer = placing?.kind === 'loadingBay' && (
    placing.drawMode === 'rectangle' ? !loadingBayDragActive : placing.outline.length === 0
  ) ? null : pointer
  const rawActive = activeItem(placing, activePointer, drag, machines, forkliftInstances, availableTruckTypes, utilities, pillars, walls, loadingDocks, loadingBays, floorplan)
  const active = keepGhostOnFloor(rawActive, floorplan, loadingBays)
  const logisticsPreviewInvalid = placing?.kind === 'logistics-path' && pointer !== null && (() => {
    if (placing.logisticsKind === 'access-road') return false
    const points = [...placing.points, pointer]
    const width = placing.logisticsKind === 'truck-route' ? DEFAULT_FORKLIFT_ROUTE_WIDTH_MM
      : placing.logisticsKind === 'pedestrian-route' ? DEFAULT_PEDESTRIAN_ROUTE_WIDTH_MM
        : DEFAULT_BARRIER_THICKNESS_MM
    if (pathOverlapsWalls(points, width, walls)) return true
    if (placing.logisticsKind === 'barrier') {
      return pathOverlapsOuterWall(points, DEFAULT_BARRIER_THICKNESS_MM, floorplan) || safetyBarrierBlocksLoadingDockApproach(points, DEFAULT_BARRIER_THICKNESS_MM, floorplan, loadingDocks)
    }
    if (placing.logisticsKind === 'pedestrian-route') {
      const candidate = { id: GHOST_ID, name: 'Pedestrian route', points, usableWidthMm: width }
      if (truckRoutes.some((route) => pedestrianRouteOverlapsTruckRoute(candidate, route))) return true
    }
    return boundaryEntryProblem(
      { points, usableWidthMm: width },
      floorplan,
      placing.logisticsKind === 'truck-route' ? loadingDocks : [],
      utilities,
      loadingBayDoors,
      placing.logisticsKind === 'truck-route' ? 'truck' : 'pedestrian',
    ) !== null
  })()

  // Juice: a click the moment the machine being placed snaps onto a conveyor or belt end
  // (the snapped ghost sits away from the cursor, or is turned to face the belt).
  const ghostSnapped =
    placing?.kind === 'machine' &&
    pointer !== null &&
    rawActive?.kind === 'machine' &&
    rawActive.item.id === GHOST_ID &&
    (rawActive.item.x !== pointer.x || rawActive.item.y !== pointer.y || rawActive.item.rotation !== placing.rotation)
  useEffect(() => {
    if (ghostSnapped) playSound('snap')
  }, [ghostSnapped])

  // Items moving along with the dragged one (multi-selection, conveyor run), at their live spot.
  const delta = groupDelta(drag, machines, forkliftInstances, utilities, pillars, walls, zones, loadingDocks, loadingBays, floorplan)
  const moving = new Set(delta ? drag?.group : [])
  const shiftItems = <T extends { id: string; x: number; y: number }>(list: T[]) =>
    delta ? list.map((i) => (moving.has(i.id) ? { ...i, x: i.x + delta.x, y: i.y + delta.y } : i)) : list
  const shiftPoint = (p: Point) => (delta ? { x: p.x + delta.x, y: p.y + delta.y } : p)
  const shownUtilities = shiftItems(utilities)
  const shownForkliftInstances = shiftItems(forkliftInstances)
  const liveForkliftInstances = active?.kind === 'forklift'
    ? withItem(shownForkliftInstances, active.item)
    : shownForkliftInstances
  const shownPillars = shiftItems(pillars)
  const shownZones = shiftItems(zones)
  const shownLoadingDocks = delta
    ? loadingDocks.map((dock) => {
        if (!moving.has(dock.id)) return dock
        const point = loadingDockPointAt(floorplan, dock.boundaryOffsetMm)
        const next = point && nearestLoadingDockPosition(point.x + delta.x, point.y + delta.y, floorplan)
        return next ? { ...dock, boundaryOffsetMm: next.offsetMm } : dock
      })
    : loadingDocks
  const liveLoadingDocks = active?.kind === 'loadingDock' && active.item.id !== GHOST_ID
    ? withItem(shownLoadingDocks, active.item)
    : shownLoadingDocks
  const shownLoadingBays = delta
    ? loadingBays.map((bay) => moving.has(bay.id) ? { ...bay, outline: bay.outline.map(shiftPoint) } : bay)
    : loadingBays
  const liveLoadingBays = active?.kind === 'loadingBay'
    ? withItem(shownLoadingBays, active.item)
    : shownLoadingBays
  const liveLoadingBayDoors = active?.kind === 'loadingBayDoor'
    ? withItem(loadingBayDoors, active.item)
    : loadingBayDoors
  const shownWalls = delta
    ? walls.map((w) => (moving.has(w.id) ? { ...w, start: shiftPoint(w.start), end: shiftPoint(w.end) } : w))
    : walls

  // The layout as it would be if the active item (and its group) were dropped where it is now.
  // Recomputed every render; cheap for the number of items on a floor.
  const liveMachines = shiftItems(active?.kind === 'machine' ? withItem(machines, active.item) : machines)
  const liveUtilities = active?.kind === 'utility' ? withItem(shownUtilities, active.item) : shownUtilities
  const livePillars = active?.kind === 'pillar' ? withItem(shownPillars, active.item) : shownPillars
  const liveWalls = active?.kind === 'wall' ? withItem(shownWalls, active.item) : shownWalls

  // A zone being dragged by its tag, at its live spot.
  const draggedZone = drag && zones.find((z) => z.id === drag.id)
  const liveZones = draggedZone ? withItem(shownZones, { ...draggedZone, x: drag.x, y: drag.y }) : shownZones
  const issues = findLayoutIssues(liveMachines, liveUtilities, floorplan, {
    pillars: livePillars,
    walls: liveWalls,
    zones: layers.zones ? liveZones : zones,
  }, truckServiceStations, availableTruckTypes, liveLoadingBays)
  const spaceBad = idsWithIssues(issues, 'space')
  const utilityBad = idsWithIssues(issues, 'utility')
  const needs = needsByMachine(issues)
  const activeForkliftType = active?.kind === 'forklift' ? availableTruckTypes.find((item) => item.id === active.item.typeId) : undefined
  const logisticsIssues = findTruckLogisticsIssues({
    truckTypes: availableTruckTypes, utilities: liveUtilities, parkingSpots: truckParkingSpots, serviceStations: truckServiceStations,
    truckRoutes, pedestrianRoutes, pedestrianCrossings, safetyBarriers, machines: liveMachines,
    forkliftInstances: liveForkliftInstances, pillars: livePillars, walls: liveWalls, loadingBays: liveLoadingBays, loadingDocks: liveLoadingDocks, loadingBayDoors, floorplan,
  })
  const invalidForkliftIds = new Set(logisticsIssues.filter((item) => item.key.startsWith('forklift-') || item.key.startsWith('route-instance-fit:') || item.key.startsWith('dock-approach-forklift:')).flatMap((item) => item.ids))
  const dockApproachBlockedIds = new Set(logisticsIssues.filter((item) => item.key.startsWith('dock-approach:')).flatMap((item) => item.ids))
  const barrierMachineIds = new Set(logisticsIssues.filter((item) => item.key.startsWith('barrier-machine:')).flatMap((item) => item.ids))
  const stationIds = new Set(truckServiceStations.map((station) => station.id))
  const connectedStationUtilities = new Set((['power', 'water'] as const).flatMap((kind) =>
    supplyLines(liveMachines, liveUtilities, kind, liveWalls, truckServiceStations, availableTruckTypes)
      .flatMap((line) => line.servedIds.filter((id) => stationIds.has(id)).map((id) => `${id}:${kind}`)),
  ))

  // Clearance zones: the active/selected machine plus anything it physically clashes with.
  const focusId = active?.item.id ?? selectedId
  const zoneIds = new Set<string>()
  if (focusId) {
    zoneIds.add(focusId)
    for (const issue of issues) {
      if (issue.category === 'space' && issue.ids.includes(focusId)) {
        issue.ids.forEach((id) => zoneIds.add(id))
      }
    }
  }

  function pointerMm() {
    const p = layerRef.current?.getRelativePointerPosition()
    return p ? { x: p.x / SCALE, y: p.y / SCALE } : null
  }

  function handlePointerDown(e: KonvaEventObject<MouseEvent | TouchEvent>) {
    if (commentDraft) {
      if ('button' in e.evt && e.evt.button !== 0) return
      const at = pointerMm()
      if (at) addLocationComment(at.x, at.y)
      return
    }
    if (panningEnabled && !placing && (!('button' in e.evt) || e.evt.button === 0)) {
      const pointer = e.target.getStage()?.getPointerPosition()
      if (pointer) {
        panStart.current = { pointer, pan }
        setPanActive(true)
      }
      return
    }
    // In measuring mode, a placed tape can still be edited without enabling equipment dragging.
    if (measuring && measureStart && measureEnd && (!('button' in e.evt) || e.evt.button === 0)) {
      const at = pointerMm()
      const target = e.target
      const endpoint = target.findAncestor('.measure-start-handle', true)
        ? 'start'
        : target.findAncestor('.measure-end-handle', true)
          ? 'end'
          : target.findAncestor('.measure-line', true)
            ? 'line'
            : null
      if (at && endpoint) {
        setMeasureDrag({ kind: endpoint, pointer: at, start: measureStart, end: measureEnd })
        return
      }
    }
    if (measuring) {
      if ('button' in e.evt && e.evt.button !== 0) return
      const at = pointerMm()
      if (!at) return
      if (!measureStart || measureEnd) {
        setMeasureStart(at)
        setMeasureEnd(null)
      } else {
        setMeasureEnd(at)
      }
      return
    }
    if (placing) {
      // Left click (or touch) drops the ghost where it is; right click is handled below.
      if ('button' in e.evt && e.evt.button !== 0) return
      const at = pointerMm()
      // Zones: press here, drag, release to finish (see finishZone).
      if (at && placing.kind === 'zone') return setZoneStart(at)
      if (at && placing.kind === 'loadingBay') {
        if (placing.drawMode === 'polygon') {
          const points = placing.outline
          if (points.length && Math.hypot(at.x - points[points.length - 1].x, at.y - points[points.length - 1].y) <= 50) return
          setLoadingBayPoints([...points, at])
          return
        }
        setLoadingBayDragActive(true)
        return setLoadingBayStart(at)
      }
      if (at && placing.kind === 'logistics-rectangle') return setLogisticsRectangleStart(at)
      if (at && placing.kind === 'wall') {
        // Two clicks: the first sets the start, the second (far enough away) finishes the wall.
        if (!placing.start) return setWallStart(at)
        const end = straightenWall(placing.start, at)
        if (wallLength({ start: placing.start, end }) < MIN_WALL_LENGTH) return
        addWall(placing.start, end)
        playSound('place')
        cancelPlacing()
        return
      }
      if (at && placing.kind === 'loadingBayDoor') {
        const position = active?.kind === 'loadingBayDoor'
          ? { offsetMm: active.item.boundaryOffsetMm }
          : nearestLoadingDockPosition(at.x, at.y, floorplan)
        if (!position) {
          onPlacementError('Could not find a hall wall for this warehouse door.')
          return
        }
        if (addLoadingBayDoor(position.offsetMm)) {
          playSound('place')
          cancelPlacing()
        } else {
          onPlacementError('That wall position overlaps another opening. Click a clear section of wall.')
        }
        return
      }
      if (at && placing.kind === 'forklift') {
        if (invalidForkliftIds.has(GHOST_ID)) return
        addForkliftInstance(placing.typeId, active?.kind === 'forklift' ? active.item : at, placing.rotation)
        playSound('place')
        return
      }
      if (at && placing.kind === 'machine') {
        // Where the ghost is drawn, which includes conveyor snapping and staying on the floor.
        const ghost: MachineInstance = active?.kind === 'machine' ? active.item : {
          id: GHOST_ID, typeId: placing.typeId, x: at.x, y: at.y, rotation: placing.rotation, length: placing.length,
        }
        if (dockApproachBlockedIds.has(ghost.id)) return
        // In the cut-out corner of a shaped floor it can't go: wait for a click where it fits.
        const machineType = machineTypeFor(ghost)
        const fitsLoadingBay = machineType && liveLoadingBays.some((bay) => loadingBayContainsRect(bay, bodyRect(machineType, ghost)))
        if (active?.kind === 'machine' && !keepOnFloor([active.item], { x: 0, y: 0 }, floorplan) && !fitsLoadingBay) return
        // The ghost's rotation: a machine snapped onto a belt end is turned to face it.
        const rotation = active?.kind === 'machine' ? active.item.rotation : placing.rotation
        // Juice: the new machine lands with a thunk and a dust puff (see Machine).
        markPlaced()
        playSound('place')
        addMachine(placing.typeId, { x: ghost.x, y: ghost.y, rotation, length: placing.length })
      } else if (at && placing.kind === 'utility') {
        playSound('place')
        addUtility(placing.utilityKind, at.x, at.y)
      } else if (at && placing.kind === 'loadingDock') {
        const position = active?.kind === 'loadingDock' && active.item.id === GHOST_ID
          ? { offsetMm: active.item.boundaryOffsetMm }
          : nearestLoadingDockPosition(at.x, at.y, floorplan)
        if (!position) return
        const candidate: LoadingDock = {
          id: GHOST_ID,
          name: 'Loading dock',
          widthMm: DEFAULT_LOADING_DOCK_WIDTH_MM,
          heightMm: DEFAULT_LOADING_DOCK_HEIGHT_MM,
          depthMm: DEFAULT_LOADING_DOCK_DEPTH_MM,
          boundaryOffsetMm: position.offsetMm,
          flowDirection: 'two-way',
        }
        if (loadingDockIssue(candidate, floorplan, loadingDocks) || !addLoadingDock(position.offsetMm)) return
        cancelPlacing()
        return
      } else if (at && placing.kind === 'barrier-clearance') {
        const points = placing.outline
        if (points.length >= 3 && Math.hypot(at.x - points[0].x, at.y - points[0].y) <= 500) {
          if (isValidLogisticsPolygon(points)) {
            updateSafetyBarrier(placing.barrierId, { keepClearOutline: points })
            cancelPlacing()
          }
          return
        }
        setBarrierKeepClearPoints([...points, at])
        return
      } else if (at && placing.kind === 'logistics-path') {
        const points = placing.points
        if (points.length && Math.hypot(at.x - points[points.length - 1].x, at.y - points[points.length - 1].y) <= 50) return
        setLogisticsPoints([...points, at])
        return
      } else if (at && placing.kind === 'logistics-point') {
        if (placing.logisticsKind === 'crossing' && !crossingPlacementAt(at, truckRoutes, pedestrianRoutes)) {
          onPlacementError('No crossing created: click on a forklift route corridor that has an adjacent pedestrian route.')
          return
        }
        if (addLogisticsPoint(placing.logisticsKind, at)) cancelPlacing()
        else if (placing.logisticsKind === 'crossing') onPlacementError('No crossing created. Check the route and pedestrian-route geometry, then try again.')
        else onPlacementError('A truck service station cannot block the clear approach in front of a loading dock.')
        return
      } else if (at && placing.kind === 'pillar') {
        playSound('place')
        addPillar(at.x, at.y)
      }
      cancelPlacing()
      return
    }
    // Pressing empty floor starts a selection box (a plain click clears the selection on release).
    const t = e.target
    if (['.machine', '.forklift-instance', '.utility', '.pillar', '.wall', '.zone', '.loading-dock', '.loading-bay', '.loading-bay-door', '.truck-route', '.pedestrian-route', '.safety-barrier', '.truck-parking', '.truck-service-station', '.pedestrian-crossing'].some((n) => t.findAncestor(n, true))) return
    if ('button' in e.evt && e.evt.button !== 0) return
    const at = pointerMm()
    if (at) setBox({ start: at, end: at, add: e.evt.shiftKey })
  }

  function handlePointerMove(e: KonvaEventObject<MouseEvent | TouchEvent>) {
    const screenPointer = e.target.getStage()?.getPointerPosition()
    if (panStart.current && screenPointer) {
      setPan({
        x: panStart.current.pan.x + screenPointer.x - panStart.current.pointer.x,
        y: panStart.current.pan.y + screenPointer.y - panStart.current.pointer.y,
      })
      return
    }
    const at = pointerMm()
    setPointer(at)
    if (measureDrag && at) {
      const dx = at.x - measureDrag.pointer.x
      const dy = at.y - measureDrag.pointer.y
      if (measureDrag.kind === 'start') setMeasureStart(at)
      else if (measureDrag.kind === 'end') setMeasureEnd(at)
      else {
        setMeasureStart({ x: measureDrag.start.x + dx, y: measureDrag.start.y + dy })
        setMeasureEnd({ x: measureDrag.end.x + dx, y: measureDrag.end.y + dy })
      }
      return
    }
    if (box && at) setBox({ ...box, end: at })
  }

  function finishLoadingBay() {
    if (placing?.kind !== 'loadingBay' || placing.drawMode !== 'rectangle' || !placing.start) return
    setLoadingBayDragActive(false)
    const at = pointerMm() ?? pointer
    const outline = at ? rectangleOutline(placing.start, at) : []
    const bounds = loadingBayBounds({ outline })
    if (!at || !bounds || bounds.width < MIN_LOADING_BAY_SIZE_MM || bounds.depth < MIN_LOADING_BAY_SIZE_MM) {
      onPlacementError(`Loading bays must be at least ${MIN_LOADING_BAY_SIZE_MM / 1000} m wide and deep.`)
      return
    }
    if (addLoadingBay(placing.loadingDockId, outline)) cancelPlacing()
    else {
      const candidate: LoadingBay = { id: GHOST_ID, name: 'Loading bay', ...(placing.loadingDockId && { loadingDockId: placing.loadingDockId }), outline }
      onPlacementError(loadingBayIssue(candidate, floorplan, loadingDocks, loadingBays) ?? 'The loading bay could not be created. Check its dimensions and overlap.')
    }
  }

  /** Release while drawing a zone: create it if it's big enough, or wait for another try. */
  function finishZone() {
    if (placing?.kind !== 'zone' || !placing.start) return
    const at = pointerMm()
    const r = at && boxRect(placing.start, at)
    if (at && r && r.width >= MIN_ZONE_SIZE && r.depth >= MIN_ZONE_SIZE) {
      addZone(placing.zoneKind, placing.start, at)
      playSound('place')
      cancelPlacing()
    } else {
      setZoneStart(null)
    }
  }

  function finishLogisticsRectangle() {
    if (placing?.kind !== 'logistics-rectangle' || !placing.start) return
    const at = pointerMm()
    if (at && addLogisticsRectangle(placing.start, at)) cancelPlacing()
    else {
      setLogisticsRectangleStart(null)
      if (at) onPlacementError('A forklift parking area cannot block the clear approach in front of a loading dock.')
    }
  }

  /** Release: select everything the box touches (added to the selection with Shift). */
  function finishBox() {
    if (!box) return
    setBox(null)
    const r = boxRect(box.start, box.end)
    // Barely moved: it was a click on empty floor.
    if (Math.max(r.width, r.depth) * SCALE * fit < 4) {
      if (!box.add) select(null)
      return
    }
    const hit = (b: Box) => boxesOverlap(r, b)
    const ids = [
      ...machines.flatMap((m) => {
        const type = machineTypeFor(m)
        return type && hit(bodyBox(type, m)) ? [m.id] : []
      }),
      ...forkliftInstances.flatMap((instance) => {
        const type = truckTypes.find((item) => item.id === instance.typeId)
        const footprint = type && forkliftFootprint(type, instance)
        const bounds = footprint && pointsBounds(footprint)
        return bounds && hit(bounds) ? [instance.id] : []
      }),
      ...utilities
        .filter((u) => utilityVisible(u.kind, layers))
        .filter((u) => u.x >= r.x && u.x <= r.x + r.width && u.y >= r.y && u.y <= r.y + r.depth)
        .map((u) => u.id),
      // Locked structures can't be selected.
      ...(lockStructures ? [] : pillars.filter((p) => hit(pillarBox(p))).map((p) => p.id)),
      ...(lockStructures ? [] : walls.filter((w) => hit(wallBox(w))).map((w) => w.id)),
      ...(lockStructures ? [] : loadingDocks.flatMap((dock) => {
        const bounds = loadingDockBounds(dock, floorplan)
        return bounds && hit({ ...bounds, width: Math.max(bounds.width, 1), depth: Math.max(bounds.depth, 1) }) ? [dock.id] : []
      })),
      ...(lockStructures ? [] : loadingBays.flatMap((bay) => {
        const bounds = loadingBayBounds(bay)
        return bounds && hit({ ...bounds, depth: bounds.depth }) ? [bay.id] : []
      })),
      ...(lockStructures ? [] : loadingBayDoors.filter((door) => {
        const bay = loadingBays.find((item) => item.id === door.loadingBayId)
        const bounds = bay && loadingBayBounds(bay)
        return Boolean(bounds && hit({ ...bounds, depth: bounds.depth }))
      }).map((door) => door.id)),
      ...truckParkingSpots.flatMap((spot) => { const bounds = pointsBounds(spot.outline); return bounds && hit(bounds) ? [spot.id] : [] }),
      ...truckRoutes.flatMap((route) => { const bounds = pointsBounds(route.points); return bounds && hit(bounds) ? [route.id] : [] }),
      ...pedestrianRoutes.flatMap((route) => { const bounds = pointsBounds(route.points); return bounds && hit(bounds) ? [route.id] : [] }),
      ...safetyBarriers.flatMap((barrier) => { const bounds = pointsBounds(barrier.points); return bounds && hit(bounds) ? [barrier.id] : [] }),
      ...truckServiceStations.filter((station) => station.x >= r.x && station.x <= r.x + r.width && station.y >= r.y && station.y <= r.y + r.depth).map((station) => station.id),
      ...pedestrianCrossings.filter((crossing) => crossing.x >= r.x && crossing.x <= r.x + r.width && crossing.y >= r.y && crossing.y <= r.y + r.depth).map((crossing) => crossing.id),
    ]
    selectMany(ids, box.add)
  }

  // Everything selected, plus the whole run of any selected conveyor piece (what a drag moves),
  // unless the piece was double-clicked to move on its own.
  const selected = new Set(selectedIds)
  const { runOf } = conveyorRuns(liveMachines)
  for (const id of selectedIds) {
    if (id !== singlePieceId) runOf.get(id)?.pieceIds.forEach((p) => selected.add(p))
  }

  function outlineFor(id: string): Outline {
    const invalid = spaceBad.has(id) || barrierMachineIds.has(id) || dockApproachBlockedIds.has(id)
    if (id === active?.item.id) return invalid ? 'invalid' : 'valid'
    if (selected.has(id)) return invalid ? 'invalid' : 'selected'
    return invalid ? 'invalid' : 'none'
  }

  const measureTo = measureEnd ?? (measuring && measureStart ? pointer : null)
  const measureDistanceMm = measureStart && measureTo
    ? Math.hypot(measureTo.x - measureStart.x, measureTo.y - measureStart.y)
    : null
  const measureLabel = measureDistanceMm === null
    ? ''
    : `${Math.round(measureDistanceMm)} mm · ${(measureDistanceMm / 1000).toFixed(2)} m`

  return (
    <>
    {measuring && (
      <div className="pointer-events-none absolute top-3 left-1/2 z-10 -translate-x-1/2 rounded-md bg-foreground/90 px-3 py-1.5 text-xs text-background shadow">
        {measureEnd
          ? 'Drag an endpoint to adjust · Drag the line to move · Click the floor to measure again · Ruler to exit'
          : 'Click a start point, then an end point · Drag the endpoints to adjust · Ruler to exit'}
      </div>
    )}
    <Stage
      width={size.width}
      height={size.height}
      style={{ cursor: placing ? 'none' : measuring ? 'crosshair' : panActive ? 'grabbing' : panningEnabled ? 'grab' : undefined }}
      onMouseDown={handlePointerDown}
      onTouchStart={handlePointerDown}
      onMouseMove={handlePointerMove}
      onTouchMove={handlePointerMove}
      onMouseUp={() => {
        panStart.current = null
        setPanActive(false)
        finishLoadingBay()
        setMeasureDrag(null)
        finishZone()
        finishLogisticsRectangle()
        finishBox()
      }}
      onTouchEnd={() => {
        panStart.current = null
        setPanActive(false)
        finishLoadingBay()
        setMeasureDrag(null)
        finishZone()
        finishLogisticsRectangle()
        finishBox()
      }}
      onMouseLeave={() => {
        setPointer(null)
        panStart.current = null
        setPanActive(false)
        finishBox()
      }}
      onWheel={(e) => {
        const pointer = e.target.getStage()?.getPointerPosition()
        if (!pointer) return
        e.evt.preventDefault()
        zoomAround(zoom * (e.evt.deltaY > 0 ? 1 / 1.1 : 1.1), pointer)
      }}
      onContextMenu={(e) => {
        e.evt.preventDefault()
        if (commentDraft) cancelCommentPlacement()
        else cancelPlacing()
      }}
    >
      <Layer ref={layerRef} x={originX} y={originY} scaleX={fit} scaleY={fit}>
        {/* Floor, grid and walls follow the floor's outline (its rectangle when it has none). */}
        {/* Konva scales shadows with the layer, so blur and offset are divided by the zoom. */}
        <Line
          points={floorPoints}
          closed
          fill={CANVAS.floor}
          shadowColor={CANVAS.floorShadow}
          shadowBlur={28 / fit}
          shadowOffsetY={8 / fit}
          shadowOpacity={0.14}
          listening={false}
        />
        <Group clipFunc={clipToFloor} listening={false}>
          <Grid floorplan={floorplan} fit={fit} />
        </Group>
        <Line
          points={floorPoints}
          closed
          stroke={CANVAS.floorStroke}
          strokeWidth={6}
          strokeScaleEnabled={false}
          lineJoin="round"
          listening={false}
        />
        <LoadingDockApproachMarkings floorplan={floorplan} docks={liveLoadingDocks} fit={fit} />
        {liveLoadingBays.map((bay) => (
          <LoadingBayNode
            key={bay.id}
            bay={bay}
            dock={liveLoadingDocks.find((dock) => dock.id === bay.loadingDockId)}
            floorplan={floorplan}
            selected={selected.has(bay.id)}
            invalid={bay.outline.length < 3 || (bay.id === GHOST_ID && placing?.kind === 'loadingBay' && placing.outline.length < 3) || Boolean(loadingBayIssue(bay, floorplan, liveLoadingDocks, liveLoadingBays))}
            interactive={bay.id !== GHOST_ID && !placing && !measuring && !lockStructures && !panningEnabled && !commentDraft}
            fit={fit}
            onDrag={setDrag}
          />
        ))}
        {liveLoadingDocks.map((dock) => (
          <LoadingDockNode
            key={dock.id}
            dock={dock}
            floorplan={floorplan}
            fit={fit}
            selected={selected.has(dock.id)}
            invalid={Boolean(loadingDockIssue(dock, floorplan, liveLoadingDocks))}
            interactive={!placing && !measuring && !lockStructures && !panningEnabled && !commentDraft}
            onDrag={setDrag}
          />
        ))}
        {liveLoadingBayDoors.map((door) => (
          <LoadingBayDoorNode
            key={door.id}
            door={door}
            floorplan={floorplan}
            selected={selected.has(door.id)}
            interactive={door.id !== GHOST_ID && !placing && !measuring && !lockStructures && !panningEnabled && !commentDraft}
            fit={fit}
          />
        ))}
        <TruckLogisticsNodes
          parkingSpots={truckParkingSpots}
          forkliftInstances={liveForkliftInstances}
          truckTypes={availableTruckTypes}
          invalidForkliftIds={invalidForkliftIds}
          onDrag={setDrag}
          stations={truckServiceStations}
          connectedStationUtilities={connectedStationUtilities}
          truckRoutes={truckRoutes}
          pedestrianRoutes={pedestrianRoutes}
          crossings={pedestrianCrossings}
          barriers={safetyBarriers}
          selectedIds={selectedIds}
          fit={fit}
          interactive={!placing && !panningEnabled && !commentDraft}
        />
        {placing?.kind === 'logistics-path' && placing.points.length > 0 && pointer && (
          <Line points={[...placing.points.flatMap((point) => [point.x * SCALE, point.y * SCALE]), pointer.x * SCALE, pointer.y * SCALE]} stroke={logisticsPreviewInvalid ? '#dc2626' : placing.logisticsKind === 'access-road' ? ACCESS_ROAD_COLOUR : placing.logisticsKind === 'truck-route' ? '#e87924' : placing.logisticsKind === 'pedestrian-route' ? '#8b5cf6' : '#374151'} strokeWidth={(placing.logisticsKind === 'access-road' ? ACCESS_ROAD_WIDTH_MM : placing.logisticsKind === 'truck-route' ? DEFAULT_FORKLIFT_ROUTE_WIDTH_MM : placing.logisticsKind === 'pedestrian-route' ? DEFAULT_PEDESTRIAN_ROUTE_WIDTH_MM : DEFAULT_BARRIER_THICKNESS_MM) * SCALE} opacity={logisticsPreviewInvalid ? 0.85 : 0.65} lineCap="round" lineJoin="round" dash={placing.logisticsKind === 'barrier' ? [10 / fit, 5 / fit] : undefined} listening={false} />
        )}
        {placing?.kind === 'logistics-rectangle' && placing.start && pointer && <ParkingRectangleGhost start={placing.start} end={pointer} fit={fit} />}
        {placing?.kind === 'barrier-clearance' && placing.outline.length > 0 && pointer && <Line points={[...placing.outline.flatMap((point) => [point.x * SCALE, point.y * SCALE]), pointer.x * SCALE, pointer.y * SCALE]} closed={placing.outline.length >= 3} fill={placing.outline.length >= 3 ? '#dc262622' : undefined} stroke="#dc2626" strokeWidth={2 / fit} dash={[8 / fit, 5 / fit]} listening={false} />}

        {/* Zones are floor markings: under everything else. Only their name tags are clickable. */}
        {layers.zones &&
          shownZones.map((z) => (
            <ZoneNode
              key={z.id}
              zone={z}
              fit={fit}
              selected={selected.has(z.id)}
              resizable={selectedId === z.id}
              interactive={!placing && !measuring && !panningEnabled && !commentDraft}
              onDrag={setDrag}
            />
          ))}
        {/* Zone being drawn: from where the mouse went down to the cursor, with its size. */}
        {placing?.kind === 'zone' && placing.start && pointer && (
          <ZoneGhost kind={placing.zoneKind} a={placing.start} b={pointer} fit={fit} />
        )}

        {/* Coverage: utilities whose layer is on, plus the active/selected one. */}
        {/* Clipped to the floor: reach stops at the building walls. */}
        <Group clipFunc={clipToFloor} listening={false}>
          {liveUtilities
            .filter((u) => layers[UTILITY_LAYER[u.kind]] || u.id === focusId)
            .map((u) => (
              <CoverageCircle key={`cover-${u.id}`} utility={u} strong={u.id === focusId} walls={liveWalls} />
            ))}
        </Group>

        {/* Walls and pillars sit under machines and their clearance zones, so a clash stays visible. */}
        {shownWalls.map((w) => (
          <WallNode
            key={w.id}
            wall={w}
            fit={fit}
            selected={selected.has(w.id)}
            invalid={spaceBad.has(w.id)}
            interactive={!placing && !measuring && !lockStructures && !panningEnabled && !commentDraft}
            onDrag={setDrag}
          />
        ))}
        {shownPillars.map((p) => (
          <PillarNode
            key={p.id}
            pillar={p}
            fit={fit}
            selected={selected.has(p.id)}
            invalid={spaceBad.has(p.id)}
            interactive={!placing && !measuring && !lockStructures && !panningEnabled && !commentDraft}
            onDrag={setDrag}
          />
        ))}

        {liveMachines
          .filter((m) => zoneIds.has(m.id))
          .map((m) => (
            <ClearanceZone key={`zone-${m.id}`} machine={m} valid={!spaceBad.has(m.id)} />
          ))}

        {/* Live positions, so the rest of a dragged conveyor run moves along. */}
        {liveMachines
          .filter((m) => m.id !== GHOST_ID)
          .map((m) => (
            <Machine
              key={m.id}
              machine={m}
              outline={outlineFor(m.id)}
              needs={needs.get(m.id) ?? []}
              fit={fit}
              interactive={!placing && !measuring && !panningEnabled && !commentDraft}
              onDrag={setDrag}
            />
          ))}

        <SupplyChainOverlay machines={liveMachines.filter((m) => m.id !== GHOST_ID)} />

        {/* Free conveyor ends, where a run can continue (includes the piece being moved), */}
        {/* and free machine fronts while a conveyor piece is being moved. */}
        <ConveyorEnds
          machines={liveMachines}
          showFronts={active?.kind === 'machine' && !!getMachineType(active.item.typeId)?.conveyor}
          fit={fit}
        />

        {/* Lines and routes go above machines (they end at the machine's edge), under utilities. */}
        <SupplyLines
          kind="water"
          all={layers.water}
          focusId={focusId}
          machines={liveMachines}
          utilities={liveUtilities}
          walls={liveWalls}
          serviceStations={truckServiceStations}
          truckTypes={availableTruckTypes}
          fit={fit}
        />
        <SupplyLines
          kind="power"
          all={layers.electrical}
          focusId={focusId}
          machines={liveMachines}
          utilities={liveUtilities}
          walls={liveWalls}
          serviceStations={truckServiceStations}
          truckTypes={availableTruckTypes}
          fit={fit}
        />
        <WalkingRoutes
          kind="extinguisher"
          all={layers.fire}
          focusId={focusId}
          machines={liveMachines}
          utilities={liveUtilities}
          walls={liveWalls}
          floorplan={floorplan}
          fit={fit}
        />
        <WalkingRoutes
          kind="exit"
          all={layers.exits}
          focusId={focusId}
          machines={liveMachines}
          utilities={liveUtilities}
          walls={liveWalls}
          floorplan={floorplan}
          fit={fit}
        />

        {/* Ceiling-mounted utilities (sprinklers) are only drawn while their layer is on. */}
        {shownUtilities.filter((u) => utilityVisible(u.kind, layers)).map((u) => (
          <UtilityNode
            key={u.id}
            utility={u}
            floorplan={floorplan}
            fit={fit}
            selected={selected.has(u.id)}
            invalid={utilityBad.has(u.id)}
            interactive={!placing && !measuring && !panningEnabled && !commentDraft}
            onDrag={setDrag}
          />
        ))}

        <PowerLoadTags
          all={layers.electrical}
          focusId={focusId}
          machines={liveMachines}
          utilities={liveUtilities}
          walls={liveWalls}
          serviceStations={truckServiceStations}
          fit={fit}
        />

        <CommentMarkers
          comments={comments}
          machines={liveMachines}
          utilities={shownUtilities}
          pillars={shownPillars}
          walls={shownWalls}
          fit={fit}
        />

        {/* Temporary measuring tape: straight-line distance between two floor points. */}
        {measureStart && measureTo && measureDistanceMm !== null && (
          <Group>
            <Line
              name="measure-line"
              points={[measureStart.x * SCALE, measureStart.y * SCALE, measureTo.x * SCALE, measureTo.y * SCALE]}
              stroke={CANVAS.selected}
              strokeWidth={2 / fit}
              dash={[7 / fit, 5 / fit]}
              hitStrokeWidth={14 / fit}
              lineCap="round"
            />
            {[measureStart, measureTo].map((point, index) => (
              <Circle
                key={index === 0 ? 'start' : 'end'}
                name={index === 0 ? 'measure-start-handle' : 'measure-end-handle'}
                x={point.x * SCALE}
                y={point.y * SCALE}
                radius={7 / fit}
                fill={CANVAS.selected}
                stroke={CANVAS.floorStroke}
                strokeWidth={2 / fit}
              />
            ))}
            <Group
              x={((measureStart.x + measureTo.x) / 2) * SCALE}
              y={((measureStart.y + measureTo.y) / 2) * SCALE}
              scaleX={1 / fit}
              scaleY={1 / fit}
            >
              <Label x={-60} y={-24} listening={false}>
                <Tag fill={CANVAS.selected} cornerRadius={3} />
                <Text fontFamily={CANVAS_MONO_FONT} text={measureLabel} fontSize={12} padding={5} fill="black" />
              </Label>
            </Group>
          </Group>
        )}

        {active && active.kind !== 'wall' && active.kind !== 'loadingBay' && active.kind !== 'loadingBayDoor' && active.item.id === GHOST_ID && (
          <Group
            x={active.item.x * SCALE}
            y={active.item.y * SCALE}
            opacity={0.75}
            listening={false}
          >
            {active.kind === 'machine' ? (
              <MachineBody
                typeId={active.item.typeId}
                length={active.item.length}
                rotation={active.item.rotation}
                outline={outlineFor(GHOST_ID)}
                needs={needs.get(GHOST_ID) ?? []}
                fit={fit}
                dashed
              />
            ) : active.kind === 'forklift' ? (
              activeForkliftType ? <ForkliftGlyphWithLabel
                type={activeForkliftType}
                rotation={active.item.rotation}
                fit={fit}
                selected
                invalid={invalidForkliftIds.has(active.item.id)}
              /> : null
            ) : active.kind === 'pillar' ? (
              <PillarBody
                width={active.item.width}
                depth={active.item.depth}
                fit={fit}
                outline={outlineFor(GHOST_ID)}
              />
            ) : active.kind === 'loadingDock' ? (
              <LoadingDockGlyph
                dock={active.item}
                floorplan={floorplan}
                fit={fit}
                center={active.item}
                invalid={Boolean(loadingDockIssue(active.item, floorplan, loadingDocks))}
              />
            ) : (
              <UtilityGlyph utility={active.item} floorplan={floorplan} fit={fit} selected />
            )}
          </Group>
        )}

        {/* Wall being drawn: from the first click to the cursor, kept horizontal/vertical. */}
        {active?.kind === 'wall' && active.item.id === GHOST_ID && (
          <Group opacity={0.75} listening={false}>
            <WallBody wall={active.item} fit={fit} outline={outlineFor(GHOST_ID)} showLength />
          </Group>
        )}
        {/* Selection box while dragging on empty floor. */}
        {box && <SelectionBox rect={boxRect(box.start, box.end)} />}
      </Layer>
    </Stage>
      <CommentBubble
        comments={comments}
        targets={{ machines: liveMachines, utilities: shownUtilities, pillars: shownPillars, walls: shownWalls }}
        originX={originX}
        originY={originY}
        fit={fit}
        areaWidth={size.width}
      />
      <MapLegend
        gridSize={floorplan.gridSize}
        flagged={issues.filter((issue) => !issue.ids.includes(GHOST_ID)).length}
      />
      <MapToolbar
        zoom={zoom}
        onZoomIn={() => zoomAtCenter(zoom * 1.2)}
        onZoomOut={() => zoomAtCenter(zoom / 1.2)}
        onFit={fitToView}
        measuring={measuring}
        onToggleMeasure={toggleMeasuring}
        navigationTool={navigationTool}
        onNavigationToolChange={changeNavigationTool}
      />
    </>
  )
}

/**
 * A machine being placed (the ghost) slides along the outer walls instead of going past them.
 * On a shaped floor, where it can't fit (the cut-out corner) it stays under the cursor, drawn as
 * a clash, and a click there doesn't place it.
 */
function keepGhostOnFloor(active: Active | null, floorplan: Floorplan, loadingBays: LoadingBay[]): Active | null {
  if (active?.kind !== 'machine' || active.item.id !== GHOST_ID) return active
  const type = machineTypeFor(active.item)
  if (type && loadingBays.some((bay) => loadingBayContainsRect(bay, bodyRect(type, active.item)))) return active
  const kept = keepOnFloor([active.item], { x: 0, y: 0 }, floorplan)
  if (!kept || (kept.x === 0 && kept.y === 0)) return active
  return { kind: 'machine', item: { ...active.item, x: active.item.x + kept.x, y: active.item.y + kept.y } }
}

/** How far the dragged item has moved, when other items move along with it (else null). */
function groupDelta(
  drag: DragState | null,
  machines: MachineInstance[],
  forkliftInstances: ForkliftInstance[],
  utilities: Utility[],
  pillars: Pillar[],
  walls: Wall[],
  zones: Zone[],
  loadingDocks: LoadingDock[],
  loadingBays: LoadingBay[],
  floorplan: Floorplan,
): Point | null {
  if (!drag?.group?.length) return null
  // A wall reports its offset from where it started; everything else its position.
  if (walls.some((w) => w.id === drag.id)) return { x: drag.x, y: drag.y }
  const from = [...machines, ...forkliftInstances, ...utilities, ...pillars, ...zones].find((i) => i.id === drag.id)
  if (from) return { x: drag.x - from.x, y: drag.y - from.y }
  const dock = loadingDocks.find((item) => item.id === drag.id)
  const point = dock && loadingDockPointAt(floorplan, dock.boundaryOffsetMm)
  if (point) return { x: drag.x - point.x, y: drag.y - point.y }
  const bay = loadingBays.find((item) => item.id === drag.id)
  const center = bay && loadingBayCentroid(bay)
  return center ? { x: drag.x - center.x, y: drag.y - center.y } : null
}

/** The zone being drawn, with its size in metres. */
function ZoneGhost({ kind, a, b, fit }: { kind: ZoneKind; a: Point; b: Point; fit: number }) {
  const r = boxRect(a, b)
  const zone = { kind, colour: ZONE_KINDS[kind].colour, x: r.x + r.width / 2, y: r.y + r.depth / 2, width: r.width, depth: r.depth }
  const big = r.width >= MIN_ZONE_SIZE && r.depth >= MIN_ZONE_SIZE
  return (
    <Group listening={false} opacity={big ? 0.9 : 0.5}>
      <ZoneShape zone={zone} fit={fit} selected />
      <Group x={(r.x + r.width) * SCALE} y={(r.y + r.depth) * SCALE} scaleX={1 / fit} scaleY={1 / fit}>
        <Label x={6} y={6}>
          <Tag fill={CANVAS.selected} cornerRadius={3} />
          <Text fontFamily={CANVAS_MONO_FONT}
            text={`${(r.width / 1000).toFixed(1)} × ${(r.depth / 1000).toFixed(1)} m · ${zoneArea(r)} m²`}
            fontSize={11}
            padding={4}
            fill="black"
          />
        </Label>
      </Group>
    </Group>
  )
}

/** Faint yellow fill with a dashed yellow border. */
function SelectionBox({ rect }: { rect: Box }) {
  const px = { x: rect.x * SCALE, y: rect.y * SCALE, width: rect.width * SCALE, height: rect.depth * SCALE }
  return (
    <Group listening={false}>
      <Rect {...px} fill={CANVAS.selected} opacity={0.12} />
      <Rect {...px} stroke={CANVAS.selected} strokeWidth={1.5} strokeScaleEnabled={false} dash={[6, 4]} />
    </Group>
  )
}

/** The rectangle between two corners, mm. */
function boxRect(a: Point, b: Point): Box {
  return { x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), width: Math.abs(b.x - a.x), depth: Math.abs(b.y - a.y) }
}

function rectangleOutline(a: Point, b: Point): Point[] {
  const rect = boxRect(a, b)
  return [
    { x: rect.x, y: rect.y },
    { x: rect.x + rect.width, y: rect.y },
    { x: rect.x + rect.width, y: rect.y + rect.depth },
    { x: rect.x, y: rect.y + rect.depth },
  ]
}

function ParkingRectangleGhost({ start, end, fit }: { start: Point; end: Point; fit: number }) {
  const rect = boxRect(start, end)
  const px = { x: rect.x * SCALE, y: rect.y * SCALE, width: rect.width * SCALE, height: rect.depth * SCALE }
  return <Group listening={false}>
    <Rect {...px} fill="#facc1533" stroke="#ca8a04" strokeWidth={2 / fit} dash={[8 / fit, 4 / fit]} />
    <Text fontFamily={CANVAS_MONO_FONT} text={`${(rect.width / 1000).toFixed(1)} × ${(rect.depth / 1000).toFixed(1)} m`} x={px.x + 5 / fit} y={px.y + 5 / fit} fontSize={11 / fit} fill="#854d0e" />
  </Group>
}

function expandPoints(points: Point[], padding: number): Point[] {
  const safePadding = Number.isFinite(padding) ? Math.max(0, padding) : 0
  return points.flatMap(({ x, y }) => [
    { x: x - safePadding, y: y - safePadding }, { x: x + safePadding, y: y - safePadding },
    { x: x + safePadding, y: y + safePadding }, { x: x - safePadding, y: y + safePadding },
  ])
}

function pointsBounds(points: Point[]): Box | null {
  if (points.length === 0 || points.some((point) => !Number.isFinite(point.x) || !Number.isFinite(point.y))) return null
  const xs = points.map((point) => point.x)
  const ys = points.map((point) => point.y)
  const x = Math.min(...xs)
  const y = Math.min(...ys)
  return { x, y, width: Math.max(...xs) - x, depth: Math.max(...ys) - y }
}

/**
 * Delete / Backspace removes the selection (one undo step); Esc clears it. Ignored while
 * placing (Esc cancels that instead) or typing in a field.
 */
function useSelectionKeys(onPlacementError: (message: string) => void) {
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      const t = e.target as HTMLElement
      if (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable) return
      const s = usePlanner.getState()
      if (s.commentDraft) {
        s.cancelCommentPlacement()
        return
      }
      if (s.placing?.kind === 'loadingBay' && s.placing.drawMode === 'polygon' && e.key === 'Enter') {
        e.preventDefault()
        const candidate: LoadingBay = {
          id: GHOST_ID,
          name: 'Loading bay',
          ...(s.placing.loadingDockId && { loadingDockId: s.placing.loadingDockId }),
          outline: s.placing.outline,
        }
        const issue = s.floorplan
          ? loadingBayIssue(candidate, s.floorplan, s.loadingDocks, s.loadingBays)
          : 'Create a floorplan before drawing a loading bay.'
        if (issue) {
          onPlacementError(issue)
        } else if (s.addLoadingBay(s.placing.loadingDockId, s.placing.outline)) {
          s.cancelPlacing()
        } else {
          onPlacementError('The loading bay could not be created. Check its shape and overlap.')
        }
        return
      }
      if (s.placing?.kind === 'logistics-path' && e.key === 'Enter') {
        e.preventDefault()
        const kind = s.placing.logisticsKind
        if (!s.addLogisticsPath(kind, s.placing.points)) {
          onPlacementError(kind === 'barrier'
            ? 'This safety barrier intersects a wall, the building boundary, or a loading-dock approach. Adjust its path and try again.'
            : kind === 'pedestrian-route'
              ? 'This pedestrian route intersects a wall, runs inside a truck route, or crosses the outer wall outside an exit or warehouse door. Adjust its path and try again.'
              : kind === 'truck-route'
                ? 'This truck route intersects a wall or crosses the outer wall outside a loading dock or warehouse door. Adjust its path and try again.'
                : 'This access road could not be placed. Draw it from outside toward a loading dock or warehouse door.'
          )
        }
        return
      }
      if (s.placing?.kind === 'barrier-clearance' && e.key === 'Enter') {
        e.preventDefault()
        if (isValidLogisticsPolygon(s.placing.outline)) {
          s.updateSafetyBarrier(s.placing.barrierId, { keepClearOutline: s.placing.outline })
          s.cancelPlacing()
        }
        return
      }
      if (s.placing || s.selectedIds.length === 0) return
      if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault()
        s.removeItems(s.selectedIds)
      } else if (e.key === 'Escape') {
        s.select(null)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [onPlacementError])
}

/** Hold Space and drag to pan without changing the existing empty-floor box-select gesture. */
function useSpacePan() {
  const [active, setActive] = useState(false)

  useEffect(() => {
    function isTyping(target: EventTarget | null) {
      return target instanceof HTMLElement && !!target.closest('input, textarea, [contenteditable="true"]')
    }

    function onKeyDown(e: KeyboardEvent) {
      if (e.code !== 'Space' || isTyping(e.target)) return
      e.preventDefault()
      setActive(true)
    }

    function onKeyUp(e: KeyboardEvent) {
      if (e.code === 'Space') setActive(false)
    }

    function onBlur() {
      setActive(false)
    }

    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('keyup', onKeyUp)
    window.addEventListener('blur', onBlur)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('keyup', onKeyUp)
      window.removeEventListener('blur', onBlur)
    }
  }, [])

  return active
}

/** The ghost under the cursor, or the item being dragged, at its live position. */
function activeItem(
  placing: Placing | null,
  pointer: { x: number; y: number } | null,
  drag: DragState | null,
  machines: MachineInstance[],
  forkliftInstances: ForkliftInstance[],
  truckTypes: TruckType[],
  utilities: Utility[],
  pillars: Pillar[],
  walls: Wall[],
  loadingDocks: LoadingDock[],
  loadingBays: LoadingBay[],
  floorplan: Floorplan,
): Active | null {
  if (placing && pointer) {
    if (placing.kind === 'machine') {
      const item: MachineInstance = {
        id: GHOST_ID,
        typeId: placing.typeId,
        rotation: placing.rotation,
        length: placing.length,
        ...pointer,
      }
      // Conveyor pieces snap onto a nearby free end; other machines onto the end of a belt.
      return { kind: 'machine', item: { ...item, ...snapConveyor(item, machines), ...snapMachineToConveyor(item, machines) } }
    }
    if (placing.kind === 'forklift') {
      const type = truckTypes.find((item) => item.id === placing.typeId)
      if (!type || type.widthMm === null || type.widthMm <= 0 || type.lengthMm === null || type.lengthMm <= 0) return null
      return { kind: 'forklift', item: { id: GHOST_ID, typeId: placing.typeId, rotation: placing.rotation, ...pointer } }
    }
    if (placing.kind === 'pillar') {
      return {
        kind: 'pillar',
        item: { id: GHOST_ID, ...pointer, width: DEFAULT_PILLAR_SIZE, depth: DEFAULT_PILLAR_SIZE },
      }
    }
    // A wall being drawn runs from the first click to the cursor (nothing to show before that).
    if (placing.kind === 'wall') {
      if (!placing.start) return null
      return {
        kind: 'wall',
        item: {
          id: GHOST_ID,
          start: placing.start,
          end: straightenWall(placing.start, pointer),
          thickness: DEFAULT_WALL_THICKNESS,
        },
      }
    }
    // A zone being drawn is shown by the canvas itself (see ZoneShape below).
    if (placing.kind === 'zone') return null
    if (placing.kind === 'loadingBay') {
      const outline = placing.drawMode === 'rectangle'
        ? placing.start ? rectangleOutline(placing.start, pointer) : []
        : placing.outline.length ? [...placing.outline, pointer] : []
      if (!outline.length) return null
      return { kind: 'loadingBay', item: { id: GHOST_ID, name: 'Loading bay', ...(placing.loadingDockId && { loadingDockId: placing.loadingDockId }), outline, ...loadingBayCentroid({ outline }) } }
    }
    if (placing.kind === 'loadingBayDoor') {
      const position = nearestLoadingDockPosition(pointer.x, pointer.y, floorplan)
      const bay = position && nearestLoadingBayForDoor(loadingBays, position.offsetMm, floorplan)
      if (!bay || !position) return null
      return {
        kind: 'loadingBayDoor',
        item: {
          id: GHOST_ID,
          name: `${bay.name} warehouse door`,
          loadingBayId: bay.id,
          widthMm: DEFAULT_WAREHOUSE_DOOR_WIDTH_MM,
          heightMm: 2500,
          boundaryOffsetMm: position.offsetMm,
        },
      }
    }
    if (placing.kind === 'loadingDock') {
      const position = nearestLoadingDockPosition(pointer.x, pointer.y, floorplan)
      if (!position) return null
      return {
        kind: 'loadingDock',
        item: {
          id: GHOST_ID,
          name: 'Loading dock',
          widthMm: DEFAULT_LOADING_DOCK_WIDTH_MM,
          heightMm: DEFAULT_LOADING_DOCK_HEIGHT_MM,
          depthMm: DEFAULT_LOADING_DOCK_DEPTH_MM,
          boundaryOffsetMm: position.offsetMm,
          flowDirection: 'two-way',
          ...position.point,
        },
      }
    }
    if (placing.kind !== 'utility') return null
    const info = UTILITY_KINDS[placing.utilityKind]
    const at = placing.utilityKind === 'exit' ? snapToWall(pointer.x, pointer.y, floorplan) : pointer
    return {
      kind: 'utility',
      item: {
        id: GHOST_ID,
        kind: placing.utilityKind,
        ...at,
        radius: info.defaultRadius,
        capacityKw: info.defaultCapacityKw,
      },
    }
  }
  if (!drag) return null
  const m = machines.find((m) => m.id === drag.id)
  if (m) return { kind: 'machine', item: { ...m, x: drag.x, y: drag.y, ...(drag.rotation !== undefined && { rotation: drag.rotation }) } }
  const forklift = forkliftInstances.find((item) => item.id === drag.id)
  if (forklift) return { kind: 'forklift', item: { ...forklift, x: drag.x, y: drag.y } }
  const u = utilities.find((u) => u.id === drag.id)
  if (u) return { kind: 'utility', item: { ...u, x: drag.x, y: drag.y } }
  const p = pillars.find((p) => p.id === drag.id)
  if (p) return { kind: 'pillar', item: { ...p, x: drag.x, y: drag.y } }
  // A wall's drag state is its offset from where it started.
  const w = walls.find((w) => w.id === drag.id)
  if (w) {
    const shift = (q: Point) => ({ x: q.x + drag.x, y: q.y + drag.y })
    return { kind: 'wall', item: { ...w, start: shift(w.start), end: shift(w.end) } }
  }
  const bay = loadingBays.find((item) => item.id === drag.id)
  if (bay) {
    const center = loadingBayCentroid(bay)
    const dx = drag.x - center.x
    const dy = drag.y - center.y
    return { kind: 'loadingBay', item: { ...bay, outline: bay.outline.map((point) => ({ x: point.x + dx, y: point.y + dy })), x: drag.x, y: drag.y } }
  }
  const dock = loadingDocks.find((item) => item.id === drag.id)
  const dockPosition = nearestLoadingDockPosition(drag.x, drag.y, floorplan)
  if (dock && dockPosition) {
    return {
      kind: 'loadingDock',
      item: { ...dock, boundaryOffsetMm: dockPosition.offsetMm, ...dockPosition.point },
    }
  }
  return null
}

/** Replace the item with the same id, or append it (for the ghost). */
function withItem<T extends { id: string }>(list: T[], item: T): T[] {
  return list.some((x) => x.id === item.id)
    ? list.map((x) => (x.id === item.id ? item : x))
    : [...list, item]
}

/** R rotates and Esc cancels whatever is being placed (ignored while typing in a field). */
function usePlacingKeys() {
  const placing = usePlanner((s) => s.placing !== null)
  const rotatePlacing = usePlanner((s) => s.rotatePlacing)
  const cancelPlacing = usePlanner((s) => s.cancelPlacing)

  useEffect(() => {
    if (!placing) return
    function onKeyDown(e: KeyboardEvent) {
      const t = e.target as HTMLElement
      if (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable) return
      if (e.key === 'Escape') cancelPlacing()
      else if (e.key === 'r' || e.key === 'R') rotatePlacing()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [placing, rotatePlacing, cancelPlacing])
}

/** Space kept between the floor and the edge of the work area, px. */
const VIEW_PADDING = 40
/** Height kept free at the bottom of the work area for the map toolbar, px. */
const TOOLBAR_SPACE = 40
/** Grid lines closer than this on screen are thinned out, px. */
const MIN_GRID_PX = 6

/** Stronger grid lines are drawn at this interval, mm. */
const MAJOR_GRID_MM = 1000

/** All grid lines drawn as one shape per level, so large floors stay fast. */
function Grid({ floorplan, fit }: { floorplan: Floorplan; fit: number }) {
  const { width, depth, gridSize } = floorplan
  // Draw every nth line when the grid would be too dense to see.
  const every = Math.max(1, Math.ceil(MIN_GRID_PX / (gridSize * SCALE * fit)))
  const stepMm = gridSize * every
  // Metre lines only when they fall on minor lines and are not the minor lines themselves.
  const showMajor = stepMm < MAJOR_GRID_MM && MAJOR_GRID_MM % stepMm === 0
  const w = width * SCALE
  const h = depth * SCALE

  return (
    <>
      <GridLines step={stepMm * SCALE} w={w} h={h} stroke={CANVAS.grid} />
      {showMajor && <GridLines step={MAJOR_GRID_MM * SCALE} w={w} h={h} stroke={CANVAS.gridMajor} />}
    </>
  )
}

function GridLines({ step, w, h, stroke }: { step: number; w: number; h: number; stroke: string }) {
  return (
    <Shape
      listening={false}
      stroke={stroke}
      strokeWidth={1}
      strokeScaleEnabled={false}
      sceneFunc={(ctx, shape) => {
        ctx.beginPath()
        for (let x = step; x < w; x += step) {
          ctx.moveTo(x, 0)
          ctx.lineTo(x, h)
        }
        for (let y = step; y < h; y += step) {
          ctx.moveTo(0, y)
          ctx.lineTo(w, y)
        }
        ctx.strokeShape(shape)
      }}
    />
  )
}

/**
 * The middle of the given items' positions, mm (for bringing them into view), or null when
 * none of them is on this floor (e.g. a warning about the whole floor).
 */
function itemsCentre(ids: string[], s: PlannerState, floorplan: Floorplan): Point | null {
  const points: Point[] = []
  for (const id of ids) {
    const item =
      s.machines.find((m) => m.id === id) ??
      s.utilities.find((u) => u.id === id) ??
      s.pillars.find((p) => p.id === id) ??
      s.zones.find((z) => z.id === id) ??
      s.forkliftInstances.find((f) => f.id === id) ??
      s.truckServiceStations.find((t) => t.id === id)
    if (item) {
      points.push({ x: item.x, y: item.y })
      continue
    }
    const wall = s.walls.find((w) => w.id === id)
    if (wall) {
      points.push({ x: (wall.start.x + wall.end.x) / 2, y: (wall.start.y + wall.end.y) / 2 })
      continue
    }
    const dock = s.loadingDocks.find((d) => d.id === id)
    const dockPoint = dock && loadingDockPointAt(floorplan, dock.boundaryOffsetMm)
    if (dockPoint) {
      points.push(dockPoint)
      continue
    }
    const bay = s.loadingBays.find((b) => b.id === id)
    if (bay && bay.outline.length > 0) points.push(loadingBayCentroid(bay))
  }
  if (points.length === 0) return null
  return {
    x: points.reduce((sum, p) => sum + p.x, 0) / points.length,
    y: points.reduce((sum, p) => sum + p.y, 0) / points.length,
  }
}
