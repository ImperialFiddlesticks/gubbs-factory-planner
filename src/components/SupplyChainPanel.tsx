import { useState } from 'react'
import { Box, ChevronDown, ChevronUp, Play, RotateCcw, ShieldCheck, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { machineTypeFor } from '@/data/catalog'
import { usePlanner } from '@/store'
import { useSupplyChain } from '@/lib/supplyChainStore'
import { ACTIONS, MATERIALS, MAX_INVENTORY, MAX_SEVERITY, SCENARIOS, getMaterial, simulate, stationStatus, type ScenarioId } from '@/lib/supplyChain'
import { STATUS_LABELS } from '@/lib/resilienceVisuals'

const number = (value: number) => Number(value.toFixed(1)).toString()

export function SupplyChainPanel({ onOpenSimulation, selectedStationId }: { onOpenSimulation?: () => void; selectedStationId?: string | null }) {
  const state = useSupplyChain()
  const machines = usePlanner((s) => s.machines)
  const plannerSelection = usePlanner((s) => s.selectedId)
  const selectedId = selectedStationId === undefined ? plannerSelection : selectedStationId
  const [collapsed, setCollapsed] = useState(false)
  if (!state.open) return null
  const result = simulate(state)
  const baseline = simulate({ ...state, actions: [] })
  const material = getMaterial(state.materialId)
  const scenario = SCENARIOS.find((item) => item.id === state.scenario) ?? SCENARIOS[0]
  const affected = machines.filter((machine) => {
    const type = machineTypeFor(machine)
    return type && !type.conveyor && material.categories.includes(type.category)
  })
  const selected = affected.find((machine) => machine.id === selectedId)
  const selectedType = selected ? machineTypeFor(selected) : undefined
  const status = stationStatus(selectedType?.category, material, result)

  return (
    <aside aria-label="Production Resilience Simulator" className="fixed bottom-4 right-4 z-40 flex max-h-[calc(100dvh-104px)] w-[400px] max-w-[calc(100vw-32px)] flex-col overflow-hidden rounded-lg border bg-card text-card-foreground shadow-lift">
      <header className="flex shrink-0 items-center gap-2 border-b px-3 py-2">
        <ShieldCheck className="size-4 shrink-0 text-primary" />
        <h2 className="min-w-0 flex-1 text-sm font-bold leading-tight">Production Resilience Simulator</h2>
        <Button size="icon" variant="ghost" className="size-7 shrink-0" aria-label={collapsed ? 'Expand simulator' : 'Collapse simulator'} onClick={() => setCollapsed((value) => !value)}>{collapsed ? <ChevronUp /> : <ChevronDown />}</Button>
        <Button size="icon" variant="ghost" className="size-7 shrink-0" aria-label="Close simulator" onClick={() => state.setOpen(false)}><X /></Button>
      </header>
      {!collapsed && <>
        <div className="shrink-0 border-b bg-muted/40 px-3 py-2">
          <p className="mb-1 text-[10px] font-semibold uppercase text-muted-foreground">Mock demo · one production period</p>
          <dl aria-label="Material balance" aria-live="polite" className="grid grid-cols-3 gap-2">
            <div className="col-span-3 flex items-baseline justify-between gap-3"><dt className="text-sm font-bold">Does the material cover the plan?</dt><dd className="text-3xl font-bold tabular-nums text-primary">{number(result.coverage)}%</dd></div>
            <div><dt className="text-xs text-muted-foreground">Need</dt><dd className="text-xl font-bold tabular-nums">{number(result.required)}</dd></div>
            <div><dt className="text-xs text-muted-foreground">Have</dt><dd className="text-xl font-bold tabular-nums">{number(result.available)}</dd></div>
            <div><dt className="text-xs text-muted-foreground">Missing</dt><dd className={`text-xl font-bold tabular-nums ${result.deficit > 0 ? 'text-destructive' : ''}`}>{number(result.deficit)}</dd></div>
          </dl>
          <p className="mt-1 text-xs">{result.deficit > 0 ? `You need ${number(result.deficit)} more units of ${material.name.toLowerCase()}.` : 'Enough material. No shortage.'}</p>
        </div>
        <div className="min-h-0 space-y-3 overflow-y-auto p-3 text-xs leading-relaxed">
          <div className="flex flex-wrap gap-2">
            <Button size="sm" aria-label="Run Demo Scenario" onClick={() => { state.runDemo(); setCollapsed(false) }}><Play /> Try +50% demand</Button>
            {onOpenSimulation && <Button size="sm" variant="outline" onClick={onOpenSimulation}><Box /> View in 3D</Button>}
          </div>
          <section className="space-y-2" aria-label="Scenario controls">
            <div className="grid grid-cols-2 gap-2">
            <label className="block font-semibold">What changes?
              <select aria-label="Scenario" value={state.scenario} onChange={(event) => state.setScenario(event.target.value as ScenarioId)} className="mt-1 w-full rounded-md border bg-background px-2 py-1.5 text-sm">
                {SCENARIOS.map((item) => <option key={item.id} value={item.id}>{item.id === 'increased-demand' ? 'More demand' : item.id === 'material-shortage' ? 'Less material' : 'Supplier delivers less'}</option>)}
              </select>
            </label>
            <label className="block font-semibold">Material
              <select aria-label="Material" value={state.materialId} onChange={(event) => state.setMaterial(event.target.value)} className="mt-1 w-full rounded-md border bg-background px-2 py-1.5 text-sm">
                {MATERIALS.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
              </select>
            </label>
            </div>
            <p className="text-muted-foreground">{scenario.description}</p>
            <label className="block">
              <span className="flex items-start justify-between gap-3"><span>{state.scenario === 'increased-demand' ? 'Extra demand' : 'Supply lost'}</span><strong className="shrink-0">{state.severity}%</strong></span>
              <input aria-label="Scenario severity" type="range" min={0} max={MAX_SEVERITY} value={state.severity} onChange={(event) => state.setSeverity(Number(event.target.value))} className="w-full accent-primary" />
              <span className="flex justify-between text-[10px] text-muted-foreground"><span>No change · 0%</span><span>100%</span></span>
            </label>
            <details className="text-muted-foreground">
            <summary className="cursor-pointer py-1">Stock & calculation</summary>
            <label className="mt-2 block">
              <span className="flex justify-between"><span>Available inventory</span><strong>{state.inventory} units</strong></span>
              <input aria-label="Available inventory" type="range" min={0} max={MAX_INVENTORY} value={state.inventory} onChange={(event) => state.setInventory(Number(event.target.value))} className="w-full accent-primary" />
            </label>
            <p className="bg-muted/40 px-2 py-1.5 text-[11px]">Supply {number(result.supplierSupply)}{result.alternativeSupply > 0 ? ` + backup ${number(result.alternativeSupply)}` : ''} + stock {number(result.inventory)} = <strong>{number(result.available)} available units</strong>. Normal demand and supplier capacity: 100 units each.</p>
            </details>
          </section>

          <section className="space-y-2 border-t pt-2" aria-label="Station impact">
            <p><strong>{affected.length} stations</strong> use {material.name.toLowerCase()}.</p>
            {affected.length === 0 && <p className="text-muted-foreground">No matching stations to highlight.</p>}
            {selected && status && <div className="border-l-2 border-primary pl-2" aria-label="Selected station impact"><p className="font-semibold">{selected.name ?? selectedType?.name}</p><p>{STATUS_LABELS[status]}: {number(result.coverage)}% of its simulated {material.name.toLowerCase()} requirement is covered.{result.deficit > 0 ? ' A deficit remains for this period.' : ''}</p></div>}
            <details className="text-muted-foreground"><summary className="cursor-pointer">Station colours</summary>
            <ul className="mt-1 grid grid-cols-2 gap-x-2 gap-y-1 text-[10px] text-muted-foreground">
              <li className="flex items-center gap-1.5"><span className="size-2 shrink-0 rounded-full bg-[var(--feedback-green)]" />Green: fully covered</li>
              <li className="flex items-center gap-1.5"><span className="size-2 shrink-0 rounded-full bg-accent" />Yellow: 90–&lt;100% covered</li>
              <li className="flex items-center gap-1.5"><span className="size-2 shrink-0 rounded-full bg-destructive" />Red: below 90% covered</li>
              <li className="flex items-center gap-1.5"><span className="size-2 shrink-0 rounded-full bg-primary" />Blue: covered after action</li>
            </ul>
            </details>
          </section>

          {(result.deficit > 0 || state.actions.length > 0) && <section className="space-y-2 border-t pt-2" aria-labelledby="resilience-actions">
            <div className="flex items-center justify-between gap-2"><h3 id="resilience-actions" className="text-sm font-bold">How can we fix it?</h3>{state.actions.length > 0 && <Button size="sm" variant="ghost" onClick={state.resetActions}><RotateCcw /> Reset actions</Button>}</div>
            {state.actions.length > 0 && <p className="font-semibold text-primary">Material covered: {number(baseline.coverage)}% → {number(result.coverage)}%</p>}
            {ACTIONS.map((action) => {
              const applied = state.actions.includes(action.id)
              const preview = simulate({ ...state, actions: [...state.actions, action.id] })
              return <div key={action.id} className="space-y-1 border-b pb-2 last:border-0">
                <div className="flex items-center justify-between gap-2"><div className="min-w-0"><h4 className="font-bold">{action.id === 'alternative-supplier' ? 'Backup supplier · +30 units' : action.id === 'safety-stock' ? 'Extra stock · +20 units' : 'Make less now · −20% demand'}</h4><p className="text-primary">{applied ? 'Applied' : `${number(result.coverage)}% → ${number(preview.coverage)}% covered`}</p></div><Button size="sm" variant={applied ? 'secondary' : 'outline'} disabled={applied} aria-label={`Apply ${action.name}`} onClick={() => state.applyAction(action.id)}>{applied ? 'Applied' : 'Apply'}</Button></div>
                <details className="text-[10px] text-muted-foreground"><summary className="cursor-pointer">Trade-off & details</summary><p>{action.description}{action.id === 'alternative-supplier' ? ` Partner: ${material.alternativeSupplier}.` : ''}</p><p>Trade-off: {action.tradeOff}</p></details>
              </div>
            })}
          </section>}
          <div className="flex justify-end border-t pt-2"><Button size="sm" variant="outline" onClick={state.reset}><RotateCcw /> Reset simulation</Button></div>
          <p className="text-[10px] text-muted-foreground">Mock material estimates, not actual production capacity. Your layout stays unchanged.</p>
        </div>
      </>}
    </aside>
  )
}