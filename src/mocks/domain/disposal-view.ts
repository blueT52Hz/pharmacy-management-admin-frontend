import { DISPOSAL_CANCELLABLE_DQG, type Disposal, type DisposalDetail, type DisposalLine, type DisposalSummary } from '@/api/contract'
import { store } from '@/mocks/store'
import { getDrugCost } from './drug-cost'
import { dqgTxOfDisposal } from './disposal'

/** Dòng của một phiếu (tham chiếu thẳng vào store). */
export const linesOfDisposal = (id: string) => store.disposalLines.filter((l) => l.disposalId === id)

const userName = (id?: string) => (id ? (store.users.find((u) => u.id === id)?.fullName ?? id) : undefined)

/** Giá vốn hiển thị: đã chụp lúc Hoàn thành, hoặc giá vốn bình quân hiện tại (phiếu tạm / đã huỷ từ phiếu tạm). */
const costOf = (d: Disposal, l: DisposalLine) => l.unitCost ?? getDrugCost(d.branchId, l.drugId)?.avgCost ?? 0

export function toDisposalSummary(d: Disposal): DisposalSummary {
  const lines = linesOfDisposal(d.id)
  return {
    ...d,
    issuerName: userName(d.issuerId) ?? '-',
    createdByName: userName(d.createdBy) ?? '-',
    branchName: store.branches.find((b) => b.id === d.branchId)?.name ?? d.branchId,
    lineCount: new Set(lines.map((l) => l.drugId)).size,
    totalQty: lines.reduce((s, l) => s + l.qty, 0),
    totalValue: lines.reduce((s, l) => s + l.qty * costOf(d, l), 0),
    dqgStatus: dqgTxOfDisposal(d.id)?.status,
    dqgLocked: ![...DISPOSAL_CANCELLABLE_DQG, undefined].includes(dqgTxOfDisposal(d.id)?.status),
  }
}

/** Chi tiết: ghép tên thuốc, đơn vị gốc, số lô, HSD, giá vốn hiển thị vào từng dòng. */
export function toDisposalDetail(d: Disposal): DisposalDetail {
  const lines = linesOfDisposal(d.id).map((l) => {
    const drug = store.drugs.find((x) => x.id === l.drugId)
    const lot = store.lots.find((x) => x.id === l.lotId)
    return {
      ...l,
      drugCode: drug?.code ?? '',
      drugName: drug?.name ?? '-',
      unitName: store.units.find((u) => u.id === drug?.baseUnitId)?.name ?? '',
      lotNumber: lot?.lotNumber ?? '-',
      expDate: lot?.expDate ?? '',
      displayCost: costOf(d, l),
    }
  })
  return { ...toDisposalSummary(d), lines }
}
