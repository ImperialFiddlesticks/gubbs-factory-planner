import { create } from 'zustand'
import { DEFAULT_INVENTORY, MAX_INVENTORY, MAX_SEVERITY, type ActionId, type ScenarioId } from '@/lib/supplyChain'

const defaults = { scenario: 'increased-demand' as ScenarioId, severity: 0, inventory: DEFAULT_INVENTORY, actions: [] as ActionId[] }
interface SupplyChainState {
  open: boolean
  materialId: string
  scenario: ScenarioId
  severity: number
  inventory: number
  actions: ActionId[]
  setOpen: (open: boolean) => void
  setMaterial: (id: string) => void
  setScenario: (scenario: ScenarioId) => void
  setSeverity: (severity: number) => void
  setInventory: (inventory: number) => void
  applyAction: (action: ActionId) => void
  resetActions: () => void
  reset: () => void
  runDemo: () => void
}
/** Deliberately separate from planner data and browser persistence. */
export const useSupplyChain = create<SupplyChainState>((set) => ({
  ...defaults,
  open: false,
  materialId: 'aluminium',
  setOpen: (open) => set({ open }),
  setMaterial: (materialId) => set({ materialId, actions: [] }),
  setScenario: (scenario) => set({ scenario, actions: [] }),
  setSeverity: (severity) => set({ severity: Math.min(MAX_SEVERITY, Math.max(0, severity)) }),
  setInventory: (inventory) => set({ inventory: Math.min(MAX_INVENTORY, Math.max(0, inventory)) }),
  applyAction: (action) => set((state) => ({ actions: [...new Set([...state.actions, action])] })),
  resetActions: () => set({ actions: [] }),
  reset: () => set({ ...defaults, materialId: 'aluminium' }),
  runDemo: () => set({ open: true, materialId: 'aluminium', scenario: 'increased-demand', severity: 50, inventory: 10, actions: [] }),
}))