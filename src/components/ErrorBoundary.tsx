import { Component, type ReactNode } from 'react'

/**
 * 渲染错误边界
 *
 * 整个站点是纯客户端渲染：任何组件在渲染期抛错，React 都会把整棵树卸载，
 * 访客看到的是一片纯色空白，连"哪里坏了"都看不出来。门扉动画、Canvas、频道数据
 * 都直接决定首屏能不能画出来，所以这里兜住最后一层，至少给出一句人话 + 一个出口。
 *
 * 只捕获渲染期错误（不含事件回调与异步代码），这正是想要的边界：
 * 交互里的异常已经有各自的 try/catch，渲染期的异常没有别的机会被看见。
 */

type Props = { children: ReactNode }
type State = { failed: boolean; message: string }

class ErrorBoundary extends Component<Props, State> {
  state: State = { failed: false, message: '' }

  static getDerivedStateFromError(error: unknown): State {
    const message = error instanceof Error ? error.message : String(error)
    return { failed: true, message }
  }

  /** 清掉入场记账，重新从门扉开始；存储不可用时直接重载 */
  private resetAndReload = () => {
    try {
      sessionStorage.removeItem('dai.entered')
    } catch {
      // 隐私模式禁用存储：忽略，照样重载
    }
    window.location.reload()
  }

  render() {
    if (!this.state.failed) return this.props.children

    return (
      <main className="crash" role="alert">
        <div className="container crash__inner">
          <p className="crash__code">render interrupted</p>
          <h1 className="crash__title">这个页面没能画出来</h1>
          <p className="crash__text">
            组件在渲染时抛错了，已经被拦在这里，所以没有变成一整屏空白。
            先重新加载试试；如果反复出现，说明是内容或代码本身的问题。
          </p>
          <p className="crash__detail">{this.state.message}</p>
          <div className="crash__actions">
            <button type="button" className="btn btn--solid" onClick={() => window.location.reload()}>
              重新加载
            </button>
            <button type="button" className="btn btn--ghost" onClick={this.resetAndReload}>
              回到门扉
            </button>
          </div>
        </div>
      </main>
    )
  }
}

export default ErrorBoundary
