import { Link } from '@tanstack/react-router'
import { ArrowLeft } from 'lucide-react'
import { supportQrSrc, useSupportQr } from '@/api/hooks/use-support-qr'
import { ConfigDrawer } from '@/components/config-drawer'
import { Header } from '@/components/layout/header'
import { Main } from '@/components/layout/main'
import { ProfileDropdown } from '@/components/profile-dropdown'
import { Search } from '@/components/search'
import { ThemeSwitch } from '@/components/theme-switch'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'

/** Góp ý / báo lỗi danh mục tương tác: quét QR để nhắn Zalo cho kỹ thuật viên. */
export function InteractionFeedback() {
  const { data } = useSupportQr()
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
          <p className='text-muted-foreground'>Trao đổi trực tiếp với kỹ thuật viên qua Zalo.</p>
        </div>

        <Card className='mx-auto w-full max-w-md'>
          <CardHeader className='text-center'>
            <CardTitle>Quét mã QR bằng Zalo</CardTitle>
            <CardDescription>
              Mở Zalo → Quét mã QR → nhắn cho kỹ thuật viên về dữ liệu sai hoặc thiếu, hoặc ý kiến cải thiện.
            </CardDescription>
          </CardHeader>
          <CardContent className='flex justify-center'>
            <img src={supportQrSrc(data)} alt='Mã QR Zalo của kỹ thuật viên' className='max-h-[28rem] w-full rounded-md object-contain' />
          </CardContent>
        </Card>
      </Main>
    </>
  )
}
