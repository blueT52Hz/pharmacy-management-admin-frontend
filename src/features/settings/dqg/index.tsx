import { useDqgSettings } from '@/api/hooks/use-dqg-settings'
import { useCan } from '@/hooks/use-can'
import { getApiError } from '@/lib/get-api-error'
import { Button } from '@/components/ui/button'
import { SettingsEditButton } from '../components/settings-edit-actions'
import { SettingsPage } from '../components/settings-page'
import { DqgChainAccountSection } from './dqg-chain-account-section'
import { DqgSettingsForm } from './dqg-settings-form'
import { DQG_PAGE } from './dqg-settings-form-schema'

/** Thiết lập → Liên thông CSDL Dược: URL API, số trang tải song song, RPS (có hiệu lực không cần khởi động lại). */
export function SettingsDqg() {
  const { data, error, refetch } = useDqgSettings()
  const canEdit = useCan('system-setting:update')
  const canReadDqg = useCan('dqg:read')
  const chainAccount = canReadDqg ? <DqgChainAccountSection /> : null

  if (data) return <DqgSettingsForm settings={data} top={chainAccount} />

  return (
    <SettingsPage {...DQG_PAGE} actions={canEdit ? <SettingsEditButton disabled /> : undefined}>
      {chainAccount}
      {error ? (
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
    </SettingsPage>
  )
}
