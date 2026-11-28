import { COLORS } from '@/theme'
import type { StationStatus } from '@/lib/supplyChain'

/** Canvas colours mirror the planner's semantic CSS tokens. */
export const STATUS_COLOURS: Record<StationStatus, string> = {
  covered: COLORS.green, risk: COLORS.yellow, insufficient: COLORS.red, mitigated: COLORS.blue,
}
export const STATUS_LABELS: Record<StationStatus, string> = {
  covered: 'Material requirements covered', risk: 'Material shortage risk', insufficient: 'Insufficient material', mitigated: 'Material covered after mitigation',
}