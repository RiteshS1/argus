import { useReducedMotion } from '../../hooks/useReducedMotion'
import { useSmoothScroll } from '../../hooks/useSmoothScroll'
import { Concepts } from './Concepts'
import { Faq } from './Faq'
import { Footer } from './Footer'
import { Hero } from './Hero'
import { HowItWorks } from './HowItWorks'
import { Myth } from './Myth'
import { Nav } from './Nav'

/** The public story page at "/". The working app lives under /app. */
export function LandingPage() {
  useSmoothScroll(!useReducedMotion())
  return (
    <div className="grain">
      <Nav />
      <main>
        <Hero />
        <Myth />
        <HowItWorks />
        <Concepts />
        <Faq />
      </main>
      <Footer />
    </div>
  )
}
