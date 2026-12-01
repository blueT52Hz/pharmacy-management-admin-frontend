import { useEffect, useMemo, type ReactNode } from 'react'
import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'
import type { DqgSettings } from '@/api/contract'
import { useUpdateDqgSettings } from '@/api/hooks/use-dqg-settings'
import { useCan } from '@/hooks/use-can'
import { getApiError } from '@/lib/get-api-error'
import { Form } from '@/components/ui/form'
import { SettingsEditActions } from '../components/settings-edit-actions'
import { SettingsPage } from '../components/settings-page'
import { SettingsRows } from '../components/settings-row'
import { useSettingsEdit } from '../components/use-settings-edit'
import { DqgSettingsRows } from './dqg-settings-fields'
import {
  DQG_PAGE,
  buildDqgSettingsPatch,
  dqgSettingsFormSchema,
  toDqgFormValues,
  type DqgFormOutput,
  type DqgFormValues,
} from './dqg-settings-form-schema'

const FORM_ID = 'settings-dqg-form'

/** `top`: khối đứng trên các dòng cấu hình, nằm ngoài <form> và không theo chế độ Chỉnh sửa/Lưu. */
export function DqgSettingsForm({ settings, top }: { settings: DqgSettings; top?: ReactNode }) {
  const canEdit = useCan('system-setting:update')
  const update = useUpdateDqgSettings()
  const values = useMemo(() => toDqgFormValues(settings), [settings])
  const form = useForm<DqgFormValues, unknown, DqgFormOutput>({
    resolver: zodResolver(dqgSettingsFormSchema),
    defaultValues: values,
    mode: 'onChange',
  })
  const edit = useSettingsEdit(form, values)

  // Giá trị đang lưu mà sai luật (sửa bằng SQL) hiện lỗi ngay ở đúng ô.
  const { trigger } = form
  useEffect(() => {
    void trigger()
  }, [trigger, values, edit.editing])

  const onSubmit = (output: DqgFormOutput) => {
    if (!edit.editing) return
    const patch = buildDqgSettingsPatch(settings, output)
    if (!Object.keys(patch).length) {
      edit.finishEdit()
      toast.info('Không có gì thay đổi')
      return
    }
    update.mutate(patch, {
      onSuccess: (saved) => {
        edit.finishEdit(toDqgFormValues(saved))
        toast.success('Đã lưu cấu hình liên thông CSDL Dược')
      },
      onError: (error) => toast.error(getApiError(error)?.message ?? 'Lưu thất bại'),
    })
  }

  return (
    <SettingsPage
      {...DQG_PAGE}
      readOnly={!canEdit}
      actions={canEdit ? <SettingsEditActions edit={edit} formId={FORM_ID} isSaving={update.isPending} /> : undefined}
    >
      {top}
      <Form {...form}>
        <form id={FORM_ID} onSubmit={form.handleSubmit(onSubmit)}>
          <SettingsRows>
            <DqgSettingsRows settings={settings} editing={edit.editing} />
          </SettingsRows>
        </form>
      </Form>
    </SettingsPage>
  )
}
