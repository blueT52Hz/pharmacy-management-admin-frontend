import { z } from 'zod'
import { bePageSchema, type InTransitRow, type StockTransferDetail, type TransferStatus } from '@/api/contract'
import {
  beTransferDetailSchema,
  beTransferSummarySchema,
  toFeInTransitRows,
  toFeTransferSummaryRow,
  type BeTransferDetail,
} from '@/api/adapters/be-transfer-adapter'
import { api } from '@/api/client'
import { fetchAllBePages } from './be-fetch-all-pages'

/**
 * Gọi BE `/transfer` cho hook điều chuyển khi domain `stock-transfer` thật (đợt 6). Hàm trả `BeTransferDetail`
 * thô để hook đưa vào cầu nối kho (replay ship/receive/cancel); hook tự `toFeTransferDetail` khi cần view FE.
 */


const parseDetail = (data: unknown) => beTransferDetailSchema.parse(data)

const BE_STATUS: Record<Exclude<TransferStatus, 'draft'>, string> = {
  pending: 'PENDING', in_transit: 'IN_TRANSIT', received: 'RECEIVED', cancelled: 'CANCELLED',
}

export interface BeListTransfersParams {
  branchId: string
  /** outgoing: phiếu chi nhánh gửi; incoming: phiếu chi nhánh nhận; bỏ trống: cả hai. */
  direction?: 'incoming' | 'outgoing'
  status?: TransferStatus
  /** Tìm theo mã phiếu. */
  q?: string
}

export async function beTransferDetail(id: string): Promise<BeTransferDetail> {
  return parseDetail((await api.get(`/transfer/${id}`)).data)
}


/** Đếm phiếu theo trạng thái/chiều chỉ bằng `total` của trang 1 (limit=1) — không tải chi tiết. */
export async function beCountTransfers(p: {
  status: Exclude<TransferStatus, 'draft'>
  fromBranchId?: string
  toBranchId?: string
}): Promise<number> {
  const res = await api.get('/transfer', { params: { status: BE_STATUS[p.status], fromBranchId: p.fromBranchId, toBranchId: p.toBranchId, page: 1, limit: 1 } })
  return bePageSchema(beTransferSummarySchema).parse(res.data).total
}

/**
 * F10 (20/11): danh sách chỉ dùng bản tóm tắt — KHÔNG tải chi tiết từng phiếu (trước: mọi phiếu của chi nhánh,
 * N+1 request). Chi tiết tải khi cần (`useStockTransfer`: dòng đang hiện trên bảng, dialog đang mở).
 */
export async function beListTransfers(p: BeListTransfersParams): Promise<StockTransferDetail[]> {
  if (p.status === 'draft') return []
  const base = { status: p.status ? BE_STATUS[p.status] : undefined, search: p.q?.trim() || undefined }
  const sides = [
    ...(p.direction !== 'incoming' ? [{ ...base, fromBranchId: p.branchId }] : []),
    ...(p.direction !== 'outgoing' ? [{ ...base, toBranchId: p.branchId }] : []),
  ]
  const pages = await Promise.all(sides.map((q) => fetchAllBePages('/transfer', beTransferSummarySchema, q)))
  const byId = new Map(pages.flat().map((s) => [s.id, s]))
  return [...byId.values()].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).map(toFeTransferSummaryRow)
}

/** Body DTO: chỉ `fromBranchId, toBranchId, note, items[{batchId, quantity, note}]` (lô FE = id lô BE). */
export async function beCreateTransfer(input: {
  fromBranchId: string
  toBranchId: string
  note?: string
  items: { batchId: string; quantity: number; note?: string }[]
}): Promise<BeTransferDetail> {
  const body = {
    fromBranchId: input.fromBranchId,
    toBranchId: input.toBranchId,
    note: input.note?.trim() || undefined,
    items: input.items.map((i) => ({ batchId: i.batchId, quantity: i.quantity, note: i.note?.trim() || undefined })),
  }
  return parseDetail((await api.post('/transfer', body)).data)
}

/** PENDING → IN_TRANSIT (trừ kho gửi). */
export async function beShipTransfer(id: string): Promise<BeTransferDetail> {
  return parseDetail((await api.post(`/transfer/${id}/ship`)).data)
}

export interface BeReceiveLine {
  itemId: string
  receivedQuantity: number
  varianceReason?: string
}

/** IN_TRANSIT → RECEIVED. Không `lines` = nhận đủ; có = số thực nhận từng dòng (thiếu bắt buộc lý do). Sai phía → 1506. */
export async function beReceiveTransfer(id: string, lines?: BeReceiveLine[]): Promise<BeTransferDetail> {
  const body = lines?.length ? { lines } : {}
  return parseDetail((await api.post(`/transfer/${id}/receive`, body)).data)
}

/** Huỷ từ PENDING / IN_TRANSIT (hoàn kho gửi) — lý do bắt buộc ≤500. */
export async function beCancelTransfer(id: string, reason: string): Promise<BeTransferDetail> {
  return parseDetail((await api.post(`/transfer/${id}/cancel`, { reason })).data)
}

/** Hàng đi đường của chi nhánh: phiếu IN_TRANSIT gửi đi + gửi đến, một request `GET /transfer/in-transit`. */
/** `branchId` null = toàn chuỗi (ADMIN): mỗi phiếu tính một lần, nhìn từ phía nhận (`incoming`, theo `toBranchId`). */
export async function beInTransitRows(branchId: string | null): Promise<InTransitRow[]> {
  const res = await api.get('/transfer/in-transit', { params: { branchId: branchId ?? undefined } })
  return z
    .array(beTransferDetailSchema)
    .parse(res.data)
    .flatMap((d) => toFeInTransitRows(d, branchId ?? d.toBranchId))
}
