/** Isolated, fictional one-period material balance; never predicts factory output. */
import type { EquipmentCategoryId } from '@/data/categories'

export const NORMAL_DEMAND = 100
export const NORMAL_SUPPLY = 100
export const DEFAULT_INVENTORY = 10
export const MAX_SEVERITY = 100
export const MAX_INVENTORY = 100

export const SCENARIOS = [
  { id: 'material-shortage', name: 'Material Shortage', description: 'Less raw material is available from your supplier.', control: 'Reduction in available material' },
  { id: 'increased-demand', name: 'Increased Demand', description: 'Production needs more material; supplier capacity stays unchanged.', control: 'Increase in material demand' },
  { id: 'supplier-disruption', name: 'Supplier Disruption', description: 'Your supplier delivers only part of its normal capacity.', control: 'Reduction in supplier deliveries' },
] as const
export type ScenarioId = typeof SCENARIOS[number]['id']

export interface Material {
  id: string
  name: string
  alternativeSupplier: string
  categories: EquipmentCategoryId[]
}
export const MATERIALS: Material[] = [
  { id: 'titanium', name: 'Titanium', alternativeSupplier: 'Titanium Partner AB', categories: ['machining', 'forming'] },
  { id: 'aluminium', name: 'Aluminium', alternativeSupplier: 'Baltic Metals Oy', categories: ['machining', 'forming'] },
  { id: 'steel', name: 'Special steel', alternativeSupplier: 'Special Metals GmbH', categories: ['welding'] },
  { id: 'electronics', name: 'Electronics', alternativeSupplier: 'Nordic Electronics AS', categories: ['assembly-packing'] },
]
export function getMaterial(id: string): Material {
  const material = MATERIALS.find((item) => item.id === id) ?? MATERIALS[0]
  if (!material) throw new Error('Demo materials are missing')
  return material
}

export const ACTIONS = [
  { id: 'alternative-supplier', name: 'Alternative Supplier', description: 'Add 30 units from a fictional, already-approved supplier.', tradeOff: 'Higher purchasing cost; limited to 30 extra units this period.' },
  { id: 'safety-stock', name: 'Increase Safety Stock', description: 'Add 20 units of simulated inventory for this period.', tradeOff: 'More storage and tied-up capital; assumes stock is already available.' },
  { id: 'production-plan', name: 'Adjust Production Plan', description: 'Reschedule 20% of this period’s material demand.', tradeOff: 'Less planned work this period; deferred demand still needs to be met later.' },
] as const
export type ActionId = typeof ACTIONS[number]['id']
export interface BalanceInput {
  scenario: ScenarioId
  severity: number
  inventory: number
  actions: ActionId[]
}
export type StationStatus = 'covered' | 'risk' | 'insufficient' | 'mitigated'
export function simulate(input: BalanceInput) {
  const severity = Math.min(MAX_SEVERITY, Math.max(0, input.severity)) / 100
  const originalDemand = NORMAL_DEMAND * (input.scenario === 'increased-demand' ? 1 + severity : 1)
  const required = originalDemand * (input.actions.includes('production-plan') ? 0.8 : 1)
  const supplierSupply = NORMAL_SUPPLY * (input.scenario === 'increased-demand' ? 1 : 1 - severity)
  const alternativeSupply = input.actions.includes('alternative-supplier') ? 30 : 0
  const inventory = Math.min(MAX_INVENTORY, Math.max(0, input.inventory)) + (input.actions.includes('safety-stock') ? 20 : 0)
  const available = supplierSupply + alternativeSupply + inventory
  const deficit = Math.max(0, required - available)
  const coverage = Math.min(100, available / required * 100)
  // Yellow = a small deficit (90–<100% covered); red = below 90%.
  const status: StationStatus = deficit > 0 ? (coverage >= 90 ? 'risk' : 'insufficient') : input.actions.length ? 'mitigated' : 'covered'
  return { required, available, deficit, coverage, supplierSupply, alternativeSupply, inventory, originalDemand, deferredDemand: originalDemand - required, status }
}
export type BalanceResult = ReturnType<typeof simulate>
export function stationStatus(category: EquipmentCategoryId | undefined, material: Material, result: BalanceResult): StationStatus | null {
  return category && material.categories.includes(category) ? result.status : null
}