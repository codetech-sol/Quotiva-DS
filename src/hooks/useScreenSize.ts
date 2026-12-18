import { useEffect, useState } from 'react'

export type ScreenSize = {
  isMobile: boolean
  isTablet: boolean
  isDesktop: boolean
  orientation: 'portrait' | 'landscape'
  width: number
}

function readScreen(): ScreenSize {
  const width = window.innerWidth
  const isMobile = width < 768
  const isDesktop = width >= 1024
  return {
    isMobile,
    isTablet: !isMobile && !isDesktop,
    isDesktop,
    orientation: window.matchMedia('(orientation: landscape)').matches ? 'landscape' : 'portrait',
    width,
  }
}

export function useScreenSize(): ScreenSize {
  const [size, setSize] = useState(readScreen)

  useEffect(() => {
    const update = () => setSize(readScreen())
    const landscape = window.matchMedia('(orientation: landscape)')
    const mobile = window.matchMedia('(max-width: 767px)')
    const desktop = window.matchMedia('(min-width: 1024px)')
    landscape.addEventListener('change', update)
    mobile.addEventListener('change', update)
    desktop.addEventListener('change', update)
    window.addEventListener('resize', update)
    return () => {
      landscape.removeEventListener('change', update)
      mobile.removeEventListener('change', update)
      desktop.removeEventListener('change', update)
      window.removeEventListener('resize', update)
    }
  }, [])

  return size
}
