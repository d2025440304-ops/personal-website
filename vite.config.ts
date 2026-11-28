import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  // 关键配置：GitHub Pages 项目页部署在子路径下，
  // 必须与仓库名一致，否则构建产物中的资源引用全部 404
  base: '/personal-website/',
})
