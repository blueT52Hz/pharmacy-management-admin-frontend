import { priceBookInputSchema, type OutOfBookPolicy, type PriceBook, type PriceBookInput } from '@/api/contract'

export type PriceBookFormValues = {
  name: string
  /** Giá trị ô datetime-local ('YYYY-MM-DDTHH:mm', giờ máy). */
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

/** ISO → giá trị ô datetime-local (giờ máy). */
export const toLocalInput = (iso: string) => {
  const d = new Date(iso)
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`
}
const fromLocalInput = (v: string) => new Date(v).toISOString()

export function emptyFormValues(): PriceBookFormValues {
  const now = new Date()
  const next = new Date(now)
  next.setFullYear(now.getFullYear() + 1)
  return {
    name: '', startAt: toLocalInput(now.toISOString()), endAt: toLocalInput(next.toISOString()), status: 'active',
    branchMode: 'all', branchIds: [], userMode: 'all', userIds: [], policy: 'allow',
    useFormula: false, formula: { base: 'avgCost', op: '+', amount: '0', unit: '%' }, reapplyFormula: false,
  }
}

export function toFormValues(b: PriceBook): PriceBookFormValues {
  return {
    name: b.name, startAt: toLocalInput(b.startAt), endAt: toLocalInput(b.endAt), status: b.status,
    branchMode: b.branchIds.length ? 'some' : 'all', branchIds: b.branchIds,
    userMode: b.userIds.length ? 'some' : 'all', userIds: b.userIds, policy: b.outOfBookPolicy,
    useFormula: !!b.formula,
    formula: b.formula ? { ...b.formula, amount: String(b.formula.amount) } : emptyFormValues().formula,
    reapplyFormula: false,
  }
}

/** Kiểm + đổi sang input API. Lỗi trả kèm tab chứa ô sai để dialog chuyển tab. */
export function toInput(v: PriceBookFormValues): PriceBookInput | { error: string; tab: 'info' | 'scope' } {
  const amount = Number(v.formula.amount)
  if (v.useFormula && (v.formula.amount.trim() === '' || !Number.isFinite(amount) || amount < 0)) {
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
