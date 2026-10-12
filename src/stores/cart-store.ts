import { create } from 'zustand'

export interface CartLine {
  drugId: string
  unitId: string
  qty: number
}

interface CartState {
  lines: CartLine[]
  customerId?: string
  discount: number
  paymentMethod: 'cash' | 'transfer' | 'card'
  note?: string
  /** Bảng giá đang chọn; undefined = Bảng giá chung. */
  priceBookId?: string
  addLine: (line: CartLine) => void
  updateLine: (index: number, patch: Partial<CartLine>) => void
  removeLine: (index: number) => void
  setCustomerId: (id?: string) => void
  setDiscount: (v: number) => void
  setPaymentMethod: (m: CartState['paymentMethod']) => void
  setNote: (v?: string) => void
  setPriceBookId: (id?: string) => void
  clear: () => void
}

const EMPTY = {
  lines: [] as CartLine[],
  customerId: undefined,
  discount: 0,
  paymentMethod: 'cash' as const,
  note: undefined,
}

/** Giỏ tại quầy. Không persist — ca bán kết thúc là xong. */
export const useCartStore = create<CartState>()((set) => ({
  ...EMPTY,
  priceBookId: undefined,
  addLine: (line) =>
    set((s) => {
      // Thêm thuốc đã có trong giỏ CÙNG đơn vị thì cộng dồn, không tạo dòng mới —
      // người bán quét mã 3 lần phải ra 3 cái, không phải 3 dòng.
      const i = s.lines.findIndex(
        (l) => l.drugId === line.drugId && l.unitId === line.unitId
      )
      if (i === -1) return { lines: [...s.lines, line] }
      const lines = [...s.lines]
      lines[i] = { ...lines[i], qty: lines[i].qty + line.qty }
      return { lines }
    }),
  updateLine: (index, patch) =>
    set((s) => ({
      lines: s.lines.map((l, i) => (i === index ? { ...l, ...patch } : l)),
    })),
  removeLine: (index) =>
    set((s) => ({ lines: s.lines.filter((_, i) => i !== index) })),
  setCustomerId: (customerId) => set({ customerId }),
  setDiscount: (discount) => set({ discount }),
  setPaymentMethod: (paymentMethod) => set({ paymentMethod }),
  setNote: (note) => set({ note }),
  setPriceBookId: (priceBookId) => set({ priceBookId }),
  // EMPTY không có priceBookId → giữ bảng giá đang chọn qua các ca bán (giống KiotViet).
  clear: () => set({ ...EMPTY }),
}))
