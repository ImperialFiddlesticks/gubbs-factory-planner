import { useState } from 'react'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { useSupplyChain } from '@/lib/supplyChainStore'
import { Button } from '@/components/ui/button'
import { GoalCounter } from '@/components/GoalCounter'
import { ProjectSwitcher } from '@/components/ProjectSwitcher'
import { FoundryBrand } from '@/components/FoundryBrand'
import { DEFAULT_FACTORY_HEIGHT_MM } from '@/data/defaults'
import { useSyncExternalStore } from 'react'
import { Bell, CircleHelp, Volume2, VolumeX } from 'lucide-react'
import { isMuted, playSound, setMuted, subscribeMuted } from '@/lib/sound'
import { cn } from '@/lib/utils'
import { usePlanner } from '@/store'

interface TopBarProps {
  /** Opens the wizard for a new project (from the project menu). */
  onNewFloor: () => void
  onOpenSimulation: () => void
  onOpenTimeEstimates: () => void
  onOpenSafetyReports: () => void
  onOpenRiskOverview: () => void
  onOpenFactoryProperties: () => void
  onOpenHelp: () => void
  onOpenNotifications: () => void
}

export function TopBar({
  onNewFloor,
  onOpenSimulation,
  onOpenTimeEstimates,
  onOpenSafetyReports,
  onOpenRiskOverview,
  onOpenFactoryProperties,
  onOpenHelp,
  onOpenNotifications,
}: TopBarProps) {
  const [simulationMenuOpen, setSimulationMenuOpen] = useState(false)
  const floorplan = usePlanner((s) => s.floorplan)

  return (
    <header className="foundry-header planner-topbar relative z-10 col-span-3 flex h-14 items-center gap-6 border-b px-4 pr-16 shadow-soft">
      <FoundryBrand />

      {floorplan && <ProjectSwitcher onNewProject={onNewFloor} />}

      {floorplan && (
        <button
          type="button"
          onClick={onOpenFactoryProperties}
          aria-label="Open factory properties"
          title="Edit factory dimensions"
          className="whitespace-nowrap rounded-md px-2 py-1 font-mono text-sm font-medium tabular-nums text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {formatMetres(floorplan.width)} × {formatMetres(floorplan.depth)} × {formatMetres(floorplan.height ?? DEFAULT_FACTORY_HEIGHT_MM)} m
        </button>
      )}

      {floorplan && <GoalCounter onOpenRiskOverview={onOpenRiskOverview} onOpenSafetyReports={onOpenSafetyReports} />}

      {floorplan && (
        <Popover open={simulationMenuOpen} onOpenChange={setSimulationMenuOpen}>
          <PopoverTrigger asChild><Button type="button" variant="outline" size="sm">Simulation</Button></PopoverTrigger>
          <PopoverContent align="end" className="flex w-52 flex-col gap-1 p-2">
            <Button variant="ghost" className="justify-start" onClick={() => { setSimulationMenuOpen(false); onOpenSimulation() }}>3D &amp; simulation</Button>
            <Button variant="ghost" className="justify-start" onClick={() => { setSimulationMenuOpen(false); useSupplyChain.getState().setOpen(true) }}>Production resilience</Button>
            <Button variant="ghost" className="justify-start" onClick={() => { setSimulationMenuOpen(false); onOpenTimeEstimates() }}>Time estimates</Button>
          </PopoverContent>
        </Popover>
      )}

      <SoundToggle />
      <button
        type="button"
        onClick={onOpenHelp}
        aria-label="Help"
        title="Show Factory Planner instructions"
        className="inline-flex shrink-0 items-center gap-2 rounded-md border bg-card px-3 py-1.5 text-sm text-foreground shadow-soft transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <CircleHelp className="size-4" aria-hidden />
        Help
      </button>
      <button
        type="button"
        onClick={onOpenNotifications}
        aria-label="Notifications"
        title="Open layout checks"
        className="relative grid size-8 shrink-0 place-items-center rounded-full border bg-card text-foreground shadow-soft transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <Bell className="size-4" aria-hidden />
        <span className="absolute top-1 right-1 size-2 rounded-full bg-(--foundry-info) ring-2 ring-(--foundry-charcoal)" aria-hidden />
      </button>
    </header>
  )
}

/** Turns the game sounds on or off; remembered in this browser. */
function SoundToggle() {
  const muted = useSyncExternalStore(subscribeMuted, isMuted)
  const Icon = muted ? VolumeX : Volume2
  return (
    <button
      type="button"
      onClick={() => {
        setMuted(!muted)
        if (muted) playSound('pick')
      }}
      aria-pressed={!muted}
      aria-label={muted ? 'Turn sounds on' : 'Turn sounds off'}
      title={muted ? 'Sounds off: click to turn on' : 'Sounds on: click to mute'}
      className="ml-auto grid size-8 shrink-0 place-items-center rounded-full border bg-card text-foreground shadow-soft transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <Icon className={cn('size-4', muted && 'text-muted-foreground')} aria-hidden />
    </button>
  )
}

function formatMetres(mm: number) {
  return String(Number((mm / 1000).toFixed(2)))
}