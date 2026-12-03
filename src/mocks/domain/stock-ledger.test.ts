import { store } from '@/mocks/store'
import { describe, expect, it } from 'vitest'
import {
  buildLedgerEntries,
  groupEntries,
  toDetailLine,
  toDocumentRow,
} from './stock-ledger'

describe('mock sổ kho gom theo phiếu', () => {
  it('kiểm kho khớp hoàn toàn xuất hiện như một nhóm STOCK_TAKE số lượng 0, không vào bút toán', () => {
    const lot = store.lots[0]
    const branchId = store.branches[0].id
    store.stockCounts.push({
      id: 'cnt-1',
      code: 'KK999',
      branchId,
      countDate: '2026-12-02T08:00:00.000Z',
      status: 'completed',
      createdBy: store.users[0].id,
      createdAt: '2026-12-02T08:00:00.000Z',
      completedAt: '2026-12-02T09:00:00.000Z',
    } as (typeof store.stockCounts)[number])
    store.stockCountLines.push({
      id: 'cl-1',
      countId: 'cnt-1',
      drugId: lot.drugId,
      lotId: lot.id,
      systemQty: 5,
      countedQty: 5,
    })
    const entries = buildLedgerEntries()
    const g = groupEntries(entries).find(
      (x) => x.entries[0].groupRefId === 'cnt-1'
    )
    expect(g?.type).toBe('STOCK_TAKE')
    const row = toDocumentRow(g!, true)
    expect(row.totalQuantity).toBe(0)
    expect(row.itemCount).toBe(1)
    expect(row.totalValue).toBeNull()
    const line = toDetailLine(g!.entries[0], true, true, 'SENT')
    expect(line).toMatchObject({
      at: null,
      quantity: 0,
      systemQuantity: 5,
      actualQuantity: 5,
    })
    expect(line.dqgLine?.basis).toBe('SENT')
    // Không có bút toán thật cho phiếu này.
    expect(store.stockMovements.some((m) => m.refId === 'cnt-1')).toBe(false)
  })

  it('tồn khởi tạo không gom thành một phiếu khổng lồ và có đủ nhiều trạng thái liên thông', () => {
    const groups = groupEntries(buildLedgerEntries())
    expect(
      Math.max(
        ...groups.map((g) => new Set(g.entries.map((e) => e.m.drugId)).size)
      )
    ).toBeLessThanOrEqual(8)
    const statuses = new Set(
      groups.map((g) => toDocumentRow(g, true).dqg?.status ?? null)
    )
    expect(statuses.size).toBeGreaterThanOrEqual(4)
  })

  it('phiếu nhập đã huỷ: có cờ cancelled/cancelledAt, bút toán đảo isReversal và tổng SL về 0', () => {
    const lot = store.lots[0]
    const branchId = store.branches[0].id
    const base = {
      branchId,
      drugId: lot.drugId,
      lotId: lot.id,
      type: 'receipt' as const,
      refId: 'gr-cancel-1',
      createdBy: store.users[0].id,
    }
    store.stockMovements.push(
      {
        ...base,
        id: 'mv-gr-in',
        qtyDelta: 10,
        refType: 'goods-receipt',
        occurredAt: '2026-12-02T08:00:00.000Z',
      },
      {
        ...base,
        id: 'mv-gr-out',
        qtyDelta: -10,
        refType: 'goods-receipt-cancel',
        occurredAt: '2026-12-03T08:00:00.000Z',
      }
    )
    const g = groupEntries(buildLedgerEntries()).find(
      (x) => x.entries[0].groupRefId === 'gr-cancel-1'
    )!
    const row = toDocumentRow(g, true)
    expect(row.document.cancelled).toBe(true)
    expect(row.document.cancelledAt).toBe('2026-12-03T08:00:00.000Z')
    expect(row.totalQuantity).toBe(0)
    const flags = g.entries.map(
      (e) => toDetailLine(e, false, true, null).isReversal
    )
    expect(flags.sort()).toEqual([false, true])
  })
})
