import { describe, expect, it } from 'vitest'
import { prepareContentForSave } from './contentFormState'

describe('contentFormState', () => {
  it('保存时自动把 id 与 key 同步为 slug，并清理空白列表项', () => {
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

  it('缺少必填字段或非法 slug 时抛出中文校验错误', () => {
    expect(() => prepareContentForSave('thought_fragment', 'Bad_Slug', {
      quote: 'q',
      context: 'c',
      date: '2026-12',
    })).toThrow('slug 只能包含小写字母')

    expect(() => prepareContentForSave('thought_fragment', 'valid-slug', {
      quote: '   ',
      context: 'c',
      date: '2026-12',
    })).toThrow('「句摘正文」不能为空')
  })
})
