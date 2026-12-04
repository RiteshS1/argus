/**
 * The scan visual: a DNA double helix where each base pair is one image.
 *
 * Geometry: the helix runs along the X axis. Base pair i sits at
 *   x = (i − (n−1)/2) · SPACING          (centred on the origin)
 *   θ = i · TWIST                         (rotation around the X axis)
 * and its two strand points are (x, R·cosθ, R·sinθ) and the opposite side
 * (θ + π). Each pair is drawn as a group rotated by θ, containing a rod
 * from y = −R to y = +R with a sphere at each end.
 *
 * Colour = state: waiting (dim) → scanning (cyan, pulsing) → fine (green)
 * or flagged (pink). A ring "scanner" glides to whichever image is being
 * analysed. With reduced motion on, nothing rotates or pulses.
 */
import { Line } from '@react-three/drei'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import type { Group, Mesh } from 'three'
import { MathUtils } from 'three'

import type { Slot } from '../../lib/scan'

const RADIUS = 1
const SPACING = 0.42
const TWIST = 0.52 // radians per base pair (≈ 12 pairs per full turn)
const SPIN_SPEED = 0.25 // radians per second around the axis
const COLORS = {
  waiting: '#33405e', // three.js can't read CSS variables; these mirror index.css tokens
  scanning: '#6ee7f9',
  pass: '#7dd3a8',
  flag: '#ff5c7a',
  strand: '#4b5a7d',
}

function slotColor(slot: Slot): string {
  if (slot.stage) return COLORS.scanning
  if (!slot.finished) return COLORS.waiting
  return slot.flagged ? COLORS.flag : COLORS.pass
}

const xOf = (i: number, n: number) => (i - (n - 1) / 2) * SPACING

function BasePair({ slot, n, still }: { slot: Slot; n: number; still: boolean }) {
  const ref = useRef<Group>(null)
  const active = slot.stage !== null
  const color = slotColor(slot)

  useFrame(({ clock }) => {
    if (!ref.current) return
    // Pulse the active pair's thickness; everything else rests at 1.
    const target = active && !still ? 1.35 + 0.25 * Math.sin(clock.elapsedTime * 8) : 1
    const s = MathUtils.lerp(ref.current.scale.z, target, 0.2)
    ref.current.scale.set(s, 1, s)
  })

  return (
    <group position={[xOf(slot.position, n), 0, 0]} rotation={[slot.position * TWIST, 0, 0]}>
      <group ref={ref}>
        <mesh>
          <cylinderGeometry args={[0.045, 0.045, RADIUS * 2, 8]} />
          <meshStandardMaterial color={color} emissive={color} emissiveIntensity={active ? 1.2 : 0.35} />
        </mesh>
      </group>
      {[RADIUS, -RADIUS].map((y) => (
        <mesh key={y} position={[0, y, 0]}>
          <sphereGeometry args={[0.1, 16, 16]} />
          <meshStandardMaterial color={color} emissive={color} emissiveIntensity={active ? 1 : 0.25} />
        </mesh>
      ))}
    </group>
  )
}

/** The two sugar-phosphate backbones as smooth polylines. */
function Strands({ n }: { n: number }) {
  const [a, b] = useMemo(() => {
    const steps = Math.max(2, n * 8)
    const strand = (phase: number) =>
      Array.from({ length: steps + 1 }, (_, k) => {
        const i = (k / steps) * (n - 1) // fractional base-pair index
        const theta = i * TWIST + phase
        return [xOf(i, n), RADIUS * Math.cos(theta), RADIUS * Math.sin(theta)] as [number, number, number]
      })
    // Rotating (0, R, 0) by θ about X gives (R·cosθ, R·sinθ): phase 0 is the
    // +R sphere of each pair, phase π the −R sphere.
    return [strand(0), strand(Math.PI)]
  }, [n])
  return (
    <>
      <Line points={a} color={COLORS.strand} lineWidth={1.5} />
      <Line points={b} color={COLORS.strand} lineWidth={1.5} />
    </>
  )
}

/** A ring around the axis that glides to the image currently being scanned. */
function ScannerRing({ targetX, visible }: { targetX: number; visible: boolean }) {
  const ref = useRef<Mesh>(null)
  useFrame(() => {
    if (ref.current) ref.current.position.x = MathUtils.lerp(ref.current.position.x, targetX, 0.12)
  })
  return (
    <mesh ref={ref} rotation={[0, Math.PI / 2, 0]} visible={visible}>
      <torusGeometry args={[RADIUS * 1.45, 0.018, 8, 64]} />
      <meshBasicMaterial color={COLORS.scanning} transparent opacity={0.8} />
    </mesh>
  )
}

function Helix({ slots, still }: { slots: Slot[]; still: boolean }) {
  const spin = useRef<Group>(null)
  const { viewport } = useThree()
  const n = Math.max(slots.length, 1)
  // Shrink long helices so the whole batch fits the canvas width.
  const scale = Math.min(1.4, (viewport.width * 0.92) / ((n - 1) * SPACING + RADIUS * 3))
  const active = slots.find((s) => s.stage !== null)

  useFrame((_, delta) => {
    if (spin.current && !still) spin.current.rotation.x += delta * SPIN_SPEED
  })

  return (
    <group scale={scale} rotation={[0, 0, -0.12]}>
      <group ref={spin}>
        <Strands n={n} />
        {slots.map((slot) => (
          <BasePair key={slot.position} slot={slot} n={n} still={still} />
        ))}
      </group>
      <ScannerRing targetX={active ? xOf(active.position, n) : 0} visible={Boolean(active)} />
    </group>
  )
}

export function DnaHelix({ slots, still }: { slots: Slot[]; still: boolean }) {
  return (
    <Canvas
      camera={{ position: [0, 0, 8], fov: 40 }}
      dpr={[1, 2]} // crisp on retina screens, capped for performance
      aria-hidden="true" // decorative; progress is also given as text
    >
      <fog attach="fog" args={['#0e1626', 7, 13]} />
      <ambientLight intensity={0.5} />
      <directionalLight position={[3, 5, 6]} intensity={1.2} />
      <Helix slots={slots} still={still} />
    </Canvas>
  )
}
