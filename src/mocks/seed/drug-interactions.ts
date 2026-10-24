import type { InteractionSeverity } from '@/api/contract'

export interface InteractionPair {
  id: string
  /** Hoạt chất đã chuẩn hoá (lowercase, bỏ dấu). */
  a: string
  b: string
  severity: InteractionSeverity
  description: string
  recommendation: string
  reference: string
}

/**
 * Các cặp có cả hai hoạt chất trong seed 24 thuốc — demo được ngay:
 *   azithromycin × atorvastatin  (d-007 × d-019)
 *   ibuprofen × losartan         (d-004 × d-018)
 *   ibuprofen × amlodipin        (d-004 × d-017)
 *   omeprazole × azithromycin    (d-012 × d-007)
 */
export const seedInteractionPairs = (): InteractionPair[] => [
  {
    id: 'ix-001', a: 'azithromycin', b: 'atorvastatin', severity: 'major',
    description:
      'Kháng sinh macrolid ức chế chuyển hoá statin, làm tăng nồng độ atorvastatin trong máu, tăng nguy cơ tiêu cơ vân cấp.',
    recommendation:
      'Tạm ngừng atorvastatin trong thời gian dùng azithromycin, hoặc đổi sang kháng sinh nhóm khác. Cần có ý kiến bác sĩ.',
    reference: 'Dược thư Quốc gia Việt Nam 2022, chuyên luận Atorvastatin',
  },
  {
    id: 'ix-002', a: 'ibuprofen', b: 'losartan', severity: 'moderate',
    description:
      'NSAID làm giảm tác dụng hạ huyết áp của thuốc chẹn thụ thể angiotensin và tăng nguy cơ suy giảm chức năng thận, nhất là ở người cao tuổi hoặc mất nước.',
    recommendation:
      'Hạn chế dùng đồng thời. Nếu buộc phải dùng, theo dõi huyết áp và chức năng thận; cân nhắc paracetamol thay cho NSAID.',
    reference: 'Dược thư Quốc gia Việt Nam 2022, chuyên luận Losartan',
  },
  {
    id: 'ix-003', a: 'ibuprofen', b: 'amlodipin', severity: 'moderate',
    description:
      'NSAID giữ natri và nước, làm giảm hiệu quả hạ huyết áp của thuốc chẹn kênh calci.',
    recommendation:
      'Theo dõi huyết áp khi dùng đồng thời. Ưu tiên paracetamol nếu chỉ cần giảm đau hạ sốt.',
    reference: 'Dược thư Quốc gia Việt Nam 2022, chuyên luận Amlodipin',
  },
  {
    id: 'ix-004', a: 'azithromycin', b: 'omeprazole', severity: 'minor',
    description:
      'Thuốc ức chế bơm proton có thể làm thay đổi hấp thu của azithromycin dạng uống.',
    recommendation: 'Uống cách nhau ít nhất 2 giờ.',
    reference: 'Tờ hướng dẫn sử dụng Azithromycin, Pymepharco',
  },
  {
    id: 'ix-005', a: 'ibuprofen', b: 'omeprazole', severity: 'minor',
    description:
      'Phối hợp thường được dùng có chủ đích để bảo vệ dạ dày khi dùng NSAID dài ngày, không phải tương tác có hại.',
    recommendation:
      'Không cần can thiệp. Ghi nhận để dược sĩ biết đây là phối hợp hợp lý.',
    reference: 'Dược thư Quốc gia Việt Nam 2022, chuyên luận Omeprazole',
  },
  {
    id: 'ix-006', a: 'codein', b: 'terpin hydrat', severity: 'minor',
    description:
      'Phối hợp cố định trong cùng chế phẩm trị ho, không phải tương tác ngoài ý muốn.',
    recommendation: 'Không cần can thiệp.',
    reference: 'Tờ hướng dẫn sử dụng Terpin Codein, Dược Hậu Giang',
  },
  // Các cặp quan trọng nhưng chỉ có MỘT hoạt chất trong seed — vẫn giữ vì
  // nhà thuốc thật sẽ có cả hai, và chúng là cặp kinh điển phải biết.
  {
    id: 'ix-007', a: 'warfarin', b: 'aspirin', severity: 'major',
    description:
      'Cả hai đều làm giảm khả năng đông máu, dùng cùng làm tăng mạnh nguy cơ xuất huyết tiêu hoá và nội sọ.',
    recommendation:
      'Không tự ý bán cùng nhau. Phải có chỉ định và theo dõi INR của bác sĩ.',
    reference: 'Dược thư Quốc gia Việt Nam 2022, chuyên luận Warfarin',
  },
  {
    id: 'ix-008', a: 'warfarin', b: 'ibuprofen', severity: 'major',
    description:
      'NSAID làm tăng tác dụng chống đông của warfarin và gây loét tiêu hoá, cộng hưởng nguy cơ xuất huyết.',
    recommendation: 'Tránh phối hợp. Dùng paracetamol để giảm đau thay thế.',
    reference: 'Dược thư Quốc gia Việt Nam 2022, chuyên luận Warfarin',
  },
  {
    id: 'ix-009', a: 'metformin', b: 'furosemid', severity: 'moderate',
    description:
      'Thuốc lợi tiểu có thể làm tăng nguy cơ nhiễm toan lactic khi dùng với metformin, nhất là khi mất nước.',
    recommendation: 'Theo dõi chức năng thận và dấu hiệu mất nước.',
    reference: 'Dược thư Quốc gia Việt Nam 2022, chuyên luận Metformin',
  },
  {
    id: 'ix-010', a: 'paracetamol', b: 'warfarin', severity: 'moderate',
    description:
      'Dùng paracetamol liều cao kéo dài có thể làm tăng tác dụng chống đông của warfarin.',
    recommendation:
      'Dùng liều thấp nhất có hiệu quả, không quá vài ngày. Nếu cần dài hơn, theo dõi INR.',
    reference: 'Dược thư Quốc gia Việt Nam 2022, chuyên luận Paracetamol',
  },
  // Cặp có cả hai hoạt chất trong seed BE (SP0002 × SP0005) — để còn demo khi danh mục lấy từ BE (đợt 3).
  {
    id: 'ix-011', a: 'amoxicillin', b: 'tetracycline', severity: 'moderate',
    description:
      'Tetracyclin kìm khuẩn có thể làm giảm tác dụng diệt khuẩn của amoxicillin (penicilin cần vi khuẩn đang phân chia).',
    recommendation:
      'Tránh phối hợp hai kháng sinh này. Nếu cần điều trị phối hợp, hỏi ý kiến bác sĩ để chọn kháng sinh phù hợp.',
    reference: 'Dược thư Quốc gia Việt Nam 2022, chuyên luận Amoxicilin',
  },
]
