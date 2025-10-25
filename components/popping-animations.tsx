"use client"

import { Heart, Star, Sparkles, Zap, Sun, Moon, Coffee, Smile } from "lucide-react"

const cheerfulIcons = [Heart, Star, Sparkles, Zap, Sun, Moon, Coffee, Smile]
const colors = [
  "text-pink-400",
  "text-yellow-400",
  "text-blue-400",
  "text-green-400",
  "text-purple-400",
  "text-orange-400",
]

interface PopElement {
  id: number
  Icon: any
  color: string
  x: number
  y: number
  delay: number
  size: number
}

interface BubbleElement {
  id: string
  left: number
  delay: number
  duration: number
  width: number
  height: number
}

interface SparkleElement {
  id: string
  left: number
  top: number
  delay: number
}

function mulberry32(seed: number) {
  return function () {
    let t = (seed += 0x6D2B79F5)
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function PoppingAnimations() {
  const rand = mulberry32(987654321)
  const next = () => rand()
  const pick = <T,>(arr: T[]) => arr[Math.floor(next() * arr.length)]
  const range = (min: number, max: number) => min + next() * (max - min)

  const popElements: PopElement[] = Array.from({ length: 20 }, (_, i) => ({
    id: i,
    Icon: pick(cheerfulIcons),
    color: pick(colors),
    x: range(0, 100),
    y: range(0, 100),
    delay: range(0, 5),
    size: range(16, 32),
  }))

  const bubbles: BubbleElement[] = Array.from({ length: 15 }, (_, i) => ({
    id: `bubble-${i}`,
    left: range(0, 100),
    delay: range(0, 10),
    duration: range(6, 14),
    width: range(10, 30),
    height: range(10, 30),
  }))

  const sparkles: SparkleElement[] = Array.from({ length: 10 }, (_, i) => ({
    id: `sparkle-${i}`,
    left: range(0, 100),
    top: range(0, 100),
    delay: range(0, 3),
  }))

  return (
    <div className="fixed inset-0 pointer-events-none overflow-hidden z-10">
      {popElements.map((element) => (
        <div
          key={element.id}
          className="absolute animate-pop-bounce"
          style={{
            left: `${element.x}%`,
            top: `${element.y}%`,
            animationDelay: `${element.delay}s`,
            animationDuration: "3s",
          }}
        >
          <element.Icon size={element.size} className={`${element.color} opacity-60 drop-shadow-lg`} />
        </div>
      ))}

      {bubbles.map((b) => (
        <div
          key={b.id}
          className="absolute animate-float-up"
          style={{
            left: `${b.left}%`,
            animationDelay: `${b.delay}s`,
            animationDuration: `${b.duration}s`,
          }}
        >
          <div
            className="w-4 h-4 bg-gradient-to-br from-green-400/20 to-blue-400/20 rounded-full backdrop-blur-sm border border-white/10"
            style={{
              width: `${b.width}px`,
              height: `${b.height}px`,
            }}
          />
        </div>
      ))}

      {sparkles.map((s) => (
        <div
          key={s.id}
          className="absolute animate-sparkle"
          style={{
            left: `${s.left}%`,
            top: `${s.top}%`,
            animationDelay: `${s.delay}s`,
          }}
        >
          <Sparkles className="h-6 w-6 text-yellow-400/60" />
        </div>
      ))}
    </div>
  )
}
