import { z } from 'zod'
import type { PersistOptions } from 'zustand/middleware'
import { getMachineType } from '@/data/catalog'
import { DEFAULT_LAYERS } from '@/data/layers'
import type { PlannerState } from '@/store'
import {
  FloorplanSchema,
  LayoutCommentSchema,
  MachineInstanceSchema,
  PillarSchema,
  UtilitySchema,
  WallSchema,
  ZoneSchema,
  LoadingDockSchema,
  LoadingBaySchema,
  LoadingBayDoorSchema,
  TruckTypeSchema,
  ForkliftInstanceSchema,
  TruckParkingSpotSchema,
  TruckServiceStationSchema,
  TruckRouteSchema,
  PedestrianRouteSchema,
  PedestrianCrossingSchema,
  SafetyBarrierSchema,
} from '@/types'

/**
 * Autosave: the current layout is kept in the browser (localStorage) and restored after a
 * refresh or a closed tab. Saved on every change. Only the layout, the wizard answers and a
 * few preferences are kept; selection, placing and screen are not.
 */

/** localStorage key. Bump `version` below if the saved shape changes incompatibly. */
const SAVE_KEY = 'gubbs-factory-planner'

type Saved = Pick<
  PlannerState,
  'floorplan' | 'machines' | 'utilities' | 'pillars' | 'walls' | 'zones' | 'loadingDocks' | 'loadingBays' | 'loadingBayDoors' | 'truckTypes' | 'forkliftInstances' | 'truckParkingSpots' | 'truckServiceStations' | 'truckRoutes' | 'pedestrianRoutes' | 'pedestrianCrossings' | 'safetyBarriers' | 'comments' | 'setup' | 'projects' | 'layers' | 'conveyorLength'
>

/** A saved (not open) project. */
export const ProjectSchema = z.object({
  floorplan: FloorplanSchema,
  machines: z.array(MachineInstanceSchema),
  utilities: z.array(UtilitySchema),
  pillars: z.array(PillarSchema),
  walls: z.array(WallSchema),
  zones: z.array(ZoneSchema).default([]),
  loadingDocks: z.array(LoadingDockSchema).default([]),
  loadingBays: z.array(LoadingBaySchema).default([]),
  loadingBayDoors: z.array(LoadingBayDoorSchema).default([]),
  truckTypes: z.array(TruckTypeSchema).default([]),
  forkliftInstances: z.array(ForkliftInstanceSchema).default([]),
  truckParkingSpots: z.array(TruckParkingSpotSchema).default([]),
  truckServiceStations: z.array(TruckServiceStationSchema).default([]),
  truckRoutes: z.array(TruckRouteSchema).default([]),
  pedestrianRoutes: z.array(PedestrianRouteSchema).default([]),
  pedestrianCrossings: z.array(PedestrianCrossingSchema).default([]),
  safetyBarriers: z.array(SafetyBarrierSchema).default([]),
  comments: z.array(LayoutCommentSchema).default([]),
  setup: z.record(z.string(), z.unknown()).optional(),
})

/**
 * What is checked when loading. Layout data must match the backend contract; anything that
 * doesn't is ignored and the planner starts empty, rather than crashing on old or broken data.
 */
const SavedSchema = z.object({
  floorplan: FloorplanSchema.nullable(),
  machines: z.array(MachineInstanceSchema),
  utilities: z.array(UtilitySchema),
  pillars: z.array(PillarSchema),
  walls: z.array(WallSchema),
  zones: z.array(ZoneSchema).optional(),
  loadingDocks: z.array(LoadingDockSchema).optional(),
  loadingBays: z.array(LoadingBaySchema).optional(),
  loadingBayDoors: z.array(LoadingBayDoorSchema).optional(),
  truckTypes: z.array(TruckTypeSchema).optional(),
  forkliftInstances: z.array(ForkliftInstanceSchema).optional(),
  truckParkingSpots: z.array(TruckParkingSpotSchema).optional(),
  truckServiceStations: z.array(TruckServiceStationSchema).optional(),
  truckRoutes: z.array(TruckRouteSchema).optional(),
  pedestrianRoutes: z.array(PedestrianRouteSchema).optional(),
  pedestrianCrossings: z.array(PedestrianCrossingSchema).optional(),
  safetyBarriers: z.array(SafetyBarrierSchema).optional(),
  comments: z.array(LayoutCommentSchema).optional(),
  // Wizard answers and preferences are merged over the defaults, so a missing field is fine.
  setup: z.record(z.string(), z.unknown()).optional(),
  // Checked one by one below, so one broken project doesn't lose the others.
  projects: z.array(z.unknown()).optional(),
  layers: z.record(z.string(), z.boolean()).optional(),
  conveyorLength: z.number().positive().optional(),
})

export const autosave: PersistOptions<PlannerState, Saved> = {
  name: SAVE_KEY,
  version: 2,
  migrate: (persisted) => persisted as Saved,
  partialize: (s) => ({
    floorplan: s.floorplan,
    machines: s.machines,
    utilities: s.utilities,
    pillars: s.pillars,
    walls: s.walls,
    zones: s.zones,
    loadingDocks: s.loadingDocks,
    loadingBays: s.loadingBays,
    loadingBayDoors: s.loadingBayDoors,
    truckTypes: s.truckTypes,
    forkliftInstances: s.forkliftInstances,
    truckParkingSpots: s.truckParkingSpots,
    truckServiceStations: s.truckServiceStations,
    truckRoutes: s.truckRoutes,
    pedestrianRoutes: s.pedestrianRoutes,
    pedestrianCrossings: s.pedestrianCrossings,
    safetyBarriers: s.safetyBarriers,
    comments: s.comments,
    setup: s.setup,
    projects: s.projects,
    layers: s.layers,
    conveyorLength: s.conveyorLength,
  }),
  merge: (persisted, current) => {
    const parsed = SavedSchema.safeParse(persisted)
    if (!parsed.success) return current
    const saved = parsed.data
    return {
      ...current,
      floorplan: saved.floorplan,
      // Machines whose type has left the catalog are dropped.
      machines: saved.machines.filter((m) => getMachineType(m.typeId)),
      utilities: saved.utilities,
      pillars: saved.pillars,
      walls: saved.walls,
      zones: saved.zones ?? [],
      loadingDocks: (saved.loadingDocks ?? []).map((dock) => ({
        ...dock,
        heightMm: dock.heightMm ?? 3000,
        depthMm: dock.depthMm ?? 1000,
      })),
      loadingBays: saved.loadingBays ?? [],
      loadingBayDoors: saved.loadingBayDoors ?? [],
      truckTypes: saved.truckTypes ?? [],
      forkliftInstances: saved.forkliftInstances ?? [],
      truckParkingSpots: saved.truckParkingSpots ?? [],
      truckServiceStations: saved.truckServiceStations ?? [],
      truckRoutes: saved.truckRoutes ?? [],
      pedestrianRoutes: saved.pedestrianRoutes ?? [],
      pedestrianCrossings: saved.pedestrianCrossings ?? [],
      safetyBarriers: saved.safetyBarriers ?? [],
      comments: saved.comments ?? [],
      setup: { ...current.setup, ...saved.setup },
      projects: (saved.projects ?? []).flatMap((raw) => {
        const p = ProjectSchema.safeParse(raw)
        if (!p.success) return []
        return [
          {
            ...p.data,
            machines: p.data.machines.filter((m) => getMachineType(m.typeId)),
            forkliftInstances: (p.data.forkliftInstances ?? []).filter((instance) => p.data.truckTypes.some((type) => type.id === instance.typeId)),
            // current.setup is the default answers when loading.
            setup: { ...current.setup, ...p.data.setup },
          },
        ]
      }),
      layers: { ...DEFAULT_LAYERS, ...saved.layers },
      conveyorLength: saved.conveyorLength ?? current.conveyorLength,
      // A saved floor reopens straight in the planner.
      screen: saved.floorplan ? 'planner' : current.screen,
    }
  },
}
