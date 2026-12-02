import { getTileSliceStyle, TILE_STRIP_COUNT } from './motion'
import './TiledImage.css'

type Props = {
  /** 图片来源 */
  src: string
  /** 背景定位，可传 CSS 变量表达式 */
  position?: string
  /** 背景尺寸：cover 用于满幅，contain 用于黑场作品 */
  size?: 'cover' | 'contain'
  /** 调用方附加的视觉类名 */
  className?: string
}

/**
 * 竖向五条拼贴图片
 * 每条切片仍绘制完整图像，依靠 clip-path 对齐成无缝整图；
 * 入场时按 90ms 间隔逐条从下方展开，形成建筑卷帘式的揭示。
 */
function TiledImage({ src, position = 'center center', size = 'cover', className = '' }: Props) {
  return (
    <div className={`tiled-image ${className}`} aria-hidden="true">
      {Array.from({ length: TILE_STRIP_COUNT }, (_, index) => (
        <span
          className="tiled-image__tile"
          key={index}
          style={getTileSliceStyle(index, TILE_STRIP_COUNT, src, position, size)}
        />
      ))}
    </div>
  )
}

export default TiledImage
