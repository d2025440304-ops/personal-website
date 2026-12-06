import react from '@vitejs/plugin-react'
import { readFile, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import type { Plugin } from 'vite'
import { configDefaults, defineConfig } from 'vitest/config'
import { injectContentSecurityPolicy } from './config/csp.ts'

/**
 * GitHub Pages 不能下发响应头，CSP 只能写进产物里的 meta。
 * 只作用于 build：开发服务器需要 Vite 的内联 HMR 脚本，加了策略反而起不来。
 * 放在 closeBundle 里改 dist/index.html，避免和 Vite 自己的 HTML 处理顺序打架。
 */
function contentSecurityPolicyMeta(): Plugin {
  let root = process.cwd()
  let outDir = 'dist'
  let apiBaseUrl: string | undefined
  return {
    name: 'csp-meta',
    apply: 'build',
    configResolved(config) {
      root = config.root
      outDir = config.build.outDir
      apiBaseUrl = config.env.VITE_API_BASE_URL ?? process.env.VITE_API_BASE_URL
    },
    async closeBundle() {
      const indexPath = resolve(root, outDir, 'index.html')
      const html = await readFile(indexPath, 'utf8')
      const patched = injectContentSecurityPolicy(html, apiBaseUrl)
      if (patched !== html) await writeFile(indexPath, patched)
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), contentSecurityPolicyMeta()],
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
    // 首屏区块门的降级挖矿、后台画布的多次交互都按真实时间片推进；
    // 整套用例并行跑（jsdom 环境本身很重）且带 --coverage 插桩时，单例耗时会放大数倍。
    // 5s 默认值会在这类高负载下假失败，20s 只影响真正失败时的等待时间。
    testTimeout: 20_000,
    hookTimeout: 20_000,
    coverage: {
      provider: 'v8',
      reporter: ['text', 'html', 'lcov'],
      include: ['src/**/*.{ts,tsx}'],
      exclude: ['src/main.tsx', 'src/test/**'],
      // 门槛取实测基线向下留 1~2 个点：定太高会因为无关重构频繁误报，定太低则形同虚设。
      // 实测（语句/分支/函数/行）86.23 / 76.95 / 90.22 / 88.35；
      // 残余盲区集中在 jsdom 画不出来的 Canvas 绘制与真实浏览器运镜，属已知可接受范围。
      thresholds: {
        statements: 85,
        branches: 75,
        functions: 89,
        lines: 87,
        // API client 与纯逻辑模块是"错了整页就白屏"的地方，单独卡硬下限；
        // 新增文件如果一行测试都没写，这里会直接把门禁顶红。
        'src/api/**': { statements: 85, branches: 85, functions: 95, lines: 90 },
        'src/components/{chain,network,sha256,clipboard}.ts': {
          statements: 100,
          branches: 90,
          functions: 100,
          lines: 100,
        },
      },
    },
  },
})
