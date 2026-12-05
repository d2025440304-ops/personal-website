import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import { createRequire } from 'node:module'
import os from 'node:os'
import path from 'node:path'

/**
 * 把当前 src/data 里的静态内容导出成 Go 后端 seed。
 * 这是静态站点阶段的兜底数据 → 数据库初始内容的一次性桥梁；
 * 在后台编辑能力完成前，也能用它检查两边有没有漂移。
 */

const root = process.cwd()
const require = createRequire(import.meta.url)
const dataFiles = [
  'src/data/channels.ts',
  'src/data/life.ts',
  'src/data/study.ts',
  'src/data/thoughts.ts',
  'src/data/projects.ts',
  'src/data/tech.ts',
]

function compileDataModules() {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'personal-content-seed-'))
  try {
    execFileSync(
      path.join(root, 'node_modules/.bin/tsc'),
      [
        '--ignoreConfig',
        ...dataFiles,
        '--target',
        'es2022',
        '--module',
        'commonjs',
        '--outDir',
        tmp,
        '--skipLibCheck',
        '--esModuleInterop',
      ],
      { cwd: root, stdio: 'pipe' },
    )
    return {
      cleanup: () => fs.rmSync(tmp, { recursive: true, force: true }),
      load(name) {
        return require(path.join(tmp, `${name}.js`))
      },
    }
  } catch (error) {
    fs.rmSync(tmp, { recursive: true, force: true })
    throw error
  }
}

const compiled = compileDataModules()
try {
  const life = compiled.load('life')
  const study = compiled.load('study')
  const thoughts = compiled.load('thoughts')
  const projects = compiled.load('projects')
  const tech = compiled.load('tech')

  const items = []

  function add(channel, type, slug, sortOrder, data, id = `${channel}-${type}-${slug}`) {
    items.push({
      id,
      channel,
      type,
      slug,
      status: 'published',
      sortOrder,
      data,
    })
  }

  function addHero(channel, hero) {
    add(channel, 'hero', 'hero', 0, hero, `${channel}-hero`)
  }

  addHero('life', life.LIFE_HERO)
  life.LIFE_MOMENTS.forEach((moment, index) => {
    add('life', 'life_moment', moment.id, index + 1, moment)
  })
  life.LIFE_RHYTHM.forEach((group, index) => {
    add('life', 'life_rhythm', `rhythm-${index + 1}`, index + 1, group)
  })

  addHero('study', study.STUDY_HERO)
  study.STUDY_TRACKS.forEach((track, index) => {
    add('study', 'study_track', track.id, index + 1, track)
  })
  study.STUDY_NOTES.forEach((note, index) => {
    add('study', 'study_note', note.id, index + 1, note)
  })

  addHero('thoughts', thoughts.THOUGHTS_HERO)
  thoughts.THOUGHTS_ESSAYS.forEach((essay, index) => {
    add('thoughts', 'thought_essay', essay.id, index + 1, essay)
  })
  thoughts.THOUGHTS_FRAGMENTS.forEach((fragment, index) => {
    add('thoughts', 'thought_fragment', fragment.id, index + 1, fragment)
  })

  addHero('tech', tech.TECH_HERO)
  add('tech', 'tech_about', 'about', 1, tech.TECH_ABOUT, 'tech-about')
  add('tech', 'site_settings', 'settings', 1, tech.SITE_SETTINGS, 'tech-settings')
  projects.PROJECTS.forEach((project, index) => {
    add('tech', 'tech_project', project.key, index + 1, project)
  })

  const output = { items }
  const target = path.join(root, 'server/internal/store/seeds/content.seed.json')
  fs.mkdirSync(path.dirname(target), { recursive: true })
  fs.writeFileSync(target, `${JSON.stringify(output, null, 2)}\n`)
  console.log(`exported ${items.length} content items to ${path.relative(root, target)}`)
} finally {
  compiled.cleanup()
}
