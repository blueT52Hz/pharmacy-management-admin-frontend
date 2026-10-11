import { KeyRound } from 'lucide-react'
import type { DqgDemoAccount } from '@/api/contract'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'

/** Chỉ chế độ mô phỏng: tài khoản sandbox MẪU để người xem demo thử kết nối. */
export function DqgDemoAccountsHint({ accounts }: { accounts: DqgDemoAccount[] }) {
  return (
    <Alert>
      <KeyRound />
      <AlertTitle>Tài khoản thử (môi trường mô phỏng)</AlertTitle>
      <AlertDescription>
        <ul className='list-disc ps-5'>
          {accounts.map((a) => (
            <li key={a.username}>
              {a.label}: <span className='font-mono'>{a.username}</span> /{' '}
              <span className='font-mono'>{a.password}</span>
            </li>
          ))}
        </ul>
      </AlertDescription>
    </Alert>
  )
}
