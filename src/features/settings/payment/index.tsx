import { isRealDomain } from '@/api/real-domains'
import { useCan } from '@/hooks/use-can'
import { SettingsPage } from '../components/settings-page'
import { PaymentAccountTable } from './payment-account-table'
import { UnmatchedTransactionsCard } from './unmatched-transactions-card'

/** Cài đặt > Thanh toán: tài khoản nhận chuyển khoản (chung cả chuỗi) + giao dịch ngân hàng chưa khớp đơn. */
export function SettingsPayment() {
  const canEdit = useCan('system-setting:update')
  const isBe = isRealDomain('sales-order')

  return (
    <SettingsPage
      page='payment'
      title='Thanh toán'
      desc='Tài khoản nhận tiền chuyển khoản dùng chung cho cả chuỗi, tự khớp giao dịch qua SePay / Pay2S.'
      readOnly={!canEdit}
    >
      {isBe ? (
        <>
          <PaymentAccountTable editable={canEdit} />
          <UnmatchedTransactionsCard editable={canEdit} />
        </>
      ) : (
        <p className='rounded-md border border-dashed p-4 text-sm text-muted-foreground'>
          Cấu hình tài khoản nhận tiền cần backend thật (domain <code>sales-order</code>); chế độ dữ liệu giả không hỗ trợ.
        </p>
      )}
    </SettingsPage>
  )
}
