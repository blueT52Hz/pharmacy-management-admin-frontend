import type { AssistantSource } from './assistant-contract'

/**
 * Câu hỏi đáp soạn sẵn để xem giao diện câu trả lời. "Thuốc A" không có thật và nội dung chỉ là chỗ giữ chỗ:
 * bản mẫu không được đưa ra thông tin y khoa nào.
 */
export interface MockAnswer {
  question: string
  content: string
  sources?: AssistantSource[]
}

const SAMPLE_SOURCES: AssistantSource[] = [
  {
    id: 'sample-source',
    title: 'Tài liệu mẫu (không có thật)',
    section: 'Liều dùng',
    snippet: 'Đoạn trích minh hoạ vị trí hiển thị nguồn tham khảo.',
    score: null,
    metadata: {},
  },
]

export const CAPABILITY_ANSWER: MockAnswer = {
  question: 'Bạn giúp được gì cho tôi?',
  content: [
    'Chào bạn, mình là trợ lý thuốc (bản mẫu). Hiện bạn có thể:',
    '',
    '- **Tìm thuốc bằng câu tự nhiên**, ví dụ "thuốc dạng viên còn hàng dưới 50 nghìn"',
    '- **Thêm thuốc vào hoá đơn** ngay từ danh sách trong câu trả lời',
    '- **Xem lại và chat tiếp** các cuộc trò chuyện cũ',
    '',
    'Phần hỏi đáp kiến thức về thuốc chưa được nối, các câu trả lời đó chỉ là dữ liệu mẫu.',
  ].join('\n'),
}

export const SAMPLE_DOSE_ANSWER: MockAnswer = {
  question: 'Liều dùng của Thuốc A (ví dụ) cho người lớn?',
  content: [
    '**Dữ liệu mẫu** - "Thuốc A" không có thật, nội dung chỉ để xem cách trình bày.',
    '',
    '### Liều dùng cho người lớn',
    '',
    '- Liều thông thường: *(nội dung theo tờ hướng dẫn)* [1]',
    '- Khoảng cách giữa các lần dùng: *(nội dung theo tờ hướng dẫn)*',
    '- Liều tối đa trong ngày: *(nội dung theo tờ hướng dẫn)*',
    '',
    '### Cần hỏi khách trước khi bán',
    '',
    '1. Tiền sử dị ứng',
    '2. Bệnh nền và thuốc đang dùng',
    '3. Phụ nữ có thai hoặc đang cho con bú',
  ].join('\n'),
  sources: SAMPLE_SOURCES,
}

export const SAMPLE_FOLLOW_UP_ANSWER: MockAnswer = {
  question: 'Có cần uống sau ăn không?',
  content:
    '**Dữ liệu mẫu.** Với "Thuốc A", thời điểm uống: *(nội dung theo tờ hướng dẫn)* [1]. Hãy đối chiếu tờ hướng dẫn sử dụng trước khi dặn khách.',
  sources: SAMPLE_SOURCES,
}

export const MOCK_ANSWERS = [CAPABILITY_ANSWER, SAMPLE_DOSE_ANSWER, SAMPLE_FOLLOW_UP_ANSWER]

/** Lời chào (đã bỏ dấu) được trả bằng câu giới thiệu. */
export const GREETING_RE = /^(xin chao|chao( ban| em| anh| chi)?|hello|hi|alo)[\s!.?]*$/
