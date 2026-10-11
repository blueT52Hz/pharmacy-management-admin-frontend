import { useState } from 'react'
import { useDrugAnalysis } from '@/api/hooks/use-drug-analysis'
import { useDrugs } from '@/api/hooks/use-drugs'
import { InteractionDrugPicker } from './interaction-drug-picker'
import { InteractionPrintSheet } from './interaction-print-sheet'
import { InteractionResultPanel } from './interaction-result-panel'

export function InteractionLookup() {
  const { data: drugPage } = useDrugs({
    page: 1,
    pageSize: 200,
    statuses: ['active'],
  })
  const drugs = drugPage?.items ?? []
  const analysis = useDrugAnalysis()

  const [selectedIds, setSelectedIds] = useState<string[]>([])
  // Mô tả bệnh nhân CỤC BỘ của trang này: dữ liệu sức khoẻ, mất khi rời trang,
  // không lưu ở đâu (không store, không localStorage).
  const [patientText, setPatientText] = useState('')

  // Giữ thứ tự người dùng chọn; thuốc chưa tải xong thì bỏ qua ở bước render.
  const selected = selectedIds.flatMap((id) => {
    const drug = drugs.find((d) => d.id === id)
    return drug ? [drug] : []
  })

  // Đổi danh sách thuốc/mô tả thì kết quả cũ không còn đúng.
  const touch = () => analysis.reset()

  const submit = () => {
    const text = patientText.trim()
    analysis.mutate({
      drugIds: selectedIds,
      patientText: text || undefined,
    })
  }

  return (
    <>
      {/* Không dùng items-start: hai cột kéo bằng nhau để đáy thẳng hàng; thẻ
          bên trái tự sticky trong cột của nó khi báo cáo dài. */}
      <div className='grid gap-4 lg:grid-cols-[minmax(380px,2fr)_3fr]'>
        <div>
          <InteractionDrugPicker
            drugs={drugs}
            selected={selected}
            onAdd={(id) => {
              setSelectedIds((s) => [...s, id])
              touch()
            }}
            onRemove={(id) => {
              setSelectedIds((s) => s.filter((x) => x !== id))
              touch()
            }}
            onClearDrugs={() => {
              setSelectedIds([])
              touch()
            }}
            patientText={patientText}
            onPatientTextChange={(text) => {
              setPatientText(text)
              touch()
            }}
            onSubmit={submit}
            isPending={analysis.isPending}
          />
        </div>

        <InteractionResultPanel
          result={analysis.data}
          isPending={analysis.isPending}
          isError={analysis.isError}
        />
      </div>

      {/* Bản in render qua portal dưới <body>; CSS in tự ẩn phần giao diện màn
          hình. Bản in KHÔNG chứa hồ sơ bệnh nhân (dữ liệu sức khoẻ). */}
      {analysis.data && (
        <InteractionPrintSheet
          drugNames={analysis.data.drugs.map((d) => d.drugName)}
          warnings={analysis.data.warnings}
          checkedAt={analysis.data.checkedAt}
        />
      )}
    </>
  )
}
