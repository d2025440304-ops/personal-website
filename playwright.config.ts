import { defineConfig, devices } from '@playwright/test'

/**
 * E2E：真实浏览器层测试。
 *   - functional / a11y：每次 CI 必跑（grep 反选 @visual）
 *   - @visual 视觉冒烟：基线跨平台渲染有差异，仅在显式开启时跑（E2E_VISUAL=1）
 * 服务由 `vite preview` 提供：先 npm run build 产物，再起 4173 端口。
 */

const isCI = Boolean(process.env.CI)
const baseURL = 'http://localhost:4173'

export default defineConfig({
  testDir: './e2e',
  timeout: 45_000,
  expect: { timeout: 10_000 },
  fullyParallel: false, // 开场挖矿是 CPU 密集的，逐个跑更稳
  workers: isCI ? 1 : 2,
  retries: isCI ? 1 : 0,
  reporter: isCI ? [['github'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    locale: 'zh-CN',
  },
  webServer: {
    command: 'npm run build && npm run preview -- --port 4173 --strictPort',
    url: baseURL,
    reuseExistingServer: !isCI,
    timeout: 180_000,
  },
  projects: [
    {
      name: 'chromium-desktop',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 800 } },
    },
  ],
})
