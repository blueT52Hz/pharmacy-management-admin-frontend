import { z } from 'zod'

/** Khớp `HoSoKhachChoAi` của BE (công cụ xem_ho_so_khach, tên trường tiếng Việt). Chỉ khai các trường khung này dùng. */
const profileSchema = z.object({
  maKhach: z.string(),
  nguoi: z.array(z.object({ muaCho: z.string() })),
  tuongTacVoiThuocDaMua: z.array(
    z.object({
      mucDo: z.string(),
      thuocTrongGio: z.array(z.object({ ten: z.string() })),
      thuocDaMua: z.array(z.object({ ten: z.string(), muaLanCuoi: z.string() })),
      cungNguoi: z.string(),
    })
  ),
  luuYThuocBenh: z.array(z.object({ tenThuoc: z.string(), benh: z.array(z.object({ ten: z.string() })) })),
  ghiChu: z.array(z.string()),
})

/**
 * Kết quả công cụ xem hồ sơ khách, hiện gọn để đối chiếu với câu trả lời: số người, các cặp tương tác giữa thuốc trong
 * giỏ và thuốc đã mua, số lưu ý thuốc - bệnh. Bệnh sử chi tiết xem ở tab Bệnh sử của khách (không lặp lại ở đây).
 */
export function AssistantCustomerHealthResult({ data }: { data: unknown }) {
  // Data sai dạng (BE đổi, dòng lịch sử cũ) thì bỏ khung, không làm vỡ tin nhắn.
  const parsed = profileSchema.safeParse(data)
  if (!parsed.success) return null
  const { maKhach, nguoi, tuongTacVoiThuocDaMua, luuYThuocBenh, ghiChu } = parsed.data
  const diseaseCount = luuYThuocBenh.reduce((sum, item) => sum + item.benh.length, 0)

  return (
    <div className='space-y-1.5 rounded-md border p-3 text-xs'>
      <p className='font-medium'>
        {maKhach} - {nguoi.length} người, {tuongTacVoiThuocDaMua.length} tương tác với thuốc đã mua, {diseaseCount} lưu ý thuốc - bệnh
      </p>
      {tuongTacVoiThuocDaMua.length > 0 && (
        <ul className='space-y-1'>
          {tuongTacVoiThuocDaMua.map((item, index) => (
            <li key={index}>
              <span className='font-medium'>{item.mucDo.charAt(0).toUpperCase() + item.mucDo.slice(1)}:</span>{' '}
              {item.thuocTrongGio.map((p) => p.ten).join(', ')} + {item.thuocDaMua.map((p) => `${p.ten} (mua ${p.muaLanCuoi})`).join(', ')}
              <span className='text-muted-foreground'> - {item.cungNguoi}</span>
            </li>
          ))}
        </ul>
      )}
      {ghiChu.map((note) => (
        <p key={note} className='text-muted-foreground'>{note}</p>
      ))}
    </div>
  )
}
