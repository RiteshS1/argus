/**
 * The hero: Argus Panoptes as a sphere of one hundred eyes.
 *
 * Performance: all 100 eyeballs are ONE InstancedMesh, so the GPU draws
 * them in a single call. Each frame we only rewrite 100 transform matrices
 * (position on the sphere, rotation toward the cursor, lid squash).
 *
 * The eyeball is a sphere whose vertices are coloured by how far they
 * point forward (+z): the front cap is the pupil, the ring around it the
 * iris, the rest the sclera. No textures to download.
 *
 * Behaviour, taken from the myth:
 *   - eyes open one by one on load (the single orchestrated entrance);
 *   - every eye blinks now and then;
 *   - a few eyes are always "asleep", and the sleepers change over time:
 *     Argus was never fully awake nor fully asleep.
 */
import { Canvas, useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'

const COUNT = 100
const RADIUS = 2.15 // sphere the eyes sit on
const EYE_SIZE = 0.2 // eyeball radius
const SLEEPERS = 9 // eyes asleep at any moment
const SLEEP_SHIFT_S = 3.5 // how often the sleepers change
const BLINK_S = 0.16 // one blink, in seconds
const SPIN = 0.07 // radians per second around the vertical axis
const OPEN_ORDER_S = 1.6 // time for all eyes to open on load

// Palette mirrored from index.css (three.js can't read CSS variables).
const PUPIL = new THREE.Color('#050505')
const IRIS = new THREE.Color('#ffb020')
const IRIS_EDGE = new THREE.Color('#8a4a00')
const SCLERA = new THREE.Color('#efe6d2')

/** Evenly spread points on a sphere (golden-angle spiral). */
function fibonacciSphere(n: number, r: number): THREE.Vector3[] {
  const golden = Math.PI * (3 - Math.sqrt(5))
  return Array.from({ length: n }, (_, i) => {
    const y = 1 - (2 * (i + 0.5)) / n
    const ring = Math.sqrt(1 - y * y)
    return new THREE.Vector3(Math.cos(golden * i) * ring, y, Math.sin(golden * i) * ring).multiplyScalar(r)
  })
}

/** Unit sphere looking down +z, with pupil/iris/sclera vertex colours. */
function eyeballGeometry(): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(1, 40, 28)
  geo.rotateX(Math.PI / 2) // move the pole to +z, so the iris is a clean circle of rings
  const pos = geo.attributes.position
  const colors = new Float32Array(pos.count * 3)
  const c = new THREE.Color()
  for (let i = 0; i < pos.count; i++) {
    const z = pos.getZ(i) // 1 = straight ahead
    if (z > 0.93) c.copy(PUPIL)
    else if (z > 0.8) c.copy(IRIS)
    else if (z > 0.76) c.copy(IRIS_EDGE)
    else c.copy(SCLERA)
    c.toArray(colors, i * 3)
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3))
  return geo
}

/** Per-eye random timing, fixed for the life of the component. */
function makeSchedule() {
  return Array.from({ length: COUNT }, () => ({
    openAt: 0.25 + Math.random() * OPEN_ORDER_S,
    nextBlink: 2 + Math.random() * 6,
  }))
}

const smooth = (x: number) => x * x * (3 - 2 * x) // smoothstep on 0..1
const clamp01 = (x: number) => Math.min(1, Math.max(0, x))

function Eyes({ pointer, still }: { pointer: React.RefObject<THREE.Vector2>; still: boolean }) {
  const mesh = useRef<THREE.InstancedMesh>(null)
  const group = useRef<THREE.Group>(null)
  const geometry = useMemo(() => eyeballGeometry(), [])
  const base = useMemo(() => fibonacciSphere(COUNT, RADIUS), [])
  // Mutable per-frame state lives in refs: changing it must not re-render React.
  const schedule = useRef<ReturnType<typeof makeSchedule> | null>(null)
  const lids = useRef(new Float32Array(COUNT)) // 0 = shut, 1 = open

  // Scratch objects reused every frame (allocating per frame causes GC stutter).
  const tmp = useMemo(
    () => ({
      dummy: new THREE.Object3D(),
      world: new THREE.Vector3(),
      normal: new THREE.Vector3(),
      look: new THREE.Vector3(),
      target: new THREE.Vector3(0, 0, 6),
      forward: new THREE.Vector3(0, 0, 1),
      euler: new THREE.Euler(),
    }),
    [],
  )

  useFrame((state) => {
    const t = state.clock.elapsedTime
    const { dummy, world, normal, look, target, forward, euler } = tmp
    schedule.current ??= makeSchedule()
    const lid = lids.current
    const spin = still ? 0.4 : 0.4 + t * SPIN
    euler.set(0.25, spin, 0)

    // Ease the gaze target toward the cursor, projected in front of the sphere.
    const p = pointer.current
    target.lerp(look.set(p.x * 5, p.y * 3, 6), still ? 1 : 0.08)

    // Which eyes are asleep right now: a window over the index range that
    // jumps every SLEEP_SHIFT_S seconds.
    const sleepStart = (Math.floor(t / SLEEP_SHIFT_S) * 37) % COUNT

    for (let i = 0; i < COUNT; i++) {
      world.copy(base[i]).applyEuler(euler)
      normal.copy(world).normalize()

      // Gaze: half "outward", half "at the cursor", so eyes on the far side
      // don't stare back through the sphere.
      look.subVectors(target, world).normalize().add(normal).normalize()
      dummy.position.copy(world)
      dummy.quaternion.setFromUnitVectors(forward, look)

      let open = 1
      if (!still) {
        const s = schedule.current[i]
        open = smooth(clamp01((t - s.openAt) / 0.35)) // entrance
        if (t > s.nextBlink + BLINK_S) s.nextBlink = t + 2 + Math.random() * 7
        const blink = (t - s.nextBlink) / BLINK_S
        if (blink > 0 && blink < 1) open *= Math.abs(blink * 2 - 1) // close then reopen
        const asleep = (i - sleepStart + COUNT) % COUNT < SLEEPERS
        if (asleep && t > OPEN_ORDER_S + 1) open *= 0.06
      }
      lid[i] += (open - lid[i]) * (still ? 1 : 0.35)

      // The "lid": squash the eyeball vertically. A thin slit reads as closed.
      dummy.scale.set(EYE_SIZE, EYE_SIZE * Math.max(0.05, lid[i]), EYE_SIZE)
      dummy.updateMatrix()
      mesh.current!.setMatrixAt(i, dummy.matrix)
    }
    mesh.current!.instanceMatrix.needsUpdate = true
    if (group.current) group.current.rotation.copy(euler)
  })

  return (
    <>
      <instancedMesh ref={mesh} args={[geometry, undefined, COUNT]}>
        <meshStandardMaterial vertexColors roughness={0.22} metalness={0} />
      </instancedMesh>
      {/* Black core hides the eyes on the far side; the wire shell gives the
          globe its structure, like latitude lines on an instrument. */}
      <group ref={group}>
        <mesh>
          <sphereGeometry args={[RADIUS * 0.94, 48, 32]} />
          <meshBasicMaterial color="#000000" />
        </mesh>
        <mesh>
          <icosahedronGeometry args={[RADIUS * 0.95, 3]} />
          <meshBasicMaterial color="#3a342c" wireframe transparent opacity={0.55} />
        </mesh>
      </group>
    </>
  )
}

/**
 * The canvas. The cursor is tracked on the whole window (not just the
 * canvas), so the eyes follow you anywhere on the hero. `paused` stops the
 * render loop when the hero is scrolled out of view, saving battery.
 */
export default function EyeSphere({ still, paused, label }: { still: boolean; paused: boolean; label: string }) {
  const pointer = useRef(new THREE.Vector2(0, 0))

  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      // Window pixels → -1..1, y up (three.js convention).
      pointer.current.set((e.clientX / window.innerWidth) * 2 - 1, -(e.clientY / window.innerHeight) * 2 + 1)
    }
    window.addEventListener('pointermove', onMove)
    return () => window.removeEventListener('pointermove', onMove)
  }, [])

  return (
    <Canvas
      role="img"
      aria-label={label}
      dpr={[1, 2]}
      camera={{ position: [0, 0, 8.5], fov: 34 }}
      frameloop={paused ? 'never' : still ? 'demand' : 'always'}
      gl={{ antialias: true, alpha: true }}
    >
      <ambientLight intensity={0.55} />
      <directionalLight position={[-4, 5, 6]} intensity={2.2} color="#fff4e0" />
      {/* Warm rim light from behind-right, echoing the amber accent. */}
      <pointLight position={[5, -1, -3]} intensity={30} color="#ee4b2b" />
      <Eyes pointer={pointer} still={still} />
    </Canvas>
  )
}
