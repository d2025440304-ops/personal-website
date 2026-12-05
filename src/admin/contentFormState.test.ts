import { describe, expect, it } from 'vitest'
import { isSupportedImageFile, prepareContentForSave } from './contentFormState'

describe('contentFormState', () => {
  it('校验并整理全部 8 种内容类型的保存数据', () => {
    const hero = prepareContentForSave('hero', 'hero', {
      lines: ['第一行', ' ', '第二行'],
      lede: '导语',
      primaryLabel: '主按钮',
      secondaryLabel: '次按钮',
    })
    expect(hero.lines).toEqual(['第一行', '第二行'])

    const moment = prepareContentForSave('life_moment', 'sunset', {
      id: 'old',
      title: '日落',
      frameNo: '01A',
      date: '2026-12',
      location: '天桥',
      category: '光影',
      excerpt: '记录',
      exif: '35mm',
      accentTint: '1 2 3',
      image: '   ',
    })
    expect(moment.id).toBe('sunset')
    expect(moment).not.toHaveProperty('image')

    const rhythm = prepareContentForSave('life_rhythm', 'rhythm-1', {
      label: '常听',
      hueVar: '--hue-life',
      tags: ['标签 A', ''],
    })
    expect(rhythm.tags).toEqual(['标签 A'])

    const track = prepareContentForSave('study_track', 'os-track', {
      id: 'x',
      num: '01',
      title: '操作系统',
      status: '深入中',
      hueVar: '--hue-study',
      summary: '说明',
      topics: ['调度', ''],
    })
    expect(track.id).toBe('os-track')
    expect(track.topics).toEqual(['调度'])

    const note = prepareContentForSave('study_note', '  new-note ', {
      id: 'old-id',
      kind: '笔记',
      date: '2026-12',
      title: '标题',
      topic: '系统',
      summary: '摘要',
      takeaways: ['第一条', '   ', '第二条'],
    })
    expect(note.id).toBe('new-note')
    expect(note.takeaways).toEqual(['第一条', '第二条'])

    const essay = prepareContentForSave('thought_essay', 'essay-1', {
      id: 'x',
      num: '01',
      date: '2026-12',
      topic: '秩序',
      title: '标题',
      lead: '引子',
      paragraphs: ['段落 1', ''],
    })
    expect(essay.id).toBe('essay-1')
    expect(essay.paragraphs).toEqual(['段落 1'])

    const fragment = prepareContentForSave('thought_fragment', 'frag-1', {
      id: 'x',
      quote: '金句',
      context: '上下文',
      date: '2026-12',
    })
    expect(fragment.id).toBe('frag-1')

    const project = prepareContentForSave('tech_project', 'my-proj', {
      key: 'old-key',
      name: 'MyProj',
      what: '简介',
      detail: '细节',
      link: 'https://github.com/a/b',
      tech: ['Go', ''],
      layout: 'code',
      hue: 'var(--hue-ds)',
      demo: 'code-panel',
    })
    expect(project.key).toBe('my-proj')
    expect(project.tech).toEqual(['Go'])
  })

  it('拦截非法的项目截图配置、空列表与非法 slug', () => {
    expect(() => prepareContentForSave('thought_fragment', 'Bad_Slug', {
      quote: 'q',
      context: 'c',
      date: '2026-12',
    })).toThrow('slug 只能包含小写字母')

    expect(() => prepareContentForSave('study_note', 'valid-slug', {
      kind: '笔记',
      date: '2026-12',
      title: '标题',
      topic: '主题',
      summary: '摘要',
      takeaways: ['  '],
    })).toThrow('至少需要填写一条有效内容')

    expect(() => prepareContentForSave('tech_project', 'qt', {
      name: 'QT',
      what: 'w',
      detail: 'd',
      link: 'https://example.com',
      tech: ['Swift'],
      layout: 'center',
      hue: 'var(--hue-qt)',
      demo: 'quicktranslate',
    })).toThrow('需要配一张项目截图')

    expect(() => prepareContentForSave('tech_project', 'qt', {
      name: 'QT',
      what: 'w',
      detail: 'd',
      link: 'https://example.com',
      tech: ['Swift'],
      layout: 'center',
      hue: 'var(--hue-qt)',
      demo: 'quicktranslate',
      shot: { src: 'https://img/a.webp', alt: '截图', width: 100, height: 100 },
    })).toThrow('演示按钮文案')
  })

  it('校验图片文件格式（MIME 或扩展名）', () => {
    expect(isSupportedImageFile(new File(['x'], 'a.jpg', { type: 'image/jpeg' }))).toBe(true)
    expect(isSupportedImageFile(new File(['x'], 'a.webp', { type: '' }))).toBe(true)
    expect(isSupportedImageFile(new File(['x'], 'a.pdf', { type: 'application/pdf' }))).toBe(false)
  })
})
