import { useMemo } from 'react'
import { useForm, type DefaultValues, type UseFormReturn } from 'react-hook-form'
import { toast } from 'sonner'
import type { StoreSettings, UpdateStoreSettingsInput } from '@/api/contract'
import { useStoreSettings, useUpdateStoreSettings } from '@/api/hooks/use-store-settings'
import { getApiError } from '@/lib/get-api-error'
import { isSameFormValue, useSettingsEdit } from './use-settings-edit'

const pick = <K extends keyof StoreSettings>(settings: StoreSettings, keys: readonly K[]) =>
  Object.fromEntries(keys.map((key) => [key, settings[key]])) as Pick<StoreSettings, K>

/** Form của một màn thiết lập cửa hàng: chỉ giữ các khoá màn đó sửa. `keys` phải là hằng cấp module. */
export function useStoreSettingsForm<K extends keyof StoreSettings>(keys: readonly K[]) {
  const { settings, data } = useStoreSettings()
  const update = useUpdateStoreSettings()
  const saved = useMemo(() => pick(settings, keys), [settings, keys])
  const form = useForm<Pick<StoreSettings, K>>({
    // Kiểu `DefaultValues` là kiểu điều kiện, TypeScript không tự suy được với `K` chung.
    defaultValues: saved as unknown as DefaultValues<Pick<StoreSettings, K>>,
  }) as UseFormReturn<Pick<StoreSettings, K>>
  const edit = useSettingsEdit(form, saved)

  const save = async (values: Pick<StoreSettings, K>) => {
    // Chỉ gửi mục đã đổi, không ghi đè mục người khác vừa sửa.
    const changed = keys.filter((key) => !isSameFormValue(values[key], saved[key]))
    if (!changed.length) return edit.finishEdit()
    try {
      const patch = Object.fromEntries(changed.map((key) => [key, values[key]])) as UpdateStoreSettingsInput
      const next = await update.mutateAsync(patch)
      toast.success('Đã lưu thiết lập')
      edit.finishEdit(pick(next, keys))
    } catch (error) {
      toast.error(getApiError(error)?.message ?? 'Lưu thiết lập thất bại')
    }
  }

  return {
    settings,
    /** Đã có dữ liệu thật: đang tải hoặc tải lỗi thì không cho sửa, tránh lưu giá trị mặc định đè lên. */
    ready: data !== undefined,
    isSaving: update.isPending,
    form,
    edit,
    save,
  }
}
