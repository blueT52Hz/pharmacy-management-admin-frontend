import { toast } from 'sonner'
import {
  NON_PRESCRIPTION_CATEGORY_CODE,
  PRESCRIPTION_CATEGORY_CODE,
  type DrugCategory,
} from '@/api/contract'
import type { BeCatalogDrug } from '@/api/hooks/use-catalog-drugs-be'
import { useDrugCategories } from '@/api/hooks/use-drug-categories'
import { useCreateManufacturer, useManufacturers } from '@/api/hooks/use-manufacturers'
import { useCreateRoute, useRoutes } from '@/api/hooks/use-routes'
import type { DrugForm } from './drug-form-inputs'

/** So tên danh mục: không phân biệt hoa thường, bỏ khoảng trắng thừa. */
const normalize = (name: string) => name.normalize('NFC').trim().replace(/\s+/g, ' ').toLowerCase()

/**
 * Chế độ BE: điền form theo thuốc chọn từ danh mục CSDL Dược. Hoạt chất, hàm lượng, SĐK, nước SX, cờ kê đơn là của
 * thuốc (chỉ hiển thị, BE không nhận từ form). Tên, quy cách, chỉ định/liều/bảo quản chỉ điền khi đang trống — ADMIN
 * sửa được cho hợp quy cách; để trống thì BE cũng tự lấy theo thuốc. Dạng bào chế danh mục không có → để người dùng chọn.
 */
function applyCatalogDrugFields(form: DrugForm, drug: BeCatalogDrug) {
  const opts = { shouldValidate: form.formState.isSubmitted, shouldDirty: true }
  const fillIfEmpty = (
    name: 'name' | 'packaging' | 'indications' | 'dosageNote' | 'storageNote',
    value?: string | null
  ) => {
    if (value && !form.getValues(name)?.trim()) form.setValue(name, value, opts)
  }
  form.setValue('catalogDrugId', drug.id, opts)
  form.setValue('nationalDrugId', drug.code, opts)
  form.setValue('registrationNumber', drug.registrationNumber ?? '', opts)
  form.setValue('genericName', drug.ingredients ?? '', opts)
  form.setValue('strength', drug.strength ?? '', opts)
  form.setValue('countryOfOrigin', drug.countryOfOrigin ?? '', opts)
  form.setValue('isPrescriptionOnly', drug.isPrescription, opts)
  // D3: thuốc thuộc danh mục kiểm soát → cờ kiểm soát bật và khoá; thuốc khác thì giữ lựa chọn của dược sĩ.
  const controlType = drug.controlType?.trim() || undefined
  form.setValue('catalogControlType', controlType, opts)
  if (controlType) form.setValue('isControlled', true, opts)
  fillIfEmpty('name', drug.name)
  fillIfEmpty('packaging', drug.packagingSpec)
  fillIfEmpty('indications', drug.indications)
  fillIfEmpty('dosageNote', drug.dosage)
  fillIfEmpty('storageNote', drug.storage)
}

const SYSTEM_RX_CODES = [PRESCRIPTION_CATEGORY_CODE, NON_PRESCRIPTION_CATEGORY_CODE]

/**
 * Nhóm hàng theo cờ kê đơn: "Thuốc kê đơn" / "Thuốc không kê đơn" (hai nhóm hệ thống sinh, tra theo mã). Chỉ điền khi
 * nhóm đó đang hoạt động, và chỉ khi ô nhóm còn trống hoặc đang là một trong hai nhóm này — người dùng đã chọn nhóm
 * khác thì giữ nguyên. Đổi sang thuốc khác cờ kê đơn thì nhóm đổi theo.
 */
function applyRxCategory(form: DrugForm, drug: BeCatalogDrug, categories: DrugCategory[]) {
  const code = drug.isPrescription ? PRESCRIPTION_CATEGORY_CODE : NON_PRESCRIPTION_CATEGORY_CODE
  const target = categories.find((c) => c.code === code && c.status === 'ACTIVE')
  if (!target) return
  const currentId = form.getValues('categoryId')
  const current = currentId ? categories.find((c) => c.id === currentId) : undefined
  if (currentId && !(current?.code && SYSTEM_RX_CODES.includes(current.code))) return
  form.setValue('categoryId', target.id, { shouldValidate: form.formState.isSubmitted, shouldDirty: true })
}

/**
 * Hãng sản xuất theo TÊN: có trong danh mục hãng thì dùng, chưa có thì tạo mới. `ready` = danh sách hãng đã tải xong
 * hoặc lỗi (gọi `resolve` trước đó dễ tạo trùng hãng). Dùng chung cho điền theo thuốc danh mục và điền từ bản nháp tờ HDSD.
 */
export function useManufacturerByName() {
  const { data: manufacturers = [], isSuccess, isError } = useManufacturers()
  const createManufacturer = useCreateManufacturer()
  const resolve = async (name: string, country?: string | null) => {
    const found = manufacturers.find((m) => normalize(m.name) === normalize(name))
    if (found) return found
    return createManufacturer.mutateAsync({ name: name.trim(), country: country?.trim() || undefined })
  }
  // Lỗi tải danh sách cũng coi là xong (tạo mới theo tên, trùng thì BE báo) để caller không chờ mãi.
  return { resolve, ready: isSuccess || isError }
}

/**
 * Điền form theo thuốc trong danh mục, kèm đường dùng và hãng sản xuất. Danh mục chỉ có TÊN hai mục này, còn sản phẩm
 * lưu khoá tới danh mục đường dùng / hãng của mình → ghép theo tên; chưa có thì tạo mới (như nút "+ tạo" của hai ô).
 * Tạo không được (thiếu quyền, mạng…) thì báo và để trống cho người dùng chọn tay — không chặn phần còn lại.
 */
export function useApplyCatalogDrug(form: DrugForm) {
  const { data: routes = [] } = useRoutes()
  const { data: categories = [] } = useDrugCategories()
  const createRoute = useCreateRoute()
  const { resolve: resolveManufacturer } = useManufacturerByName()

  const resolveRouteId = async (name: string) => {
    const found = routes.find((route) => normalize(route.name) === normalize(name))
    return found?.id ?? (await createRoute.mutateAsync({ name: name.trim() })).id
  }

  return async (drug: BeCatalogDrug) => {
    applyCatalogDrugFields(form, drug)
    applyRxCategory(form, drug, categories)
    const opts = { shouldValidate: form.formState.isSubmitted, shouldDirty: true }
    const routeName = drug.route?.trim()
    const manufacturerName = drug.manufacturerName?.trim()

    if (routeName) {
      try {
        form.setValue('routeId', await resolveRouteId(routeName), opts)
      } catch {
        toast.warning(`Không thêm được đường dùng "${routeName}" — chọn tay`)
      }
    }
    if (manufacturerName) {
      try {
        const manufacturer = await resolveManufacturer(manufacturerName, drug.countryOfOrigin)
        form.setValue('manufacturerId', manufacturer.id, opts)
        // Tên chuỗi giữ cho các chỗ hiển thị còn đọc `manufacturer` (như ô chọn hãng làm).
        form.setValue('manufacturer', manufacturer.name, opts)
      } catch {
        toast.warning(`Không thêm được hãng "${manufacturerName}" — chọn tay`)
      }
    }
  }
}
