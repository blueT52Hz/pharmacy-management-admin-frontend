import type { DrugType } from '@/api/contract'
import { store } from '@/mocks/store'

const PREFIX: Record<DrugType, string> = { drug: 'TH', goods: 'HH' }

/** Mã tự sinh như KiotViet: tiền tố theo loại + số lớn nhất hiện có + 1, đệm 4 chữ số. */
export function nextDrugCode(type: DrugType): string {
  const prefix = PREFIX[type]
  const rx = new RegExp(`^${prefix}(\\d+)$`)
  const max = store.drugs.reduce((m, d) => {
    const hit = rx.exec(d.code)
    return hit ? Math.max(m, Number(hit[1])) : m
  }, 0)
  return `${prefix}${String(max + 1).padStart(4, '0')}`
}
