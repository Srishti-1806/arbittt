"use client"

import { Heart, Stethoscope, Pill, Activity, Shield, Thermometer, Syringe, Cross, Zap, Droplets } from "lucide-react"

const medicalIcons = [Heart, Stethoscope, Pill, Activity, Shield, Thermometer, Syringe, Cross, Zap, Droplets]

interface FloatingElement {
  id: number
  Icon: any
  size: number
  duration: number
  delay: number
  startX: number
  endX: number
  startY: number
  endY: number
  opacity: number
}

function mulberry32(seed: number) {
  return function () {
    let t = (seed += 0x6D2B79F5)
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function createDeterministicElements(count: number, seed: number) {
  const rand = mulberry32(seed)
  const next = () => rand()
  const pick = <T,>(arr: T[]) => arr[Math.floor(next() * arr.length)]
  const range = (min: number, max: number) => min + next() * (max - min)

  const elements: FloatingElement[] = Array.from({ length: count }, (_, i) => ({
    id: i,
    Icon: pick(medicalIcons),
    size: range(16, 36),
    duration: range(15, 35),
    delay: range(0, 10),
    startX: range(0, 100),
    endX: range(0, 100),
    startY: range(0, 100),
    endY: range(0, 100),
    opacity: range(0.1, 0.4),
  }))

  // Additional pulsing elements
  const pulses = Array.from({ length: 8 }, (_, i) => ({
    id: `pulse-${i}`,
    left: range(0, 100),
    top: range(0, 100),
    delay: range(0, 5),
    duration: range(2, 5),
  }))

  return { elements, pulses }
}

export function FloatingMedicalElements() {
  const { elements, pulses } = createDeterministicElements(15, 123456789)

  return (
    <div className="fixed inset-0 pointer-events-none overflow-hidden z-0">
      {elements.map((element) => {
        const { id, Icon, size, duration, delay, startX, endX, startY, endY, opacity } = element

        return (
          <div
            key={id}
            className="absolute animate-float"
            style={
              {
                left: `${startX}%`,
                top: `${startY}%`,
                animationDuration: `${duration}s`,
                animationDelay: `${delay}s`,
                "--end-x": `${endX}%`,
                "--end-y": `${endY}%`,
              } as any
            }
          >
            <Icon size={size} className="text-green-500/20 dark:text-green-400/20" style={{ opacity }} />
          </div>
        )
      })}

      {pulses.map((p) => (
        <div
          key={p.id}
          className="absolute animate-pulse-slow"
          style={{
            left: `${p.left}%`,
            top: `${p.top}%`,
            animationDelay: `${p.delay}s`,
          }}
        >
          <div
            className="w-2 h-2 bg-green-500/10 dark:bg-green-400/10 rounded-full"
            style={{
              animationDuration: `${p.duration}s`,
            }}
          />
        </div>
      ))}
    </div>
  )
}
