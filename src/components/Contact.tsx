import './Contact.css'

// 年份在模块级算一次，渲染过程保持纯净
const CURRENT_YEAR = new Date().getFullYear()

const EMAIL = 'd2025440304@gmail.com'

/**
 * 联系板块 + 页脚
 * 只放真实存在的两个入口：邮箱用宋体大字收尾，GitHub 跟在下面。
 */
function Contact() {
  return (
    <footer className="chapter contact" id="contact">
      <div className="container chapter__grid">
        <h2 className="chapter__title text-sheen">联系</h2>

        <div>
          <p className="contact__lede">想聊技术、看代码，或者只是打个招呼，写邮件最快。</p>

          <a className="contact__email" href={`mailto:${EMAIL}`}>
            <span className="text-sheen">{EMAIL}</span>
          </a>

          <p className="contact__github">
            GitHub：
            <a
              className="link"
              href="https://github.com/d2025440304-ops"
              target="_blank"
              rel="noopener noreferrer"
            >
              @d2025440304-ops
            </a>
          </p>
        </div>
      </div>

      <div className="container">
        <p className="contact__copy">
          © {CURRENT_YEAR} Dai。用 React 和 Vite 构建，部署在 GitHub Pages。
        </p>
      </div>
    </footer>
  )
}

export default Contact
