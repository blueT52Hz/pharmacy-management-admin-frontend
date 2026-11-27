import type { DuplicateResolution, ManualDrugInput, UpdateDrugInput } from '@/api/contract'
import type { SaveDrugLeafletDraftInput } from '@/api/hooks/use-drug-leaflet-drafts'
import { toBeProductCreate } from './be-product-payload'

const text = (v?: string | null) => v?.trim() || null

/**
 * Form thuốc nhập tay → khối `drug` (`ManualDrugInput` của BE). Một ô form dùng cho cả thuốc lẫn sản phẩm: tên,
 * hoạt chất, quy cách, công dụng / liều dùng / bảo quản. Hãng gửi theo TÊN (thuốc lưu tên, sản phẩm lưu khoá hãng).
 * Cờ kê đơn và loại kiểm soát đặt trên thuốc; sản phẩm gắn thuốc này theo hai cờ đó (BE `prescriptionOf/controlledOf`).
 */
export function toManualDrugInput(v: UpdateDrugInput): ManualDrugInput {
  return {
    registrationNumber: v.registrationNumber.trim(),
    name: v.name.trim(),
    ingredients: v.genericName.trim(),
    strength: text(v.strength),
    dosageFormText: text(v.dosageFormText),
    packagingSpec: text(v.packaging),
    indications: text(v.indications),
    contraindications: text(v.contraindications),
    dosage: text(v.dosageNote),
    sideEffects: text(v.sideEffects),
    warnings: text(v.warnings),
    storage: text(v.storageNote),
    manufacturerName: text(v.manufacturer),
    interactions: text(v.interactions),
    pregnancyLactation: text(v.pregnancyLactation),
    overdose: text(v.overdose),
    shelfLife: text(v.shelfLife),
    isPrescription: v.isPrescriptionOnly,
    controlType: text(v.catalogControlType),
    countryOfOrigin: text(v.countryOfOrigin),
  }
}

/**
 * Body `POST /drug-leaflet-draft/:id/save`: payload tạo sản phẩm như `POST /product` nhưng bỏ `drugId` (thuốc lấy từ
 * khối `drug` hoặc `resolution`), kèm khối `drug` và số sao. Hàng thuốc không gửi `requiresPrescription` (BE lấy theo
 * thuốc) - `toBeProductCreate` đã bỏ sẵn. `imageUrls` là ảnh sản phẩm đã tải lên (không phải ảnh tờ HDSD).
 */
export function toBeLeafletSaveInput(
  v: UpdateDrugInput,
  imageUrls: string[],
  rating: number
): SaveDrugLeafletDraftInput {
  const product = toBeProductCreate(v, imageUrls)
  delete product.drugId
  return { ...product, drug: toManualDrugInput(v), rating }
}

/**
 * Trường thuốc sửa được qua sửa sản phẩm: chỉ những trường `GET /product/:id` trả về (form có giá trị cũ thật).
 * Công dụng / liều dùng / bảo quản / quy cách khi sửa là trường của SẢN PHẨM (ô dùng chung ở form), không ghi vào
 * thuốc (bỏ khỏi khối = BE giữ giá trị cũ). Hãng gửi theo tên (ô hãng của form là hãng sản phẩm).
 */
const EDITABLE_DRUG_KEYS = [
  'registrationNumber', 'ingredients', 'strength', 'dosageFormText', 'manufacturerName', 'contraindications',
  'sideEffects', 'warnings', 'interactions', 'pregnancyLactation', 'overdose', 'shelfLife', 'isPrescription',
  'controlType', 'countryOfOrigin',
] as const satisfies readonly (keyof ManualDrugInput)[]

/** Khối `drug` đủ mọi trường sửa được (bắt buộc + `EDITABLE_DRUG_KEYS`), tên = tên thuốc hiện có. */
function toManualDrugEditBlock(v: UpdateDrugInput, drugName: string, keys: readonly (typeof EDITABLE_DRUG_KEYS)[number][]) {
  const next = toManualDrugInput(v)
  return {
    registrationNumber: next.registrationNumber,
    name: drugName,
    ingredients: next.ingredients,
    isPrescription: next.isPrescription,
    ...(Object.fromEntries(keys.map((key) => [key, next[key]])) as Partial<ManualDrugInput>),
  } satisfies ManualDrugInput
}

/**
 * Ghi đè thuốc nhập tay khác (OVERWRITE_MANUAL khi sửa): gửi ĐỦ mọi trường sửa được theo form, không chỉ trường đã
 * đổi - gửi thiếu thì thuốc đích giữ trường cũ của nó, thành thuốc lai giữa hai thuốc.
 */
export function toManualDrugFullBlock(v: UpdateDrugInput, drugName: string): ManualDrugInput {
  return toManualDrugEditBlock(v, drugName, EDITABLE_DRUG_KEYS)
}

/**
 * Khối `drug` khi sửa sản phẩm gắn thuốc nhập tay: `undefined` khi không trường thuốc nào đổi (không ghi thuốc thừa).
 * Có đổi thì gửi các trường bắt buộc của BE (số đăng ký, hoạt chất, cờ kê đơn theo form - đã đọc từ thuốc) + trường
 * đã đổi. `name` luôn là tên thuốc hiện có (`drugName`), không lấy tên sản phẩm: đổi tên sản phẩm không đổi tên thuốc
 * dùng chung.
 */
export function toManualDrugPatch(
  v: UpdateDrugInput,
  initial: UpdateDrugInput,
  drugName: string
): ManualDrugInput | undefined {
  const next = toManualDrugInput(v)
  const prev = toManualDrugInput(initial)
  const changed = EDITABLE_DRUG_KEYS.filter((key) => next[key] !== prev[key])
  if (changed.length === 0) return undefined
  return toManualDrugEditBlock(v, drugName, changed)
}

/**
 * Body gửi lại sau lỗi trùng số đăng ký (1616/1617) kèm `resolution`. LINK_DQG bỏ `isControlled`: BE ép cờ theo
 * thuốc DQG được liên kết, gửi kèm giá trị cũ của form có thể bị từ chối (400 của `controlledOf`).
 */
export function withResolution<T extends { isControlled?: boolean; resolution?: DuplicateResolution }>(
  body: T,
  resolution: DuplicateResolution
): T {
  if (resolution.type !== 'LINK_DQG') return { ...body, resolution }
  const { isControlled: _omitted, ...rest } = body
  // Omit trên kiểu generic không gán ngược về T được dù cùng hình (chỉ thiếu một trường tuỳ chọn).
  return { ...rest, resolution } as unknown as T
}
