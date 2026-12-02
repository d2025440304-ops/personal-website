import { THOUGHTS_FRAGMENTS } from '../data/thoughts'
import ChannelGate, { type ChannelGateSlide } from './ChannelGate'

const slides: ChannelGateSlide[] = THOUGHTS_FRAGMENTS.slice(0, 4).map((fragment, index) => ({
  id: fragment.id,
  label: `0${index + 1}`,
  eyebrow: `${fragment.date} · ${fragment.context}`,
  title: fragment.quote,
  detail: fragment.context,
}))

type Props = {
  onLift: () => void
  onDone: () => void
  onBackToPortal: () => void
}

function ThoughtsGate({ onLift, onDone, onBackToPortal }: Props) {
  return (
    <ChannelGate
      dialogLabel="感悟开场：光波涟漪凝聚"
      entryLabel="进入感悟"
      channelLabel="感悟"
      channelIndex="04"
      chipsLabel="切换短札"
      slides={slides}
      image="/images/stage.webp"
      imageAlt="黑白现场照片，一名表演者站在人群前"
      onLift={onLift}
      onDone={onDone}
      onBackToPortal={onBackToPortal}
    />
  )
}

export default ThoughtsGate
