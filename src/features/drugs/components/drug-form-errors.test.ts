import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { UseFormReturn } from 'react-hook-form'
import { toast } from 'sonner'
import type { ApiError, UpdateDrugInput } from '@/api/contract'
import { mapBeProductError } from './drug-form-errors'

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }))

const setError = vi.fn()
const form = { setError } as unknown as UseFormReturn<UpdateDrugInput>
const dup = (message: string) => ({ code: 'DUPLICATE_CODE', message }) as ApiError

describe('mapBeProductError', () => {
  beforeEach(() => vi.clearAllMocks())

  it('create with auto code: toasts instead of marking the read-only code field', () => {
    expect(mapBeProductError(form, dup('Mã hàng SP0001 đã tồn tại'), true)).toBe(true)
    expect(toast.error).toHaveBeenCalledWith('Không sinh được mã hàng, vui lòng bấm Lưu lại')
    expect(setError).not.toHaveBeenCalled()
  })

  it('edit: duplicate code goes to the code field', () => {
    expect(mapBeProductError(form, dup('Mã hàng đã tồn tại'), false)).toBe(true)
    expect(setError).toHaveBeenCalledWith('code', expect.objectContaining({ type: 'server' }))
    expect(toast.error).not.toHaveBeenCalled()
  })

  it('barcode duplicate is left to the caller even on create', () => {
    expect(mapBeProductError(form, dup('Mã vạch 123 đã được dùng'), true)).toBe(false)
    expect(toast.error).not.toHaveBeenCalled()
  })
})
