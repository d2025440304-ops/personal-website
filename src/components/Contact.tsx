import './Contact.css'

// 年份在模块级算一次，渲染过程保持纯净
const CURRENT_YEAR = new Date().getFullYear()

/**
 * 联系板块 + 页脚
 * 只放真实存在的两个入口：GitHub 与邮箱。
 */
function Contact() {
  return (
    <footer className="section contact" id="contact">
      <div className="container">
        <h2 className="section-title" data-index="04">
          联系
        </h2>

        <p className="contact__lede">想聊技术、看代码，或者只是打个招呼，都可以。</p>

        <ul className="contact__links">
          <li>
            <a
              className="contact__link"
              href="https://github.com/d2025440304-ops"
              target="_blank"
              rel="noopener noreferrer"
            >
              <span className="contact__key">GitHub</span>
              <span className="contact__value">@d2025440304-ops</span>
            </a>
          </li>
          <li>
            <a className="contact__link" href="mailto:d2025440304@gmail.com">
              <span className="contact__key">邮箱</span>
              <span className="contact__value">d2025440304@gmail.com</span>
            </a>
          </li>
        </ul>

        <p className="contact__copy">
          © {CURRENT_YEAR} Dai · 用 React + Vite 构建 · GitHub Pages 部署
        </p>
      </div>
    </footer>
  )
}

export default Contact
