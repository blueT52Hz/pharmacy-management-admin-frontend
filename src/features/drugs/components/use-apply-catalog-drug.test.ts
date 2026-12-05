import { beforeEach, describe, expect, it, vi } from 'vitest'
import { toast } from 'sonner'
import type { Manufacturer } from '@/api/contract'
import { applyManufacturer } from './use-apply-catalog-drug'
import type { DrugForm } from './drug-form-inputs'

vi.mock('sonner', () => ({ toast: { warning: vi.fn(), info: vi.fn() } }))

const hang = (over: Partial<Manufacturer> = {}): Manufacturer => ({
  id: 'm1', code: 'NSX0001', name: 'Dược Hậu Giang', country: 'Việt Nam', address: null, note: null,
  status: 'ACTIVE', createdAt: '2026-01-01', ...over,
})
/** `selected` = thuốc đang chọn trên form (`catalogDrugId`); mặc định trùng thuốc đang điền. */
const makeForm = (selected = 'd1') => {
  const setValue = vi.fn()
  const getValues = vi.fn(() => selected)
  return { form: { setValue, getValues, formState: { isSubmitted: false } } as unknown as DrugForm, setValue }
}
const drug = { id: 'd1', manufacturerName: '  Dược Hậu Giang ', countryOfOrigin: 'Việt Nam' }

describe('applyManufacturer', () => {
  beforeEach(() => vi.clearAllMocks())

  it('gọi resolve với tên + quốc gia đã trim và gán id/tên', async () => {
    const { form, setValue } = makeForm()
    const resolve = vi.fn().mockResolvedValue({ created: false, manufacturer: hang() })
    await applyManufacturer(form, drug, resolve)
    expect(resolve).toHaveBeenCalledWith({ name: 'Dược Hậu Giang', country: 'Việt Nam' })
    expect(setValue).toHaveBeenCalledWith('manufacturerId', 'm1', expect.anything())
    expect(setValue).toHaveBeenCalledWith('manufacturer', 'Dược Hậu Giang', expect.anything())
    expect(toast.info).not.toHaveBeenCalled()
  })

  it('hãng mới tạo → toast nhẹ kèm mã', async () => {
    const { form } = makeForm()
    await applyManufacturer(form, drug, async () => ({ created: true, manufacturer: hang() }))
    expect(toast.info).toHaveBeenCalledWith('Đã thêm hãng mới Dược Hậu Giang (NSX0001)')
  })

  it('hãng ngừng hoạt động → cảnh báo, không gán', async () => {
    const { form, setValue } = makeForm()
    await applyManufacturer(form, drug, async () => ({ created: false, manufacturer: hang({ status: 'INACTIVE' }) }))
    expect(toast.warning).toHaveBeenCalledWith('Hãng Dược Hậu Giang đang ngừng hoạt động - chọn tay')
    expect(setValue).not.toHaveBeenCalled()
  })

  it('resolve lỗi → cảnh báo, không gán, không ném', async () => {
    const { form, setValue } = makeForm()
    await applyManufacturer(form, drug, () => Promise.reject(new Error('x')))
    expect(toast.warning).toHaveBeenCalled()
    expect(setValue).not.toHaveBeenCalled()
  })

  it('thuốc không có tên hãng → không gọi resolve', async () => {
    const { form } = makeForm()
    const resolve = vi.fn()
    await applyManufacturer(form, { id: 'd1', manufacturerName: ' ', countryOfOrigin: null }, resolve)
    expect(resolve).not.toHaveBeenCalled()
  })

  it('resolve lỗi (vd 403 thiếu quyền tạo) → ghép hãng ACTIVE có sẵn theo tên không dấu', async () => {
    const { form, setValue } = makeForm()
    const known = [hang({ id: 'old', status: 'INACTIVE' }), hang({ id: 'm9', name: 'DUOC  HAU GIANG' })]
    await applyManufacturer(form, drug, () => Promise.reject(new Error('403')), known)
    expect(setValue).toHaveBeenCalledWith('manufacturerId', 'm9', expect.anything())
    expect(toast.warning).not.toHaveBeenCalled()
  })

  it('đã chọn thuốc khác trong lúc chờ resolve → không ghi đè, không báo', async () => {
    const { form, setValue } = makeForm('d2')
    await applyManufacturer(form, drug, async () => ({ created: true, manufacturer: hang() }))
    expect(setValue).not.toHaveBeenCalled()
    expect(toast.info).not.toHaveBeenCalled()
  })
})
