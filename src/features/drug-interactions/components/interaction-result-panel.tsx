import { Printer, SearchCheck } from 'lucide-react'
import type { DrugAnalysisResponse } from '@/api/contract'
import { cn } from '@/lib/utils'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { AnalysisChecksList } from './analysis-checks-list'
import { AnalysisDrugSection } from './analysis-drug-section'
import { AnalysisPatientProfile } from './analysis-patient-profile'
import { AnalysisVerdictBanner } from './analysis-verdict-banner'
import { formatVnDateTime } from '@/lib/vn-time'

type Props = {
  result: DrugAnalysisResponse | undefined
  isPending: boolean
  isError: boolean
}

/**
 * Khung giữ chiều cao tối thiểu để chuyển trạng thái không làm nhảy layout.
 * Trạng thái thông báo (trống/lỗi) căn giữa; báo cáo bám đầu thẻ.
 */
function Shell({
  children,
  center,
}: {
  children: React.ReactNode
  center: boolean
}) {
  return (
    <div
      aria-live='polite'
      className={cn(
        'flex min-h-60 flex-1 flex-col',
        center && 'justify-center'
      )}
    >
      {children}
    </div>
  )
}

/** Khung xương khớp hình dạng báo cáo thật (băng kết luận + hồ sơ + vài thuốc). */
function LoadingState() {
  return (
    <div className='space-y-4'>
      <Skeleton className='h-16' />
      <Skeleton className='h-6 w-2/3' />
      <Skeleton className='h-28' />
      <Skeleton className='h-28' />
    </div>
  )
}

function IdleState() {
  return (
    <div className='text-muted-foreground mx-auto max-w-sm text-center'>
      <SearchCheck className='mx-auto mb-3 size-10 opacity-40' aria-hidden />
      <p className='text-foreground font-medium'>Chưa có kết quả</p>
      <p className='mt-1 text-sm'>
        Chọn một hoặc nhiều thuốc, mô tả bệnh nhân nếu có, rồi bấm Phân tích.
      </p>
    </div>
  )
}

export function InteractionResultPanel({ result, isPending, isError }: Props) {
  const body = () => {
    if (isPending) return <LoadingState />

    if (isError) {
      return (
        <Alert variant='destructive' role='alert'>
          <AlertTitle>Không phân tích được</AlertTitle>
          <AlertDescription>
            Hệ thống không trả được kết quả. Hãy thử lại hoặc tự đối chiếu với
            tài liệu chuyên môn.
          </AlertDescription>
        </Alert>
      )
    }

    if (!result) return <IdleState />

    return (
      <div className='space-y-6'>
        <AnalysisVerdictBanner result={result} />
        {result.patient && <AnalysisPatientProfile patient={result.patient} />}
        <AnalysisDrugSection result={result} />
        <AnalysisChecksList checks={result.checks} />
      </div>
    )
  }

  return (
    <Card data-tour='drug-interactions-result' className='gap-4'>
      <CardHeader>
        <CardTitle className='text-base'>Kết quả phân tích</CardTitle>
        {result && (
          <>
            <CardDescription className='text-xs'>
              Phân tích lúc{' '}
              {formatVnDateTime(result.checkedAt, { seconds: true })}
            </CardDescription>
            <CardAction>
              <Button
                variant='outline'
                size='sm'
                onClick={() => window.print()}
              >
                <Printer className='me-2 size-4' aria-hidden /> In kết quả
              </Button>
            </CardAction>
          </>
        )}
      </CardHeader>
      <CardContent className='flex flex-1 flex-col'>
        <Shell center={!isPending && !result}>{body()}</Shell>
      </CardContent>
    </Card>
  )
}
