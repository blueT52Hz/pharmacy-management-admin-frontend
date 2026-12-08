import { z } from 'zod'

const SEVERITY_LABEL: Record<string, string> = {
  major: 'Nghiêm trọng',
  moderate: 'Trung bình',
  minor: 'Nhẹ',
  unknown: 'Chưa rõ mức độ',
}

/** Khớp `CustomerHealthProfile` của BE (công cụ xem_ho_so_khach). Chỉ khai các trường khung này dùng. */
const profileSchema = z.object({
  customerCode: z.string(),
  people: z.array(z.object({ forWhom: z.string() })),
  drugDrug: z.array(
    z.object({
      severity: z.string(),
      cartProducts: z.array(z.object({ name: z.string() })),
      pastProducts: z.array(z.object({ name: z.string(), lastBoughtAt: z.string() })),
      samePerson: z.enum(['match', 'unclear']),
    })
  ),
  drugDisease: z.array(z.object({ productName: z.string(), diseases: z.array(z.object({ name: z.string() })) })),
  notes: z.array(z.string()),
})

/**
 * Kết quả công cụ xem hồ sơ khách, hiện gọn để đối chiếu với câu trả lời: số người, các cặp tương tác giữa thuốc trong
 * giỏ và thuốc đã mua, số lưu ý thuốc - bệnh. Bệnh sử chi tiết xem ở tab Bệnh sử của khách (không lặp lại ở đây).
 */
export function AssistantCustomerHealthResult({ data }: { data: unknown }) {
  // Data sai dạng (BE đổi, dòng lịch sử cũ) thì bỏ khung, không làm vỡ tin nhắn.
  const parsed = profileSchema.safeParse(data)
  if (!parsed.success) return null
  const { customerCode, people, drugDrug, drugDisease, notes } = parsed.data
  const diseaseCount = drugDisease.reduce((sum, item) => sum + item.diseases.length, 0)

  return (
    <div className='space-y-1.5 rounded-md border p-3 text-xs'>
      <p className='font-medium'>
        {customerCode} - {people.length} người, {drugDrug.length} tương tác với thuốc đã mua, {diseaseCount} lưu ý thuốc - bệnh
      </p>
      {drugDrug.length > 0 && (
        <ul className='space-y-1'>
          {drugDrug.map((item, index) => (
            <li key={index}>
              <span className='font-medium'>{SEVERITY_LABEL[item.severity] ?? item.severity}:</span>{' '}
              {item.cartProducts.map((p) => p.name).join(', ')} + {item.pastProducts.map((p) => `${p.name} (mua ${p.lastBoughtAt})`).join(', ')}
              <span className='text-muted-foreground'>
                {' '}
                - {item.samePerson === 'match' ? 'cùng người' : 'chưa rõ cùng người'}
              </span>
            </li>
          ))}
        </ul>
      )}
      {notes.map((note) => (
        <p key={note} className='text-muted-foreground'>{note}</p>
      ))}
    </div>
  )
}
