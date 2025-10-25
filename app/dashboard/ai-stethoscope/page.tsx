import dynamic from "next/dynamic"

const AIStethoscope = dynamic(() => import("@/components/ai-stethoscope"), { ssr: false })

export default function AIStethoscopePage() {
  return (
    <div className="space-y-6">
      <AIStethoscope />
    </div>
  )
}
