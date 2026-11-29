import type { PageTour } from '@/features/guided-tour'

// Tour trang Phân tích thuốc (tương tác thuốc), xếp theo thứ tự nhìn từ trên xuống. Nhãn giao diện trích đúng như trong code.
export const pageTours: PageTour[] = [
  {
    routeIds: ['/_authenticated/drug-interactions/'],
    title: 'Phân tích thuốc',
    steps: [
      {
        target: 'drug-interactions-header',
        title: 'Phân tích thuốc',
        content:
          'Trang này dùng để đối chiếu một hoặc nhiều thuốc với mô tả bệnh nhân: tương tác, trùng hoạt chất, chống chỉ định, dị ứng. Kết quả chỉ để tham khảo, dược sĩ chịu trách nhiệm quyết định cuối cùng.',
      },
      {
        target: 'drug-interactions-drugs',
        title: 'Thuốc cần phân tích',
        content:
          'Dùng ô chọn thuốc để thêm từng thuốc vào danh sách, mỗi thuốc có nút thùng rác để bỏ ra. Khi đã có từ hai thuốc trở lên sẽ có nút "Bỏ hết" ở đầu khối.',
        placement: 'right',
      },
      {
        target: 'drug-interactions-patient',
        title: 'Mô tả bệnh nhân',
        content:
          'Mô tả không bắt buộc, ngăn các ý bằng dấu phẩy, ví dụ giới tính, tuổi, đang có thai, dị ứng, bệnh nền. Nội dung chỉ dùng cho lần phân tích này, không được lưu lại.',
        placement: 'right',
      },
      {
        target: 'drug-interactions-submit',
        title: 'Phân tích',
        content: 'Chọn ít nhất một thuốc rồi bấm "Phân tích" để chạy đối chiếu. Nút bị khoá khi chưa chọn thuốc nào.',
        placement: 'top',
      },
      {
        target: 'drug-interactions-result',
        title: 'Kết quả phân tích',
        content:
          'Báo cáo hiện ở đây sau khi phân tích. Có nút "In kết quả" để in báo cáo, bản in không chứa mô tả bệnh nhân.',
        placement: 'left',
      },
    ],
  },
]
