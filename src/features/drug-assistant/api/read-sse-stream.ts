export interface RawSseEvent {
  event: string
  data: string
}

/**
 * Đọc body `text/event-stream` thành từng sự kiện. Viết tay vì `EventSource` chỉ hỗ trợ GET và không gửi
 * được header Authorization. Theo chuẩn SSE: các dòng `data:` nối bằng `\n`, dòng trống kết thúc một sự kiện,
 * dòng bắt đầu bằng `:` là chú thích (keep-alive).
 */
export async function* readSseStream(body: ReadableStream<Uint8Array>): AsyncGenerator<RawSseEvent> {
  const reader = body.getReader()
  // `stream: true`: ký tự tiếng Việt nhiều byte có thể bị cắt đôi giữa hai chunk.
  const decoder = new TextDecoder()
  let buffer = ''
  let event = 'message'
  let dataLines: string[] = []

  /** Xử lý một dòng; trả sự kiện khi gặp dòng trống kết thúc sự kiện. */
  const processLine = (line: string): RawSseEvent | null => {
    if (line === '') {
      const done = dataLines.length ? { event, data: dataLines.join('\n') } : null
      event = 'message'
      dataLines = []
      return done
    }
    if (line.startsWith(':')) return null
    const colon = line.indexOf(':')
    const field = colon === -1 ? line : line.slice(0, colon)
    const fieldValue = colon === -1 ? '' : line.slice(colon + 1).replace(/^ /, '')
    if (field === 'event') event = fieldValue
    else if (field === 'data') dataLines.push(fieldValue)
    return null
  }

  try {
    while (true) {
      const { value, done } = await reader.read()
      if (done) break
      let text = buffer + decoder.decode(value, { stream: true })
      // `\r` cuối chunk có thể là nửa đầu của `\r\n` — giữ lại, không thì bị đếm thành hai lần xuống dòng.
      const heldCr = text.endsWith('\r')
      if (heldCr) text = text.slice(0, -1)
      const lines = text.split(/\r\n|\r|\n/)
      // Dòng cuối có thể chưa nhận đủ — giữ lại chờ chunk sau.
      buffer = (lines.pop() ?? '') + (heldCr ? '\r' : '')

      for (const line of lines) {
        const sse = processLine(line)
        if (sse) yield sse
      }
    }
    // Server đóng stream mà thiếu dòng trống cuối: xả nốt phần còn lại.
    const rest = (buffer + decoder.decode()).replace(/\r$/, '')
    if (rest) processLine(rest)
    const last = processLine('')
    if (last) yield last
  } finally {
    reader.releaseLock()
  }
}
