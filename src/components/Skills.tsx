import './Skills.css'

/**
 * 技能板块
 * 按类别分组的标签云，每项技能一个标签，便于以后增删
 */

// 技能数据：结构化存储，渲染与数据分离——以后只改这个数组
const skillGroups = [
  {
    category: '语言',
    items: ['C', 'C++', 'TypeScript'],
  },
  {
    category: '计算机基础',
    items: ['数据结构', '算法', '操作系统（学习中）', '计算机网络（学习中）'],
  },
  {
    category: '工具链',
    items: ['Git', 'Linux', 'GDB'],
  },
  {
    category: '后端方向',
    items: ['待补充：框架 / 数据库 / 中间件'],
  },
]

function Skills() {
  return (
    <section className="section" id="skills">
      <div className="container">
        <h2 className="section-title">技能树</h2>
        <div className="skills-groups">
          {skillGroups.map((group) => (
            <div className="skill-group" key={group.category}>
              <h3 className="skill-category">{group.category}</h3>
              <ul className="skill-tags">
                {group.items.map((item) => (
                  <li className="skill-tag" key={item}>
                    {item}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}

export default Skills
