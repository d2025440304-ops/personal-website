import './Skills.css'

/**
 * 技能板块
 * 按"什么时候用的"分组，而不是按熟练度自评打星——
 * 星级没有客观标准，用过什么可以查。
 */

const groups = [
  {
    label: '写过',
    items: ['C', 'C++', 'TypeScript', 'Swift', 'HTML / CSS'],
  },
  {
    label: '用过',
    items: ['Git', 'Linux', 'GDB', 'CMake', 'Electron', 'React', 'SQLite'],
  },
  {
    label: '在学',
    items: ['数据结构与算法', '操作系统', '计算机网络'],
  },
]

function Skills() {
  return (
    <section className="section" id="skills">
      <div className="container">
        <h2 className="section-title" data-index="02">
          技能
        </h2>

        <div className="skills">
          {groups.map((g) => (
            <div className="skills__group" key={g.label}>
              <h3 className="skills__label">{g.label}</h3>
              <ul className="skills__items">
                {g.items.map((item) => (
                  <li key={item}>{item}</li>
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
