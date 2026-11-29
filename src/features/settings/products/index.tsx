import { toast } from 'sonner'
import { useStoreSettings, useUpdateStoreSettings } from '@/api/hooks/use-store-settings'
import { useCan } from '@/hooks/use-can'
import { getApiError } from '@/lib/get-api-error'
import { Switch } from '@/components/ui/switch'
import { ContentSection } from '../components/content-section'

/** Thiết lập → Hàng hóa (KiotViet): công tắc "Quản lý tồn kho theo Lô, hạn sử dụng". */
export function SettingsProducts() {
  const { settings, isLoading } = useStoreSettings()
  const update = useUpdateStoreSettings()
  const canEdit = useCan('product:update')

  const toggle = async (trackLotsEnabled: boolean) => {
    try {
      await update.mutateAsync({ trackLotsEnabled })
      toast.success(trackLotsEnabled ? 'Đã bật quản lý tồn kho theo lô, hạn sử dụng' : 'Đã tắt quản lý tồn kho theo lô, hạn sử dụng')
    } catch (error) {
      toast.error(getApiError(error)?.message ?? 'Lưu thiết lập thất bại')
    }
  }

  return (
    <ContentSection title='Hàng hóa' desc='Thiết lập cách quản lý hàng hóa và tồn kho của cửa hàng.'>
      <div className='space-y-4'>
        <h3 className='text-sm font-semibold'>Giá vốn, tồn kho</h3>
        <div data-tour='settings-products-track-lots' className='flex items-start justify-between gap-6 rounded-lg border p-4'>
          <div className='space-y-1'>
            <label htmlFor='track-lots-enabled' className='text-sm font-medium'>
              Quản lý tồn kho theo Lô, hạn sử dụng
            </label>
            <p className='text-muted-foreground text-sm'>
              Theo dõi các hàng hóa như thực phẩm chức năng, sữa theo lô, hạn sử dụng trong mọi giao dịch.
            </p>
            <p className='text-muted-foreground text-xs'>
              Tắt: form hàng hóa ẩn tùy chọn theo lô, hàng tạo mới không theo lô. Hàng đã theo lô giữ nguyên.
              Thuốc luôn quản lý theo lô (GPP).
            </p>
          </div>
          <Switch
            id='track-lots-enabled'
            checked={settings.trackLotsEnabled}
            disabled={isLoading || update.isPending || !canEdit}
            onCheckedChange={(v) => void toggle(v)}
          />
        </div>
        {!canEdit && <p className='text-muted-foreground text-xs'>Bạn chỉ xem được thiết lập này.</p>}
      </div>
    </ContentSection>
  )
}
