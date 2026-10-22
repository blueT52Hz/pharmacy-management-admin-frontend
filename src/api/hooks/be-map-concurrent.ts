/**
 * `items.map(fn)` bất đồng bộ với tối đa `limit` lời gọi chạy cùng lúc (BE/máy yếu không chịu nổi N request song song).
 * Giữ đúng thứ tự kết quả theo `items`; một lời gọi lỗi → cả hàm reject (các lời gọi đang chạy vẫn xong nhưng bị bỏ).
 */
export async function mapConcurrent<T, R>(items: T[], limit: number, fn: (t: T) => Promise<R>): Promise<R[]> {
  const out = new Array<R>(items.length)
  let next = 0
  const worker = async () => {
    while (next < items.length) {
      const i = next++
      out[i] = await fn(items[i])
    }
  }
  await Promise.all(Array.from({ length: Math.min(Math.max(limit, 1), items.length) }, worker))
  return out
}
