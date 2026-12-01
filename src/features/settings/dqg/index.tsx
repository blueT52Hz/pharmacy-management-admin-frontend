import { useDqgSettings } from '@/api/hooks/use-dqg-settings'
import { useCan } from '@/hooks/use-can'
import { getApiError } from '@/lib/get-api-error'
import { Button } from '@/components/ui/button'
import { ContentSection } from '../components/content-section'
import { DqgChainAccountSection } from './dqg-chain-account-section'
import { DqgSettingsForm } from './dqg-settings-form'

/** Thiết lập → Liên thông CSDL Dược: URL API, số trang tải song song, RPS (có hiệu lực không cần khởi động lại). */
export function SettingsDqg() {
  const { data, error, refetch } = useDqgSettings()
  const canReadDqg = useCan('dqg:read')

  return (
    <ContentSection
      title='Liên thông CSDL Dược'
      desc='Cấu hình kết nối tới CSDL Dược quốc gia. Thay đổi có hiệu lực sau tối đa 30 giây, không cần khởi động lại.'
    >
      <div className='space-y-4'>
        {canReadDqg && <DqgChainAccountSection />}
        {data ? (
          <DqgSettingsForm settings={data} />
        ) : error ? (
          <div className='space-y-2'>
            <p className='text-sm text-destructive'>
              {getApiError(error)?.message ?? 'Không tải được cấu hình liên thông CSDL Dược'}
            </p>
            <Button variant='outline' size='sm' onClick={() => void refetch()}>
              Thử lại
            </Button>
          </div>
        ) : (
          <p className='text-sm text-muted-foreground'>Đang tải...</p>
        )}
      </div>
    </ContentSection>
  )
}
