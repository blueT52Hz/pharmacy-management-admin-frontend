import { useMemo, useState } from 'react'
import type { CreateGoodsReceiptInput, DrugListItem, GoodsReceiptWithLines } from '@/api/contract'
import { useDrugs } from '@/api/hooks/use-drugs'
import { usePurchaseExpenseTypes } from '@/api/hooks/use-purchase-expense-types'
import { useStoreSettings } from '@/api/hooks/use-store-settings'
import { useUnits } from '@/api/hooks/use-units'
import { isRealDomain } from '@/api/real-domains'
import { toLocalInput } from '@/lib/local-datetime-input'
import { receiptAmounts, type ExpenseKind } from '@/lib/goods-receipt-amounts'
import {
  headerFromDoc, itemQty, itemsFromDoc, linesFromItems, lotMissing, mergeLots, newKey,
  type ExpenseDraft, type HeaderDraft, type ItemDraft, type LotDraft,
} from './goods-receipt-draft'

export type GoodsReceiptDraftSnapshot = { headerPatch: Partial<HeaderDraft>; localItems: ItemDraft[] | null; expensesTouched: boolean }

/**
 * Bản nháp phía client của phiếu nhập (mẫu use-disposal-editor): local null = theo server;
 * lưu xong gọi resetLocal(). Lưu = gửi TOÀN BỘ phiếu (PUT thay hết dòng).
 */
export function useGoodsReceiptEditor(doc: GoodsReceiptWithLines | undefined, branchId: string | null, meId: string) {
  // Danh mục nhỏ (mock): tải một lần theo chi nhánh để có ĐVT, giá nhập cuối, trackLots.
  const { data: drugPage } = useDrugs({ branchId: branchId ?? undefined, page: 1, pageSize: 1000 })
  const { data: units = [] } = useUnits()
  const { data: expenseTypes = [] } = usePurchaseExpenseTypes()
  const { settings } = useStoreSettings()
  // Chế độ BE: thêm VAT + ngày HĐ NCC, SL/đơn giá phải nguyên. Người nhập, hình thức trả, chi phí, %, giảm giá/ghi chú dòng: BE đã có (đợt 4).
  const beMode = isRealDomain('goods-receipt')
  const [openedAt] = useState(() => toLocalInput(new Date().toISOString()))

  const drugs = useMemo(() => new Map((drugPage?.items ?? []).map((d) => [d.id, d])), [drugPage])
  // items tách memo riêng: itemsFromDoc cấp key mới mỗi lần chạy → không được phụ thuộc danh mục chi phí.
  const serverItems = useMemo(() => (doc ? itemsFromDoc(doc) : []), [doc])
  const serverHeader = useMemo(() => {
    const h = headerFromDoc(doc, meId, openedAt)
    // Chế độ BE: chi phí đọc về có id tạm `be-exp-<code>` → map lại id loại chi phí mock theo `code` để dialog chọn đúng.
    if (beMode) h.expenses = h.expenses.map((e) => ({ ...e, expenseTypeId: expenseTypes.find((t) => t.code === e.code)?.id ?? e.expenseTypeId }))
    return h
  }, [doc, meId, openedAt, beMode, expenseTypes])
  const server = { header: serverHeader, items: serverItems }
  const [headerPatch, setHeaderPatch] = useState<Partial<HeaderDraft>>({})
  const [localItems, setLocalItems] = useState<ItemDraft[] | null>(null)
  const [expensesTouched, setExpensesTouched] = useState(false)
  const header: HeaderDraft = { ...server.header, ...headerPatch }
  const items = localItems ?? server.items

  const drugOf = (id: string) => drugs.get(id)
  const tracksLots = (id: string) => drugs.get(id)?.trackLots ?? true
  const unitsOf = (id: string) =>
    (drugs.get(id)?.conversions ?? [])
      .map((c) => ({ id: c.unitId, factor: c.factor, name: units.find((u) => u.id === c.unitId)?.name ?? doc?.lines.find((l) => l.drugId === id && l.unitId === c.unitId)?.unitName ?? '' }))
      .sort((a, b) => a.factor - b.factor)
  /** Giá nhập cuối (theo đv gốc) × hệ số ĐVT. */
  const defaultCost = (d: DrugListItem, unitId: string) =>
    Math.round(d.lastPurchaseCost * (d.conversions.find((c) => c.unitId === unitId)?.factor ?? 1))

  const setHeader = (patch: Partial<HeaderDraft>) => {
    // Sao chép phiếu có chi phí (kể cả khi chưa có dòng nào): không để auto-áp đè lên.
    if ('expenses' in patch) setExpensesTouched(true)
    setHeaderPatch((h) => ({ ...h, ...patch }))
  }
  const setItems = (fn: (xs: ItemDraft[]) => ItemDraft[]) => setLocalItems((xs) => fn(xs ?? server.items))

  const availableExpenseTypes = (kind: ExpenseKind) =>
    expenseTypes.filter((t) => t.isActive && t.kind === kind && (t.scope === 'all' || (!!branchId && t.branchIds.includes(branchId))))
  const setExpenses = (kind: ExpenseKind, list: ExpenseDraft[]) => {
    setExpensesTouched(true)
    setHeader({ expenses: [...header.expenses.filter((e) => e.kind !== kind), ...list] })
  }

  /** Phiếu mới, hàng đầu tiên: tự áp các chi phí "Tự động áp dụng khi nhập hàng". */
  const autoApplyExpenses = () => {
    if (items.length === 0 && !doc && !expensesTouched && settings.purchaseExpenseEnabled) {
      const auto = (['supplier', 'other'] as const).flatMap((k) => availableExpenseTypes(k).filter((t) => t.autoApply))
      setHeader({ expenses: auto.map((t) => ({ expenseTypeId: t.id, code: t.code, name: t.name, kind: t.kind, valueType: t.valueType, value: t.value })) })
    }
  }

  /**
   * Excel: thêm MỘT hàng theo lô với các lô (số lô/NSX/HSD có thể trống, điền sau trên phiếu) (`opts.unitId` = ĐVT của dòng hàng mới, mặc định đơn vị gốc). Hàng đã có trên phiếu → nối thêm lô vào dòng hàng đó
   * (trùng số lô: ngày tương thích thì cộng SL, khác ngày thì trả về trong `conflicts`, không ghi đè).
   * Hàng mới lên ĐẦU lưới, giá nhập mặc định = giá nhập cuối khi `unitCost` không có.
   */
  const addLots = (drugId: string, lots: Omit<LotDraft, 'key'>[], opts?: { unitCost?: number; discount?: number; unitId?: string }): { status: 'ok' | 'missing'; conflicts: string[] } => {
    const d = drugs.get(drugId)
    if (!d) return { status: 'missing', conflicts: [] }
    const existing = items.find((i) => i.drugId === drugId)
    const merged = mergeLots(existing?.lots ?? [], lots)
    if (!existing) autoApplyExpenses()
    setItems((xs) => {
      const ex = xs.find((i) => i.drugId === drugId)
      if (ex) return xs.map((i) => (i.key === ex.key ? { ...i, lots: mergeLots(i.lots, lots).lots } : i))
      const unitId = opts?.unitId ?? d.baseUnitId
      const unitCost = opts?.unitCost ?? defaultCost(d, unitId)
      return [{ key: newKey(), drugId, unitId, qty: 0, unitCost, discount: Math.min(opts?.discount ?? 0, unitCost), lots: mergeLots([], lots).lots }, ...xs]
    })
    return { status: 'ok', conflicts: merged.conflicts }
  }

  /**
   * Như KiotViet: chọn lại hàng không lô = +qty; hàng lô đã có → 'exists' để nháy dòng. Hàng mới lên ĐẦU lưới.
   * `opts` (Excel, Sao chép) chỉ áp cho dòng mới. Ghi bằng updater để gọi nhiều lần liên tiếp không thêm trùng.
   */
  const addDrug = (drugId: string, qtyArg?: number, opts?: { unitCost?: number; discount?: number; unitId?: string }): 'added' | 'bumped' | 'exists' | 'missing' => {
    const d = drugs.get(drugId)
    if (!d) return 'missing'
    const before = items.find((i) => i.drugId === drugId)
    if (before && d.trackLots) return 'exists'
    if (!before) autoApplyExpenses()
    // Hàng theo lô: SL = tổng SL các lô → chưa có lô thì 0. Excel truyền SL sẵn thì giữ (lô đầu điền sẵn SL đó).
    const qty = qtyArg ?? (d.trackLots ? 0 : 1)
    setItems((xs) => {
      const ex = xs.find((i) => i.drugId === drugId)
      if (ex) return d.trackLots ? xs : xs.map((i) => (i.key === ex.key ? { ...i, qty: i.qty + qty } : i))
      const unitId = opts?.unitId ?? d.baseUnitId
      const unitCost = opts?.unitCost ?? defaultCost(d, unitId)
      const discount = Math.min(opts?.discount ?? 0, unitCost)
      return [{ key: newKey(), drugId, unitId, qty, unitCost, discount, lots: [] }, ...xs]
    })
    return before ? 'bumped' : 'added'
  }

  /** Sao chép phiếu: nối nguyên dòng (ĐVT, giá, giảm giá giữ như nguồn) theo thứ tự đã cho. */
  const appendItems = (drafts: Omit<ItemDraft, 'key'>[]) =>
    setItems((xs) => [...xs, ...drafts.map((d) => ({ ...d, key: newKey() }))])

  /** Sửa dòng; giảm giá luôn bị kẹp ≤ đơn giá (đổi đơn giá xuống thấp hơn giảm giá). */
  const updateItem = (key: string, patch: Partial<Omit<ItemDraft, 'key' | 'drugId' | 'lots'>>) =>
    setItems((xs) => xs.map((i) => {
      if (i.key !== key) return i
      const next = { ...i, ...patch }
      return { ...next, discount: Math.min(next.discount, next.unitCost) }
    }))
  /** Đổi ĐVT: đơn giá tính lại theo hệ số, giảm giá về 0 (đơn vị khác). SL lô giữ nguyên. */
  const changeUnit = (key: string, unitId: string) =>
    setItems((xs) => xs.map((i) => {
      const d = drugs.get(i.drugId)
      return i.key === key && d ? { ...i, unitId, unitCost: defaultCost(d, unitId), discount: 0 } : i
    }))
  const removeItem = (key: string) => {
    const it = items.find((i) => i.key === key)
    setItems((xs) => xs.filter((i) => i.key !== key))
    // Ghi chú hàng chỉ bỏ khi không còn dòng nào của thuốc đó.
    if (it && !items.some((i) => i.key !== key && i.drugId === it.drugId) && header.itemNotes[it.drugId]) {
      const { [it.drugId]: _drop, ...rest } = header.itemNotes
      setHeader({ itemNotes: rest })
    }
  }
  const setLots = (key: string, lots: LotDraft[]) => setItems((xs) => xs.map((i) => (i.key === key ? { ...i, lots } : i)))
  /** Hàng đang KD thuộc các nhóm, chưa có trên lưới — theo thứ tự danh mục. */
  const newDrugsInCategories = (categoryIds: string[]) =>
    [...drugs.values()].filter((d) => d.status === 'active' && categoryIds.includes(d.categoryId) && !items.some((i) => i.drugId === d.id))

  // Chi phí nhập bật theo thiết lập (danh mục loại chi phí vẫn mock); VAT chỉ chế độ BE, cộng vào Cần trả.
  // Chế độ BE: thiết lập mock mất sau F5 → phiếu BE đã có chi phí thì coi như đang bật, tránh lưu lại làm mất chi phí.
  const expensesOn = settings.purchaseExpenseEnabled || (beMode && (doc?.expenses.length ?? 0) > 0)
  const amounts = receiptAmounts({
    lines: items.map((i) => ({ qty: itemQty(i), unitCost: i.unitCost, discount: i.discount })),
    discountType: header.discountType,
    discountValue: header.discountValue,
    expenses: expensesOn ? header.expenses : [],
    vatAmount: beMode ? header.vatAmount : 0,
  })
  // BE: paidAmount ≤ total (Cần trả) — kẹp để không gửi lên rồi bị 400.
  const payNow = beMode ? Math.min(header.payNow ?? amounts.payable, amounts.payable) : header.payNow ?? amounts.payable

  const nonInt = (n: number) => !Number.isInteger(n)
  // Hàng theo lô chưa có lô và SL 0 → báo thiếu lô thay cho "SL phải > 0" (ô SL đã khoá, chỉ nhập qua lô).
  const noLotYet = items.find((i) => tracksLots(i.drugId) && i.lots.length === 0 && !(i.qty > 0))
  // Lô từ Excel thiếu Số lô / Ngày SX / Hạn dùng: vào phiếu bình thường, nhưng chặn Lưu/Hoàn thành tới khi điền (cùng luật `lotIssue` của form thêm tay).
  const lotIncomplete = items.find((i) => tracksLots(i.drugId) && i.lots.some((l) => lotMissing(l).length > 0))
  const saveIssue =
    items.length === 0 ? 'Phiếu chưa có hàng nào'
      : !header.supplierId ? 'Chọn nhà cung cấp'
        : lotIncomplete ? `${drugs.get(lotIncomplete.drugId)?.code ?? ''}: có lô chưa đủ Số lô / Ngày SX / Hạn dùng`
        : noLotYet ? `${drugs.get(noLotYet.drugId)?.code ?? ''}: chưa nhập Lô cho sản phẩm`
        : items.some((i) => !(itemQty(i) > 0) || i.lots.some((l) => !(l.qty > 0))) ? 'Số lượng phải lớn hơn 0'
          : header.discountType === 'pct' && header.discountValue > 100 ? 'Giảm giá phiếu không vượt quá 100%'
            : beMode && items.some((i) => nonInt(i.qty) || i.lots.some((l) => nonInt(l.qty))) ? 'Số lượng phải là số nguyên (BE không nhận số thập phân)'
              : beMode && items.some((i) => nonInt(i.unitCost)) ? 'Đơn giá phải là số nguyên (BE không nhận số thập phân)'
                : null
  const missingLot = items.find((i) => tracksLots(i.drugId) && i.lots.length === 0)
  const completeIssue = saveIssue
    ? { message: saveIssue, drugId: (lotIncomplete && saveIssue.includes('có lô chưa đủ') ? lotIncomplete.drugId : null) as string | null }
    : missingLot ? { message: `${drugs.get(missingLot.drugId)?.code ?? ''}: chưa nhập Lô cho sản phẩm`, drugId: missingLot.drugId } : null

  const strip = (xs: ItemDraft[]) => JSON.stringify(xs.map(({ key: _k, lots, ...r }) => ({ ...r, lots: lots.map(({ key: _l, ...x }) => x) })))
  // R7: nháp đã lưu còn chi phí nhưng thiết lập đang TẮT → phải lưu lại (server bỏ chi phí) trước khi hoàn thành.
  const staleExpenses = !expensesOn && doc?.status === 'draft' && doc.expenses.length > 0
  /** Có thay đổi cục bộ thật (không tính staleExpenses) — điều kiện tự lưu bản nháp. */
  const localDirty = JSON.stringify(header) !== JSON.stringify(server.header) || strip(items) !== strip(server.items)
  const dirty = staleExpenses || localDirty

  const toInput = (forBranch: string): CreateGoodsReceiptInput => ({
    branchId: forBranch,
    supplierId: header.supplierId,
    receiverId: header.receiverId || undefined,
    invoiceNo: header.invoiceNo.trim() || undefined,
    receiptDate: new Date(header.receiptDate).toISOString(),
    note: header.note.trim() || undefined,
    payNow,
    payMethod: header.payMethod,
    discountType: header.discountType,
    // Tổng tiền hàng có thể giảm sau khi đã nhập giảm giá VND → kẹp lại để server không báo DISCOUNT_EXCEEDS.
    discountValue: header.discountType === 'vnd' ? Math.min(header.discountValue, amounts.goodsAmount) : header.discountValue,
    expenses: expensesOn
      ? header.expenses.map((e) => ({
          expenseTypeId: e.expenseTypeId, valueType: e.valueType, value: e.value,
          // BE không có danh mục loại chi phí → gửi kèm bản chụp mã/tên/loại (mock bỏ qua).
          ...(beMode ? { code: e.code, name: e.name, kind: e.kind } : {}),
        }))
      : [],
    itemNotes: Object.keys(header.itemNotes).length ? header.itemNotes : undefined,
    ...(beMode ? { vatAmount: header.vatAmount, supplierInvoiceDate: header.supplierInvoiceDate || undefined } : {}),
    lines: linesFromItems(items, tracksLots),
  })

  const resetLocal = () => {
    setHeaderPatch({})
    setLocalItems(null)
    setExpensesTouched(false)
  }

  /** Bản nháp tự lưu (useDocDraft): chỉ các bản vá cục bộ trên dữ liệu server. */
  const draftSnapshot: GoodsReceiptDraftSnapshot = { headerPatch, localItems, expensesTouched }
  const restoreDraft = (s: GoodsReceiptDraftSnapshot) => {
    setHeaderPatch(s.headerPatch ?? {})
    // Cấp lại key: bộ đếm newKey() đã về 0 sau khi tải lại trang → tránh trùng key với dòng mới.
    setLocalItems(s.localItems ? s.localItems.map((i) => ({ ...i, key: newKey(), lots: i.lots.map((l) => ({ ...l, key: newKey() })) })) : null)
    setExpensesTouched(!!s.expensesTouched)
  }

  return {
    header, setHeader, items, drugOf, unitsOf, tracksLots, addDrug, addLots, appendItems, newDrugsInCategories, updateItem, changeUnit, removeItem, setLots,
    availableExpenseTypes, setExpenses, amounts, payNow, expensesOn, staleExpenses, beMode,
    saveIssue, completeIssue, dirty, localDirty, toInput, resetLocal, loaded: !!drugPage, draftSnapshot, restoreDraft,
  }
}
export type GoodsReceiptEditor = ReturnType<typeof useGoodsReceiptEditor>
