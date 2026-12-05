import { describe, expect, it } from 'vitest'
import { bindMediaToContent, canBindMediaToType } from './mediaBinding'

const asset = { publicUrl: 'https://media.example/images/hash.webp', width: 1200, height: 800 }

describe('mediaBinding', () => {
  it('生活切片写入顶层 image 字段', () => {
    const input = { id: 'sunset', title: '测试' }
    const output = bindMediaToContent('life_moment', input, asset)
    expect(output.image).toBe(asset.publicUrl)
    expect(input).not.toHaveProperty('image')
  })

  it('项目写入 shot，并保留已有 alt', () => {
    const output = bindMediaToContent('tech_project', {
      key: 'demo',
      name: 'Demo',
      shot: { src: '/old.webp', alt: '已有替代文本', width: 1, height: 1 },
    }, asset)
    expect(output.shot).toEqual({ src: asset.publicUrl, alt: '已有替代文本', width: 1200, height: 800 })
  })

  it('支持给频道首屏绑定背景图、头像和白鸽过渡图', () => {
    expect(canBindMediaToType('hero')).toBe(true)
    const bgOut = bindMediaToContent('hero', { lines: ['a'], lede: 'b' }, asset, 'bgImage')
    expect(bgOut.bgImage).toBe(asset.publicUrl)
    const avatarOut = bindMediaToContent('hero', bgOut, asset, 'avatarImage')
    expect(avatarOut.avatarImage).toBe(asset.publicUrl)
    const dovesOut = bindMediaToContent('hero', avatarOut, asset, 'dovesImage')
    expect(dovesOut.dovesImage).toBe(asset.publicUrl)
  })

  it('不支持图片字段的类型会明确报错', () => {
    expect(canBindMediaToType('study_note')).toBe(false)
    expect(() => bindMediaToContent('study_note', {}, asset)).toThrow('没有受支持的图片字段')
  })
})
