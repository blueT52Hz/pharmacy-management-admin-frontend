/// <reference types="vitest/config" />
import path from 'path'
import { defineConfig, loadEnv } from 'vite'
import { configDefaults } from 'vitest/config'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { tanstackRouter } from '@tanstack/router-plugin/vite'
import { playwright } from '@vitest/browser-playwright'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_')

  return {
    server: {
      // Port cố định, tránh đụng 5173 và các port dev phổ biến; bận thì báo lỗi thay vì nhảy port.
      port: 5790,
      strictPort: true,
      proxy: {
        // Request mà MSW không chặn (domain trong VITE_REAL_DOMAINS) đi qua đây tới BE.
        // Cùng origin với FE nên cookie refresh httpOnly hoạt động, không vướng CORS.
        '/api': {
          target: env.VITE_BE_TARGET || 'http://localhost:3790',
          changeOrigin: true,
          // BE không đặt global prefix.
          rewrite: (p: string) => p.replace(/^\/api/, ''),
          // BE đặt cookie Path=/auth; trình duyệt thấy /api/auth nên phải đổi path,
          // nếu không cookie không được gửi kèm khi refresh.
          cookiePathRewrite: { '/auth': '/api/auth' },
        },
      },
    },
    plugins: [
      tanstackRouter({
        target: 'react',
        autoCodeSplitting: true,
      }),
      react(),
      tailwindcss(),
    ],
    // Test luôn chạy ở chế độ mock hoàn toàn (MSW): `.env` của máy dev có thể bật domain BE thật
    // (VITE_REAL_DOMAINS) — khi đó request trong test bị đẩy ra BE (tắt → 502) thay vì vào handler mock.
    ...(mode === 'test' ? { define: { 'import.meta.env.VITE_REAL_DOMAINS': JSON.stringify('') } } : {}),
    resolve: {
      alias: {
        '@': path.resolve(__dirname, './src'),
      },
    },
    test: {
      silent: 'passed-only',
      unstubEnvs: true,
      setupFiles: ['./src/test-setup.ts'],
      coverage: {
        // include: ['src/**/*.{js,jsx,ts,tsx}'], // Uncomment to expand the report to all src/**/* so untested modules appear as 0% coverage.
        exclude: [
          'src/components/ui/**',
          'src/assets/**',
          'src/tanstack-table.d.ts',
          'src/routeTree.gen.ts',
          'src/test-utils/**',
          'src/routes/**',
        ],
      },
      // Hai project: mặc định (múi giờ máy) và `tz` (máy ở New York) — chỉ chạy `*.tz.test.ts` để chứng minh
      // FE luôn hiển thị giờ VN dù máy khác múi. File .tz chỉ chạy ở project `tz`.
      projects: [
        {
          extends: true,
          test: {
            name: 'default',
            exclude: [...configDefaults.exclude, '**/*.tz.test.{ts,tsx}'],
            browser: {
              enabled: true,
              provider: playwright(),
              instances: [{ browser: 'chromium' }],
            },
          },
        },
        {
          extends: true,
          test: {
            name: 'tz',
            include: ['src/**/*.tz.test.{ts,tsx}'],
            browser: {
              enabled: true,
              provider: playwright({ contextOptions: { timezoneId: 'America/New_York' } }),
              instances: [{ browser: 'chromium' }],
            },
          },
        },
      ],
    },
  }
})
