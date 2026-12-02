import { STUDY_GATE_GRAPH } from '../data/study'
import ChannelGate, { type ChannelGateSlide } from './ChannelGate'

const slides: ChannelGateSlide[] = STUDY_GATE_GRAPH.map((cluster) => ({
  id: cluster.id,
  label: cluster.label,
  eyebrow: cluster.sub,
  title: cluster.label,
  detail: cluster.nodes.join(' · '),
}))

type Props = {
  onLift: () => void
  onDone: () => void
  onBackToPortal: () => void
}

function StudyGate({ onLift, onDone, onBackToPortal }: Props) {
  return (
    <ChannelGate
      dialogLabel="学习开场：知识脉络点亮"
      entryLabel="进入学习"
      channelLabel="学习"
      channelIndex="02"
      chipsLabel="切换知识主线"
      slides={slides}
      image="/images/doves.webp"
      imageAlt="黑底上的两只白鸽"
      onLift={onLift}
      onDone={onDone}
      onBackToPortal={onBackToPortal}
    />
  )
}

export default StudyGate
