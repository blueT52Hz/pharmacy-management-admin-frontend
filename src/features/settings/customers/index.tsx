import { useStoreSettings, useUpdateStoreSettings } from '@/api/hooks/use-store-settings'
import { useCan } from '@/hooks/use-can'
import { ContentSection } from '../components/content-section'
import { CustomerByBranchCard } from './customer-by-branch-card'
import { CustomerRequiredFieldsCard } from './customer-required-fields-card'

/**
 * Thiết lập → Khách hàng (KiotViet). Chỉ nhóm "Quản lý khách hàng" với 2 thiết lập chạy thật;
 * nhóm "Chăm sóc khách hàng" (tích điểm, khuyến mại…) chưa làm nên không hiện.
 */
export function SettingsCustomers() {
  const { settings, isLoading } = useStoreSettings()
  const update = useUpdateStoreSettings()
  const canEdit = useCan('customer:update')
  const disabled = isLoading || update.isPending || !canEdit

  return (
    <ContentSection title='Khách hàng' desc='Thiết lập cách quản lý thông tin khách hàng.'>
      <div className='space-y-4'>
        <h3 className='text-sm font-semibold'>Quản lý khách hàng</h3>
        <CustomerByBranchCard value={settings.customerByBranch} disabled={disabled} update={update.mutateAsync} />
        <CustomerRequiredFieldsCard value={settings.customerRequiredFields} disabled={disabled} update={update.mutateAsync} />
        {!canEdit && <p className='text-muted-foreground text-xs'>Bạn chỉ xem được thiết lập này.</p>}
      </div>
    </ContentSection>
  )
}
