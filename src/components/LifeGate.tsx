import { LIFE_GATE_FRAMES } from '../data/life'
import ChannelGate, { type ChannelGateSlide } from './ChannelGate'

const slides: ChannelGateSlide[] = LIFE_GATE_FRAMES.map((frame) => ({
  id: frame.frameNo,
  label: frame.frameNo,
  eyebrow: `${frame.date} · ${frame.place}`,
  title: frame.title,
  detail: frame.exposure,
}))

type Props = {
  onLift: () => void
  onDone: () => void
  onBackToPortal: () => void
}

function LifeGate({ onLift, onDone, onBackToPortal }: Props) {
  return (
    <ChannelGate
      dialogLabel="生活开场：暗室胶片曝光"
      entryLabel="进入生活"
      channelLabel="生活"
      channelIndex="01"
      chipsLabel="切换底片帧"
      slides={slides}
      image="/images/rooftop.webp"
      imageAlt="一位人物坐在城市建筑外沿，远处是蓝天与云"
      onLift={onLift}
      onDone={onDone}
      onBackToPortal={onBackToPortal}
    />
  )
}

export default LifeGate
