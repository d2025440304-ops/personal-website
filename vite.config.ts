import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  // 关键配置：已绑定自定义域名 dbexy.me，站点 serve 在域名根路径。
  // 注意：若未来退回 github.io 子路径部署，需改回 '/personal-website/'
  base: '/',
})
