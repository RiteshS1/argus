import { AnimatePresence, motion } from 'motion/react'
import { useTranslation } from 'react-i18next'

import { Lens } from '../../components/scan/Lens'
import { Viewfinder } from '../../components/ui/Viewfinder'

// Real photos from the hero (public/specimens), so the story uses one cast.
const DEMO = '/specimens/crack.jpg'
const BATCH = ['portrait', 'cut', 'blur', 'crack'].map((id) => `/specimens/${id}.jpg`)

// CSS filters that imitate the degradations Argus is trained to catch.
const BATCH_FILTERS = [
  'none',
  'blur(3px)',
  'brightness(0.35)',
  'brightness(1.9) contrast(0.6)',
  'contrast(1.5) saturate(0)',
  'blur(1.5px) brightness(0.7)',
  'none',
  'brightness(1.4)',
  'blur(4px)',
]

const fade = { initial: { opacity: 0, y: 16 }, animate: { opacity: 1, y: 0 }, exit: { opacity: 0, y: -16 }, transition: { duration: 0.35 } }

/** The right-hand stage of "How it works": one small animated scene per step. */
export function StepVisual({ step }: { step: number }) {
  const { t } = useTranslation()
  return (
    <figure className="relative">
      <Viewfinder className="mx-auto w-full max-w-[32rem]">
        <div className="relative aspect-square overflow-hidden border border-rule bg-coal">
          <AnimatePresence mode="wait">
            <motion.div key={step} {...fade} className="absolute inset-0">
              {step === 0 && <Batch />}
              {step === 1 && <Checks labels={t('how.visual.checks', { returnObjects: true })} />}
              {step === 2 && <Score label={t('how.visual.score')} threshold={t('how.visual.threshold')} flagged={t('how.visual.flagged')} />}
              {step === 3 && <Decide confirm={t('how.visual.confirm')} falseAlert={t('how.visual.falseAlert')} flagged={t('how.visual.flagged')} />}
              {step === 4 && <Loop labels={t('how.visual.loop', { returnObjects: true })} />}
            </motion.div>
          </AnimatePresence>
        </div>
      </Viewfinder>
      <figcaption className="mt-4 text-center font-mono text-xs text-mist">{t('common.illustration')}</figcaption>
    </figure>
  )
}

function Batch() {
  return (
    <div className="grid h-full grid-cols-3 gap-2 p-4">
      {BATCH_FILTERS.map((filter, i) => (
        <motion.img
          key={i}
          src={BATCH[i % BATCH.length]}
          alt=""
          initial={{ opacity: 0, y: -30, rotate: (i % 3) - 1 }}
          animate={{ opacity: 1, y: 0, rotate: 0 }}
          transition={{ delay: i * 0.06, type: 'spring', stiffness: 260, damping: 22 }}
          className="size-full border border-rule object-cover"
          style={{ filter }}
        />
      ))}
    </div>
  )
}

function Checks({ labels }: { labels: string[] }) {
  return (
    <Lens src={DEMO} alt="">
      <ul className="absolute bottom-3 left-3 space-y-1 font-mono text-xs">
        {labels.map((label, i) => (
          <motion.li
            key={label}
            initial={{ opacity: 0.25, x: -6 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.3 + i * 0.35 }}
            className="bg-ink/80 px-2 py-0.5"
          >
            <span className="text-accent">✓</span> {label}
          </motion.li>
        ))}
      </ul>
    </Lens>
  )
}

function Score({ label, threshold, flagged }: { label: string; threshold: string; flagged: string }) {
  const value = 0.86
  return (
    <div className="flex h-full flex-col justify-center gap-8 p-8">
      <img src={DEMO} alt="" className="mx-auto w-2/5 border border-rule" />
      <div>
        <div className="flex items-baseline justify-between font-mono">
          <span className="text-mist">{label}</span>
          <motion.span initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.9 }} className="text-3xl text-paper">
            {value.toFixed(2)}
          </motion.span>
        </div>
        <div className="relative mt-3 h-3 border border-paper/60">
          <motion.div
            className="h-full bg-accent"
            initial={{ width: 0 }}
            animate={{ width: `${value * 100}%` }}
            transition={{ duration: 1, ease: [0.22, 1, 0.36, 1] }}
          />
          <div className="absolute -top-2 bottom-[-0.5rem] left-1/2 w-0.5 bg-paper" />
        </div>
        <p className="mt-2 text-center font-mono text-xs text-mist">{threshold} 0.50</p>
      </div>
      <Stamp text={flagged} delay={1.1} />
    </div>
  )
}

function Decide({ confirm, falseAlert, flagged }: { confirm: string; falseAlert: string; flagged: string }) {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-6 p-8">
      <div className="relative w-3/5">
        <img src={DEMO} alt="" className="w-full border-2 border-accent" />
        <Stamp text={flagged} delay={0.2} />
      </div>
      <div className="grid w-full max-w-xs grid-cols-2 gap-3 text-sm">
        <motion.span
          initial={{ backgroundColor: 'rgba(0,0,0,0)', color: 'var(--color-paper)' }}
          animate={{ backgroundColor: 'var(--color-accent)', color: 'var(--color-ink)' }}
          transition={{ delay: 1.2, duration: 0.15 }}
          className="border-2 border-paper px-3 py-2"
        >
          {confirm} <kbd className="float-right font-mono">C</kbd>
        </motion.span>
        <span className="border border-rule px-3 py-2 text-mist">
          {falseAlert} <kbd className="float-right font-mono">F</kbd>
        </span>
      </div>
    </div>
  )
}

function Loop({ labels }: { labels: string[] }) {
  const r = 34
  return (
    <svg viewBox="0 0 100 100" className="size-full p-6" aria-hidden="true">
      {/* Dashed orbit that keeps flowing: the loop never stops. */}
      <motion.circle
        cx="50"
        cy="50"
        r={r}
        fill="none"
        stroke="var(--color-accent)"
        strokeWidth="0.6"
        strokeDasharray="2 2"
        animate={{ strokeDashoffset: [0, -40] }}
        transition={{ duration: 4, repeat: Infinity, ease: 'linear' }}
      />
      {labels.map((label, i) => {
        const a = (i / labels.length) * Math.PI * 2 - Math.PI / 2
        const x = 50 + Math.cos(a) * r
        const y = 50 + Math.sin(a) * r
        return (
          <motion.g key={label} initial={{ opacity: 0, scale: 0.6 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: i * 0.25 }} style={{ transformOrigin: `${x}px ${y}px` }}>
            <rect x={x - 13} y={y - 4.5} width="26" height="9" fill="var(--color-ink)" stroke="var(--color-paper)" strokeWidth="0.4" />
            <text x={x} y={y + 1.4} textAnchor="middle" fontSize="3.6" fill="var(--color-paper)">
              {label}
            </text>
          </motion.g>
        )
      })}
    </svg>
  )
}

/** A rubber-stamp "FLAGGED" mark that thumps onto the photo. */
function Stamp({ text, delay }: { text: string; delay: number }) {
  return (
    <motion.span
      initial={{ opacity: 0, scale: 2.2, rotate: -14 }}
      animate={{ opacity: 1, scale: 1, rotate: -8 }}
      transition={{ delay, type: 'spring', stiffness: 420, damping: 18 }}
      className="absolute right-[12%] top-[12%] border-[3px] border-accent bg-ink/60 px-3 py-1 font-display display-wide text-lg uppercase text-accent"
    >
      {text}
    </motion.span>
  )
}
