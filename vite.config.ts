import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  // 关键配置：已绑定自定义域名 dbexy.me，站点 serve 在域名根路径。
  // 注意：若未来退回 github.io 子路径部署，需改回 '/personal-website/'
  base: '/',
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    // 组件测试不关心样式断言，跳过 CSS 解析加快速度
    css: false,
  },
})
