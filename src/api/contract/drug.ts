import { z } from 'zod'
import { branchStockSchema } from './branch-product-list'
import { idSchema } from './common'
import { drugExtraFields } from './drug-extra-fields'
import {
  dosageFormSchema, drugSearchFieldSchema, drugStatusSchema, drugTypeSchema,
  stockFilterSchema, stockOpSchema,
} from './drug-enums'
import { drugSortKeySchema, sortDirSchema } from './drug-list-actions'

/**
 * Một mức đơn vị của thuốc. factor = số đơn vị GỐC mà mức này chứa.
 * Ví dụ thuốc có đơn vị gốc là Viên: Viên factor=1, Vỉ factor=10, Hộp factor=100.
 */
export const drugUnitConversionSchema = z.object({
  id: idSchema,
  drugId: idSchema,
  unitId: idSchema,
  factor: z.number().int('Hệ số quy đổi phải là số nguyên')
    .positive('Hệ số quy đổi phải lớn hơn 0'),
  allowLooseSale: z.boolean(),
  barcode: z.string().optional(),
  sellPrice: z.number().nonnegative('Giá bán không được âm'),
  /**
   * Mã đơn vị tính quốc gia (liên thông CSDL Dược Quốc gia). Tuỳ chọn: chưa
   * ghép mã thì để trống, KHÔNG điền giả. Chỉ ghi qua PUT /integrations/dqg/mappings.
   */
  nationalUnitId: z.string().optional(),
})
export type DrugUnitConversion = z.infer<typeof drugUnitConversionSchema>

/** Một dòng quy đổi lúc nhập liệu — chưa có id và chưa gắn drugId. */
/** Giới hạn số nhập của BE 20/11 (K7/D10) — vượt BE trả 400; chặn sớm ở form. */
export const INPUT_LIMITS = {
  price: 1_000_000_000,
  factor: 1_000_000,
  stockLevel: 1_000_000_000,
  openingQty: 1_000_000_000,
  sortOrder: 1_000_000,
  weight: 999_999_999,
} as const
const vnd = (n: number) => n.toLocaleString('vi-VN')

export const drugConversionInputSchema = drugUnitConversionSchema
  .omit({
    id: true,
    drugId: true,
    // Mã quốc gia chỉ đi qua màn hình ghép mã, không đi qua form thuốc.
    nationalUnitId: true,
  })
  .extend({
    factor: drugUnitConversionSchema.shape.factor.max(INPUT_LIMITS.factor, `Hệ số quy đổi tối đa ${vnd(INPUT_LIMITS.factor)}`),
    sellPrice: drugUnitConversionSchema.shape.sellPrice.max(INPUT_LIMITS.price, `Giá bán tối đa ${vnd(INPUT_LIMITS.price)}`),
  })
export type DrugConversionInput = z.infer<typeof drugConversionInputSchema>

export const MAX_STOCK_DEFAULT = 999_999_999

/**
 * "Drug" trong code = HÀNG HÓA nói chung (spec §2): type phân biệt thuốc và
 * hàng thường. Field dược là chuỗi ('' với hàng thường) để code cũ đọc
 * drug.genericName... không phải xử lý undefined; dosageForm/route là optional.
 */
const drugFields = {
  code: z.string().min(1, 'Thiếu mã hàng'),
  name: z.string().min(1, 'Thiếu tên hàng'),
  type: drugTypeSchema,
  trackLots: z.boolean(),
  genericName: z.string(),
  strength: z.string(),
  dosageForm: dosageFormSchema.optional(),
  routeId: idSchema.optional(),
  packaging: z.string(),
  manufacturer: z.string(),
  countryOfOrigin: z.string(),
  registrationNumber: z.string(),
  categoryId: idSchema,
  baseUnitId: idSchema,
  isPrescriptionOnly: z.boolean(),
  isControlled: z.boolean(),
  minStock: z.number().int('Định mức phải là số nguyên').nonnegative('Định mức không được âm')
    .max(1_000_000_000, 'Định mức tối đa 1.000.000.000'),
  maxStock: z.number().int('Định mức phải là số nguyên').nonnegative('Định mức không được âm')
    .max(1_000_000_000, 'Định mức tối đa 1.000.000.000'),
  ...drugExtraFields,
  // Trường BE có (đợt 3): hãng sản xuất dạng khoá ngoại + công dụng/liều dùng/bảo quản. Mock cũ không có.
  manufacturerId: idSchema.nullish(),
  indications: z.string().optional(),
  dosageNote: z.string().optional(),
  storageNote: z.string().optional(),
  /**
   * Id thuốc trong danh mục CSDL Dược của BE (`GET /drug`). Chế độ BE: hàng thuốc bắt buộc có — hoạt chất, hàm
   * lượng, số đăng ký, nước SX, cờ kê đơn lấy theo thuốc này. Mock không dùng.
   */
  catalogDrugId: idSchema.optional(),
  /**
   * BE 20/11 (D3): `controlType` của thuốc liên kết. Có giá trị → hàng luôn là thuốc kiểm soát đặc biệt, BE khoá cờ
   * (gửi false → 1002). Chỉ để hiển thị, không gửi lên.
   */
  catalogControlType: z.string().optional(),
  /**
   * Nguồn thuốc liên kết (BE `drug.source`): 'MANUAL' = nhập tay từ tờ HDSD, sửa được trong form; 'DQG' = đồng bộ
   * quốc gia, chỉ đọc. Mock không có. Chỉ để hiển thị/chọn chế độ form, không gửi lên.
   */
  drugSource: z.enum(['DQG', 'MANUAL']).optional(),
  /** Dạng bào chế nguyên văn trên tờ HDSD và 4 trường chỉ thuốc nhập tay có (BE `drug.*`). Mock không có. */
  dosageFormText: z.string().optional(),
  interactions: z.string().optional(),
  pregnancyLactation: z.string().optional(),
  overdose: z.string().optional(),
  shelfLife: z.string().optional(),
  /** Ba trường thuốc khác chỉ form thuốc nhập tay gửi lên (khối `drug`): chống chỉ định, tác dụng phụ, thận trọng. */
  contraindications: z.string().optional(),
  sideEffects: z.string().optional(),
  warnings: z.string().optional(),
}

export const drugSchema = z.object({
  id: idSchema,
  ...drugFields,
  status: drugStatusSchema,
  /** Mã thuốc quốc gia. Ghi khi tạo từ DQG hoặc qua màn Ghép mã. */
  nationalDrugId: z.string().optional(),
  /** Ảnh tờ HDSD của thuốc nhập tay: đường dẫn tĩnh của BE đã qua `toImageSrc`, dùng thẳng làm `src`; chỉ đọc. */
  leafletImageUrls: z.array(z.string()).optional(),
  /**
   * Tên của thuốc liên kết (BE `drug.name`, có thể khác tên sản phẩm). Sửa thuốc nhập tay gửi lại đúng tên này trong
   * khối `drug` để đổi tên sản phẩm không đổi tên thuốc dùng chung. Mock không có.
   */
  drugName: z.string().optional(),
  /** Số sản phẩm chưa xoá gắn cùng thuốc (BE `drugProductCount`): >1 thì sửa thuốc nhập tay ảnh hưởng nhiều sản phẩm. */
  drugProductCount: z.number().int().optional(),
  /** Đánh dấu sao ở Danh sách hàng hóa; chỉ đổi qua POST /drugs/:id/favourite. */
  isFavourite: z.boolean().optional(),
  /** ISO, server ghi lúc tạo; PUT không đổi. */
  createdAt: z.string().min(1, 'Thiếu thời gian tạo'),
})
export type Drug =z.infer<typeof drugSchema>

export const drugWithUnitsSchema = drugSchema.extend({
  conversions: z.array(drugUnitConversionSchema),
})
export type DrugWithUnits = z.infer<typeof drugWithUnitsSchema>

/** Tồn kho đầu — chỉ hàng thường không theo lô, chỉ lúc tạo (spec §3.3). */
export const openingStockInputSchema = z.object({
  branchId: idSchema,
  qtyInBase: z.number().int('Tồn đầu phải là số nguyên').positive('Tồn đầu phải lớn hơn 0')
    .max(INPUT_LIMITS.openingQty, `Tồn đầu tối đa ${vnd(INPUT_LIMITS.openingQty)}`),
  /** Giá vốn trên 1 đơn vị gốc. */
  unitCost: z.number().nonnegative('Giá vốn không được âm').max(INPUT_LIMITS.price, `Giá vốn tối đa ${vnd(INPUT_LIMITS.price)}`),
})
export type OpeningStockInput = z.infer<typeof openingStockInputSchema>

/** Base KHÔNG refine — zod 4 cấm omit/extend trên schema đã refine. */
const drugInputBase = z.object({
  ...drugFields,
  // Để trống → server sinh TH0001/HH0001.
  code: z.string(),
  conversions: z.array(drugConversionInputSchema).min(1, 'Phải có ít nhất một đơn vị'),
  nationalDrugId: z.string().optional(),
  openingStock: openingStockInputSchema.optional(),
  /**
   * Form "thuốc nhập tay" (chế độ BE): trường thuốc mở khoá, không chọn thuốc danh mục, lưu gửi khối `drug`. Bật khi
   * tạo từ bản nháp tờ HDSD hoặc sửa sản phẩm gắn thuốc `MANUAL`. Chỉ điều khiển form, không gửi lên.
   */
  manualDrug: z.boolean().optional(),
})

type DrugInputShape = z.infer<typeof drugInputBase>

/** Field bắt buộc theo loại + ràng buộc chéo. Dùng chung cho create/update và form. */
export function refineDrugInput(v: DrugInputShape, ctx: z.RefinementCtx) {
  const need = (ok: boolean, path: string, message: string) => {
    if (!ok) ctx.addIssue({ code: 'custom', path: [path], message })
  }
  if (v.type === 'drug') {
    need(v.registrationNumber.trim() !== '', 'registrationNumber', 'Thiếu số đăng ký')
    need(v.genericName.trim() !== '', 'genericName', 'Thiếu hoạt chất')
    need(v.strength.trim() !== '', 'strength', 'Thiếu hàm lượng')
    need(v.packaging.trim() !== '', 'packaging', 'Thiếu quy cách đóng gói')
    need(!!v.dosageForm, 'dosageForm', 'Chưa chọn dạng bào chế')
    need(!!v.routeId, 'routeId', 'Chưa chọn đường dùng')
    need(v.trackLots, 'trackLots', 'Thuốc luôn quản lý theo lô')
    need(!v.openingStock, 'openingStock', 'Thuốc nhập tồn qua phiếu nhập kho (có số lô)')
  } else {
    need(!v.isPrescriptionOnly && !v.isControlled, 'isPrescriptionOnly', 'Hàng hóa thường không phải thuốc kê đơn/kiểm soát')
    need(!v.nationalDrugId, 'nationalDrugId', 'Chỉ thuốc mới liên thông mã DQG')
    need(!(v.openingStock && v.trackLots), 'openingStock', 'Hàng theo lô nhập tồn qua phiếu nhập kho')
  }
  need(v.maxStock >= v.minStock, 'maxStock', 'Định mức tối đa phải lớn hơn hoặc bằng tối thiểu')
}

export const createDrugSchema = drugInputBase.superRefine(refineDrugInput)
export type CreateDrugInput = z.infer<typeof createDrugSchema>

export const updateDrugBaseSchema = drugInputBase.extend({ status: drugStatusSchema })
export const updateDrugSchema = updateDrugBaseSchema.superRefine(refineDrugInput)
export type UpdateDrugInput = z.infer<typeof updateDrugSchema>

export const drugListQuerySchema = z.object({
  q: z.string().optional(),
  searchField: drugSearchFieldSchema.optional(),
  categoryIds: z.array(idSchema).optional(),
  dosageForms: z.array(dosageFormSchema).optional(),
  statuses: z.array(drugStatusSchema).optional(),
  types: z.array(drugTypeSchema).optional(),
  supplierIds: z.array(idSchema).optional(),
  stockFilter: stockFilterSchema.optional(),
  /** Dùng khi stockFilter='custom'. */
  stockOp: stockOpSchema.optional(),
  stockValue: z.number().int('Số lượng tồn phải là số nguyên').optional(),
  /** YYYY-MM-DD theo giờ địa phương, hai đầu tính trọn ngày. */
  createdFrom: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Ngày không hợp lệ').optional(),
  createdTo: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Ngày không hợp lệ').optional(),
  /** Có thể chứa NO_LOCATION ('none') = hàng không có vị trí. */
  locationIds: z.array(z.string()).optional(),
  // Tìm nâng cao — các ô kết hợp AND, độc lập với q + searchField.
  qCodeName: z.string().optional(),
  qBarcode: z.string().optional(),
  qRegistration: z.string().optional(),
  qLot: z.string().optional(),
  qGeneric: z.string().optional(),
  qManufacturer: z.string().optional(),
  qNote: z.string().optional(),
  // KHÔNG dùng z.coerce.boolean(): Boolean('false') === true, nên 'false'
  // từ query string sẽ thành true. Client truyền boolean thật, handler so chuỗi.
  isPrescriptionOnly: z.boolean().optional(),
  trackLots: z.boolean().optional(),
  /** Chi nhánh để tính tồn/giá vốn mỗi dòng. */
  branchId: idSchema.optional(),
  /** Không có = thứ tự mặc định (hàng tạo trước đứng trước). */
  sortBy: drugSortKeySchema.optional(),
  sortDir: sortDirSchema.optional(),
})
export type DrugListQuery = z.infer<typeof drugListQuerySchema>

/** Dòng Danh sách hàng hóa: hàng + số liệu của chi nhánh đang chọn. */
export const drugListItemSchema = drugWithUnitsSchema.extend({
  qtyOnHand: z.number().int(),
  avgCost: z.number().nonnegative(),
  lastPurchaseCost: z.number().nonnegative(),
  /**
   * Ngày dự kiến hết hàng (ISO) = hôm nay + tồn / lượng bán TB mỗi ngày (30 ngày gần nhất).
   * null khi đã hết tồn hoặc không bán được gì trong kỳ (không ước lượng được).
   */
  stockoutDate: z.string().nullable(),
  /** Số liệu kho BE (`GET /stock/branch-products`) — chỉ màn Hàng hoá chi nhánh khi đọc thẳng BE; mock = không có. */
  branchStock: branchStockSchema.optional(),
})
export type DrugListItem = z.infer<typeof drugListItemSchema>
