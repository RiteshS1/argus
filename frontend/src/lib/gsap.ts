/**
 * GSAP set-up in one place: plugins must be registered once before use.
 * ScrollTrigger drives the pinned and scrubbed sections; useGSAP is the
 * React hook that scopes selectors and reverts animations on unmount.
 */
import { useGSAP } from '@gsap/react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'

gsap.registerPlugin(ScrollTrigger, useGSAP)

export { gsap, ScrollTrigger, useGSAP }
