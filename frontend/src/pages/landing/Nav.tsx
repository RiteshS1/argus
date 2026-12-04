import { motion, useMotionValueEvent, useScroll } from 'motion/react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import { LangToggle } from '../../components/ui/LangToggle'
import { StudioLink } from '../../components/ui/StudioLink'
import { Wordmark } from '../../components/ui/Wordmark'

/** Fixed top bar. Transparent over the hero; gains a black backdrop once you scroll. */
export function Nav() {
  const { t } = useTranslation()
  const { scrollY } = useScroll()
  const [solid, setSolid] = useState(false)
  useMotionValueEvent(scrollY, 'change', (y) => setSolid(y > 40))

  const links = [
    ['#myth', t('nav.what')],
    ['#how', t('nav.how')],
    ['#concepts', t('nav.concepts')],
    ['#faq', t('nav.faq')],
  ] as const

  return (
    <motion.header
      initial={false}
      animate={{ backgroundColor: solid ? 'rgba(0,0,0,0.92)' : 'rgba(0,0,0,0)' }}
      className={`fixed inset-x-0 top-0 z-40 border-b transition-colors ${solid ? 'border-rule backdrop-blur' : 'border-transparent'}`}
    >
      <nav className="mx-auto flex max-w-[90rem] items-center justify-between gap-4 px-4 py-3 sm:px-8">
        <Wordmark />
        <ul className="hidden items-center gap-7 text-sm lg:flex">
          {links.map(([href, label]) => (
            <li key={href}>
              <a href={href} className="group relative py-1 text-paper/85 transition-colors hover:text-paper">
                {label}
                {/* Underline that wipes in from the left on hover. */}
                <span className="absolute inset-x-0 -bottom-0.5 h-px origin-left scale-x-0 bg-accent transition-transform duration-300 group-hover:scale-x-100" />
              </a>
            </li>
          ))}
        </ul>
        <div className="flex items-center gap-3">
          <LangToggle />
          <StudioLink className="btn-primary hidden !px-4 !py-1.5 text-sm sm:inline-flex">
            {t('common.openStudio')}
          </StudioLink>
        </div>
      </nav>
    </motion.header>
  )
}
