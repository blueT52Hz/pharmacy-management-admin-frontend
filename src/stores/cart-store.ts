import { create } from 'zustand'
import type {
  ActivePaymentAccount, InteractionOverrideInput, OrderHealthDraft, PaymentMethod, SalePayment, SalePrescription,
  SalesChannel,
} from '@/api/contract'
import type { CartApproval } from '@/features/pos/lib/interaction-approvals'

export interface CartLine {
  drugId: string
  unitId: string
  qty: number
  /** Giá bán sau khi người bán sửa/giảm trên dòng; undefined = giá theo bảng giá. */
  salePrice?: number
  /** Ghi chú dòng (menu ⋮ → Ghi chú). */
  note?: string
  /** Nhãn "Mua cho" của dòng (gõ tự do, ≤ 50 ký tự); undefined = không gắn nhãn. Chỉ chế độ BE gửi. */
  forWhom?: string
}

/**
 * Chỉ chế độ BE: đơn PENDING (đang giữ hàng) gắn với tab này + giỏ lúc tạo/sửa đơn để biết lần bấm sau còn khớp
 * không (R7). Nằm theo tab: đổi tab không lẫn đơn; "Mở vào giỏ" từ Đơn chờ thu nạp đơn cũ vào đây.
 */
export interface BePendingOrder {
  id: string
  code: string
  snap: {
    branchId: string; lines: CartLine[]; customerId?: string; note?: string
    /** `prescriptionKey` của đơn thuốc lúc lập/sửa đơn; bỏ trống = không có đơn thuốc. */
    rx?: string
    discount: number; override?: InteractionOverrideInput; priceBookId?: string
  }
  /** Đang chờ khách chuyển khoản: số tiền (tổng BE) và tài khoản đã in lên mã QR. Có thì màn bán hỏi đơn định kỳ. */
  transfer?: { total: number; account: ActivePaymentAccount }
}

/** Dữ liệu của MỘT hoá đơn đang soạn (một tab "Hóa đơn N" giống KiotViet). */
export interface CartData {
  lines: CartLine[]
  customerId?: string
  /** Giảm giá hoá đơn (VND). Bỏ qua khi đang giảm theo %. */
  discount: number
  /** Giảm giá hoá đơn theo %; có giá trị thì số tiền giảm tính lại theo tổng tiền hàng. */
  discountPct?: number
  paymentMethod: PaymentMethod
  /** Thanh toán nhiều phương thức; có giá trị thì thay cho paymentMethod + customerPaid. */
  payments?: SalePayment[]
  note?: string
  /** Tiền khách đưa; undefined = bằng đúng "Khách cần trả" (KiotViet tự điền). */
  customerPaid?: number
  /** undefined = không tích "Bán thuốc theo đơn"; có object = đang nhập thông tin đơn. */
  prescription?: SalePrescription
  /** Người bán; undefined = người đang đăng nhập. */
  sellerId?: string
  channel: SalesChannel
  /** Chỉ chế độ BE: mã giao dịch khi thu bằng thẻ (gửi lúc thu tiền). */
  transactionCode?: string
  /** Chỉ chế độ BE: tài khoản nhận chuyển khoản chọn tay; undefined = tài khoản mặc định. */
  paymentAccountId?: string
  bePending?: BePendingOrder
  /** Chỉ chế độ BE: bệnh sử khai ngay trong đơn (tối đa 10), gửi cùng đơn rồi xoá khỏi giỏ. */
  healthDrafts?: OrderHealthDraft[]
  /** Chỉ chế độ BE: đã tích "Khách đồng ý lưu thông tin sức khỏe" cho các bản khai trong đơn. */
  healthConsent?: boolean
  /** Chỉ chế độ BE: danh sách người "Mua cho" của hoá đơn (thêm một lần, chọn cho từng dòng). */
  forWhomChips?: string[]
  /** Chỉ chế độ BE: phiếu duyệt cảnh báo tương tác đã được cấp cho hoá đơn này. */
  interactionApprovals?: CartApproval[]
}

/** Một tab hoá đơn. `data` của tab đang mở có thể cũ — bản đúng nằm ở gốc store. */
export interface InvoiceTab {
  id: number
  /** Số hiện trên tab: "Hóa đơn {no}". */
  no: number
  data: CartData
}

interface CartState extends CartData {
  /** Bảng giá đang chọn; undefined = Bảng giá chung. Dùng chung mọi tab. */
  priceBookId?: string
  tabs: InvoiceTab[]
  activeTabId: number
  /** `separate`: nút ＋ trên dòng — thêm dòng con cùng hàng, không cộng dồn. */
  addLine: (line: CartLine, opts?: { separate?: boolean }) => void
  updateLine: (index: number, patch: Partial<CartLine>) => void
  removeLine: (index: number) => void
  /** Sửa các trường hoá đơn ngoài danh sách dòng. */
  patch: (p: Partial<Omit<CartData, 'lines'>>) => void
  setCustomerId: (id?: string) => void
  setDiscount: (v: number) => void
  setPaymentMethod: (m: PaymentMethod) => void
  setNote: (v?: string) => void
  setCustomerPaid: (v?: number) => void
  setPrescription: (v?: SalePrescription) => void
  setPriceBookId: (id?: string) => void
  /** Xoá trắng hoá đơn đang mở (giữ tab). */
  clear: () => void
  /** Mở tab hoá đơn mới và chuyển sang nó; trả id tab mới. */
  newTab: () => number
  switchTab: (id: number) => void
  closeTab: (id: number) => void
}

const emptyData = (): CartData => ({
  lines: [],
  customerId: undefined,
  discount: 0,
  discountPct: undefined,
  paymentMethod: 'cash',
  payments: undefined,
  note: undefined,
  customerPaid: undefined,
  prescription: undefined,
  sellerId: undefined,
  channel: 'direct',
  transactionCode: undefined,
  paymentAccountId: undefined,
  bePending: undefined,
  healthDrafts: undefined,
  healthConsent: undefined,
  forWhomChips: undefined,
  interactionApprovals: undefined,
})

const DATA_KEYS = Object.keys(emptyData()) as (keyof CartData)[]
const pickData = (s: CartData) =>
  Object.fromEntries(DATA_KEYS.map((k) => [k, s[k]])) as unknown as CartData

let tabSeq = 1

/**
 * Giỏ tại quầy, nhiều tab hoá đơn. Không persist — ca bán kết thúc là xong.
 * Gốc store luôn là dữ liệu của tab đang mở để mọi selector cũ (s.lines...) dùng nguyên.
 */
export const useCartStore = create<CartState>()((set, get) => ({
  ...emptyData(),
  priceBookId: undefined,
  tabs: [{ id: 1, no: 1, data: emptyData() }],
  activeTabId: 1,
  addLine: (line, opts) =>
    set((s) => {
      // Bấm/quét lại cùng hàng CÙNG đơn vị (giá chưa sửa) thì +SL vào dòng đầu, không tạo dòng mới.
      const i = opts?.separate
        ? -1
        : s.lines.findIndex(
            (l) => l.drugId === line.drugId && l.unitId === line.unitId && l.salePrice === undefined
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
  patch: (p) => set(p),
  // Đổi khách thì bỏ đồng ý đã tích: không gửi nhầm đồng ý của người này cho khách khác.
  setCustomerId: (customerId) => set({ customerId, healthConsent: undefined }),
  setDiscount: (discount) => set({ discount, discountPct: undefined }),
  setPaymentMethod: (paymentMethod) => set({ paymentMethod, payments: undefined }),
  setNote: (note) => set({ note }),
  setCustomerPaid: (customerPaid) => set({ customerPaid, payments: undefined }),
  setPrescription: (prescription) => set({ prescription }),
  setPriceBookId: (priceBookId) => set({ priceBookId }),
  // Không đụng priceBookId → giữ bảng giá đang chọn qua các ca bán (giống KiotViet).
  clear: () => set(emptyData()),
  newTab: () => {
    const s = get()
    const id = ++tabSeq
    const no = Math.max(...s.tabs.map((t) => t.no)) + 1
    const tabs = s.tabs.map((t) =>
      t.id === s.activeTabId ? { ...t, data: pickData(s) } : t
    )
    set({ tabs: [...tabs, { id, no, data: emptyData() }], activeTabId: id, ...emptyData() })
    return id
  },
  switchTab: (id) => {
    const s = get()
    const target = s.tabs.find((t) => t.id === id)
    if (!target || id === s.activeTabId) return
    const tabs = s.tabs.map((t) =>
      t.id === s.activeTabId ? { ...t, data: pickData(s) } : t
    )
    set({ tabs, activeTabId: id, ...target.data })
  },
  closeTab: (id) => {
    const s = get()
    // Tab cuối cùng: KiotViet không để màn trống — xoá trắng và đánh số lại từ 1.
    if (s.tabs.length === 1) {
      set({ tabs: [{ id: s.activeTabId, no: 1, data: emptyData() }], ...emptyData() })
      return
    }
    const idx = s.tabs.findIndex((t) => t.id === id)
    const tabs = s.tabs.filter((t) => t.id !== id)
    if (id !== s.activeTabId) {
      set({ tabs })
      return
    }
    // Đóng tab đang mở → mở tab bên cạnh (ưu tiên bên trái như KiotViet).
    const next = tabs[Math.max(0, idx - 1)]
    set({ tabs, activeTabId: next.id, ...next.data })
  },
}))
