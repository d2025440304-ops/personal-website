import './Projects.css'

/**
 * 项目板块
 * 卡片网格展示项目经历，数据与渲染分离——新增项目只需往数组里加一项
 */

// 项目数据：占位内容，之后替换成真实项目
const projects = [
  {
    name: '你的第一个项目',
    description:
      '用一两句话说清楚这个项目解决了什么问题。好的项目描述聚焦价值而非技术堆砌。',
    tech: ['C++', 'CMake'],
    link: '',
  },
  {
    name: '你的第二个项目',
    description:
      '项目卡片会显示名称、描述、技术栈标签。有 GitHub 链接或演示地址时会出现链接按钮。',
    tech: ['Linux', '网络编程'],
    link: '',
  },
  {
    name: '持续更新中',
    description:
      '这个网站本身也是你的项目之一——随着学习深入，把做过的练习和小工具都放上来。',
    tech: ['React', 'Vite'],
    link: 'https://github.com/d2025440304-ops/personal-website',
  },
]

function Projects() {
  return (
    <section className="section" id="projects">
      <div className="container">
        <h2 className="section-title">项目</h2>
        <div className="projects-grid">
          {projects.map((project) => (
            <article className="project-card" key={project.name}>
              <h3 className="project-name">{project.name}</h3>
              <p className="project-description">{project.description}</p>
              <ul className="project-tech">
                {project.tech.map((t) => (
                  <li key={t}>{t}</li>
                ))}
              </ul>
              {project.link && (
                <a
                  className="project-link"
                  href={project.link}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  查看源码 →
                </a>
              )}
            </article>
          ))}
        </div>
      </div>
    </section>
  )
}

export default Projects
