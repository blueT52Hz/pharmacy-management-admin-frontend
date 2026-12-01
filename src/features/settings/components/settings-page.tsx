import { Separator } from '@/components/ui/separator'
import { getSettingsStorage, type SettingsPageId } from './settings-storage-status'
import { SettingsStorageTag } from './settings-storage-tag'

type SettingsPageProps = {
  page: SettingsPageId
  title: string
  desc: string
  /** Cụm nút bên phải tiêu đề ("Chỉnh sửa" hoặc "Hủy" + "Lưu"). */
  actions?: React.ReactNode
  /** Người xem không có quyền sửa màn này. */
  readOnly?: boolean
  children: React.ReactNode
}

/** Khung một màn Cài đặt: phần đầu đứng yên để nút luôn thấy, chỉ nội dung cuộn và dùng hết chiều ngang. */
export function SettingsPage({ page, title, desc, actions, readOnly, children }: SettingsPageProps) {
  return (
    <div className='flex min-w-0 flex-1 flex-col'>
      <div className='flex flex-none flex-wrap items-start justify-between gap-3'>
        <div data-tour='settings-section-title' className='min-w-0'>
          <div className='flex flex-wrap items-center gap-2'>
            <h3 className='text-lg font-medium'>{title}</h3>
            <SettingsStorageTag storage={getSettingsStorage(page)} />
          </div>
          <p className='text-sm text-muted-foreground'>{desc}</p>
        </div>
        {actions}
      </div>
      <Separator className='my-4 flex-none' />
      <div className='faded-bottom h-full w-full overflow-y-auto scroll-smooth pe-4 pb-12'>
        <div className='-mx-1 space-y-4 px-1.5'>
          {children}
          {readOnly && <p className='text-xs text-muted-foreground'>Bạn chỉ xem được thiết lập này.</p>}
        </div>
      </div>
    </div>
  )
}
