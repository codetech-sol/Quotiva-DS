import { useEffect, useRef, useState, type ReactNode } from 'react'

export function ResponsiveContainer({ children }: { children: (size: { width: number; height: number }) => ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState({ width: 320, height: 180 })

  useEffect(() => {
    const element = ref.current
    if (!element) return
    const measure = () => setSize({ width: Math.max(1, element.clientWidth), height: Math.max(1, element.clientHeight) })
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  return (
    <div ref={ref} className="h-48 w-full min-w-0">
      {children(size)}
    </div>
  )
}
