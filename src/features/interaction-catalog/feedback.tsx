import { useState } from 'react'
import { Link } from '@tanstack/react-router'
import { ArrowLeft, Check, Copy, ExternalLink } from 'lucide-react'
import { QRCodeSVG } from 'qrcode.react'
import { toast } from 'sonner'
import { useSupportLinks } from '@/api/hooks/use-support-links'
import { getApiError } from '@/lib/get-api-error'
import { useCan } from '@/hooks/use-can'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { ConfigDrawer } from '@/components/config-drawer'
import { Header } from '@/components/layout/header'
import { Main } from '@/components/layout/main'
import { ProfileDropdown } from '@/components/profile-dropdown'
import { Search } from '@/components/search'
import { ThemeSwitch } from '@/components/theme-switch'

/** Góp ý / báo lỗi danh mục tương tác: quét QR để nhắn Zalo cho kỹ thuật viên. */
export function InteractionFeedback() {
  return (
    <>
      <Header fixed>
        <Search className='me-auto' />
        <ThemeSwitch />
        <ConfigDrawer />
        <ProfileDropdown />
      </Header>

      <Main className='flex flex-1 flex-col gap-4 sm:gap-6'>
        <div>
          <Button variant='ghost' size='sm' asChild className='-ms-2 mb-2'>
            <Link to='/interaction-catalog'>
              <ArrowLeft className='size-4' />
              Quay lại danh mục tương tác
            </Link>
          </Button>
          <h2 className='text-2xl font-bold tracking-tight'>Góp ý / Báo lỗi</h2>
          <p className='text-muted-foreground'>
            Quét mã QR để trao đổi trực tiếp với kỹ thuật viên.
          </p>
        </div>

        <SupportLinksPanel />
      </Main>
    </>
  )
}

/** Lưới mã QR của các kênh hỗ trợ (tách riêng để test không cần khung trang). */
export function SupportLinksPanel() {
  const { data: links, isLoading, error } = useSupportLinks()
  const canEdit = useCan('system-setting:update')
  return (
    <>
      {error ? (
        <p className='text-sm text-destructive'>
          {getApiError(error)?.message ?? 'Không tải được kênh hỗ trợ'}
        </p>
      ) : isLoading ? (
        <p className='text-sm text-muted-foreground'>Đang tải...</p>
      ) : !links?.length ? (
        <Card className='mx-auto w-full max-w-md'>
          <CardHeader className='text-center'>
            <CardTitle>Chưa cấu hình kênh hỗ trợ</CardTitle>
            <CardDescription>
              Quản trị toàn hệ thống thêm link Zalo / Facebook của kỹ thuật viên
              ở Cài đặt → Hỗ trợ.
            </CardDescription>
          </CardHeader>
          {canEdit && (
            <CardContent className='flex justify-center'>
              <Button asChild variant='outline'>
                <Link to='/settings/support'>Mở Cài đặt → Hỗ trợ</Link>
              </Button>
            </CardContent>
          )}
        </Card>
      ) : (
        <div className='grid gap-4 sm:grid-cols-2 lg:grid-cols-3'>
          {links.map((l) => (
            <Card key={l.id}>
              <CardHeader className='text-center'>
                <CardTitle>{l.label}</CardTitle>
                <CardDescription>
                  Quét mã bằng điện thoại để mở liên hệ
                </CardDescription>
              </CardHeader>
              <CardContent className='flex flex-col items-center gap-3'>
                <div className='rounded-md bg-white p-3'>
                  <QRCodeSVG
                    value={l.url}
                    size={208}
                    marginSize={0}
                    level='M'
                    aria-label={`Mã QR ${l.label}`}
                  />
                </div>
                <p
                  className='max-w-full truncate text-xs text-muted-foreground'
                  title={l.url}
                >
                  {l.url}
                </p>
                <div className='flex gap-2'>
                  <Button size='sm' asChild>
                    <a href={l.url} target='_blank' rel='noopener noreferrer'>
                      <ExternalLink className='size-4' />
                      Mở link
                    </a>
                  </Button>
                  <CopyButton url={l.url} />
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </>
  )
}

function CopyButton({ url }: { url: string }) {
  const [done, setDone] = useState(false)
  return (
    <Button
      size='sm'
      variant='outline'
      onClick={() => {
        navigator.clipboard
          .writeText(url)
          .then(() => {
            setDone(true)
            setTimeout(() => setDone(false), 1500)
          })
          .catch(() => toast.error('Không sao chép được link'))
      }}
    >
      {done ? <Check className='size-4' /> : <Copy className='size-4' />}
      {done ? 'Đã chép' : 'Sao chép'}
    </Button>
  )
}
