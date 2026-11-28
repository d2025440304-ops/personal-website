import './Contact.css'

// 年份是运行期不变的常量，提升到模块级只计算一次，
// 避免在渲染函数中调用非纯函数（React 要求渲染过程纯净）
const CURRENT_YEAR = new Date().getFullYear()

/**
 * 联系板块 + 页脚
 * 放联系方式链接，之后替换成真实的邮箱和社交账号
 */
function Contact() {
  return (
    <footer className="section contact" id="contact">
      <div className="container">
        <h2 className="section-title">联系我</h2>
        <p className="contact-intro">
          对学习、技术或合作感兴趣？欢迎通过以下方式找到我。
        </p>
        <ul className="contact-links">
          <li>
            <a
              href="https://github.com/d2025440304-ops"
              target="_blank"
              rel="noopener noreferrer"
              className="contact-link"
            >
              <span className="contact-key">GitHub</span>
              <span className="contact-value">@d2025440304-ops</span>
            </a>
          </li>
          <li>
            <a href="mailto:d2025440304@gmail.com" className="contact-link">
              <span className="contact-key">Email</span>
              <span className="contact-value">d2025440304@gmail.com</span>
            </a>
          </li>
        </ul>
        <p className="footer-copy">
          © {CURRENT_YEAR} Dai · Built with React + Vite ·
          Deployed on GitHub Pages
        </p>
      </div>
    </footer>
  )
}

export default Contact
