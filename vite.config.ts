import react from '@vitejs/plugin-react'
import { configDefaults, defineConfig } from 'vitest/config'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  // 关键配置：已绑定自定义域名 dbexy.me，站点 serve 在域名根路径。
  // 注意：若未来退回 github.io 子路径部署，需改回 '/personal-website/'
  base: '/',
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    // e2e/ 是 Playwright 的地盘（真实浏览器，由 playwright.config.ts 驱动），vitest 不收
    exclude: [...configDefaults.exclude, 'e2e/**'],
    // 组件测试不关心样式断言，跳过 CSS 解析加快速度
    css: false,
    coverage: {
      provider: 'v8',
      reporter: ['text', 'html', 'lcov'],
      include: ['src/**/*.{ts,tsx}'],
      exclude: ['src/main.tsx', 'src/test/**'],
      // 门槛取实测基线（见各仓库 README/AGENTS）留出余量：
      // jsdom 盲区（Canvas 绘制、真实浏览器运镜）拖低了均分，属已知可接受范围
      thresholds: {
        statements: 70,
        branches: 62,
        functions: 84,
        lines: 70,
      },
    },
  },
})
