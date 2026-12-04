import { toLocalInput } from '@/lib/local-datetime-input'
import { vnLocalInputToIso, vnNowHm, vnTodayIso, ymdFromParts } from '@/lib/vn-time'
import { priceBookInputSchema, type OutOfBookPolicy, type PriceBook, type PriceBookInput } from '@/api/contract'

export type PriceBookFormValues = {
  name: string
  /** Giá trị ô datetime-local ('YYYY-MM-DDTHH:mm', giờ VN). */
  startAt: string
  endAt: string
  status: 'active' | 'inactive'
  branchMode: 'all' | 'some'
  branchIds: string[]
  userMode: 'all' | 'some'
  userIds: string[]
  policy: OutOfBookPolicy
  useFormula: boolean
  formula: { base: string; op: '+' | '-'; amount: string; unit: 'vnd' | '%' }
  reapplyFormula: boolean
}

const fromLocalInput = (v: string) => vnLocalInputToIso(v)

export function emptyFormValues(): PriceBookFormValues {
  const now = new Date()
  // +1 năm theo lịch giờ VN, giữ nguyên giờ:phút hiện tại (29/2 → 1/3 như setFullYear cũ).
  const today = vnTodayIso(now)
  const next = vnLocalInputToIso(`${ymdFromParts(Number(today.slice(0, 4)) + 1, Number(today.slice(5, 7)), Number(today.slice(8, 10)))}T${vnNowHm(now)}`)
  return {
    name: '', startAt: toLocalInput(now.toISOString()), endAt: toLocalInput(next), status: 'active',
    branchMode: 'all', branchIds: [], userMode: 'all', userIds: [], policy: 'allow',
    useFormula: false, formula: { base: 'avgCost', op: '+', amount: '', unit: '%' }, reapplyFormula: false,
  }
}

export function toFormValues(b: PriceBook): PriceBookFormValues {
  return {
    name: b.name, startAt: toLocalInput(b.startAt), endAt: toLocalInput(b.endAt), status: b.status,
    branchMode: b.branchIds.length ? 'some' : 'all', branchIds: b.branchIds,
    userMode: b.userIds.length ? 'some' : 'all', userIds: b.userIds, policy: b.outOfBookPolicy,
    useFormula: !!b.formula,
    // Giá trị 0 → ô trống (số 0 mờ), trống khi lưu = 0.
    formula: b.formula ? { ...b.formula, amount: b.formula.amount ? String(b.formula.amount) : '' } : emptyFormValues().formula,
    reapplyFormula: false,
  }
}

/** Kiểm + đổi sang input API. Lỗi trả kèm tab chứa ô sai để dialog chuyển tab. */
export function toInput(v: PriceBookFormValues): PriceBookInput | { error: string; tab: 'info' | 'scope' } {
  const amount = v.formula.amount.trim() === '' ? 0 : Number(v.formula.amount)
  if (v.useFormula && (!Number.isFinite(amount) || amount < 0)) {
    return { error: 'Giá trị công thức không hợp lệ', tab: 'info' }
  }
  const parsed = priceBookInputSchema.safeParse({
    name: v.name,
    startAt: v.startAt ? fromLocalInput(v.startAt) : '',
    endAt: v.endAt ? fromLocalInput(v.endAt) : '',
    status: v.status,
    branchIds: v.branchMode === 'all' ? [] : v.branchIds,
    userIds: v.userMode === 'all' ? [] : v.userIds,
    outOfBookPolicy: v.policy,
    formula: v.useFormula ? { ...v.formula, amount } : undefined,
    reapplyFormula: v.reapplyFormula || undefined,
  })
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? 'Dữ liệu không hợp lệ', tab: 'info' }
  // Kiểm phạm vi SAU tab Thông tin để lỗi tên/ngày (hay gặp hơn) hiện trước.
  if (v.branchMode === 'some' && v.branchIds.length === 0) return { error: 'Chọn ít nhất một chi nhánh', tab: 'scope' }
  if (v.userMode === 'some' && v.userIds.length === 0) {
    return { error: 'Chọn ít nhất một người tạo giao dịch', tab: 'scope' }
  }
  return parsed.data
}
