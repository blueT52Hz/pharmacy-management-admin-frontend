import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { useRouterState } from '@tanstack/react-router'
import { ACTIONS, EVENTS, Joyride, STATUS, type EventData } from 'react-joyride'
import { joyrideLocale, joyrideOptions, joyrideStyles, toJoyrideSteps } from './guided-tour-joyride-options'
import type { PageTour } from './guided-tour-types'

type GuidedTourContextValue = {
  startTour: (tour: PageTour) => void
  stopTour: () => void
  isRunning: boolean
}

const GuidedTourContext = createContext<GuidedTourContextValue | null>(null)

export function useGuidedTour(): GuidedTourContextValue {
  const ctx = useContext(GuidedTourContext)
  if (!ctx) throw new Error('useGuidedTour phải dùng bên trong GuidedTourProvider')
  return ctx
}

export function GuidedTourProvider({ children }: { children: React.ReactNode }) {
  const [tour, setTour] = useState<PageTour | null>(null)
  const [stepIndex, setStepIndex] = useState(0)
  const [run, setRun] = useState(false)
  const pathname = useRouterState({ select: (s) => s.location.pathname })

  const startTour = useCallback((next: PageTour) => {
    setTour(next)
    setStepIndex(0)
    setRun(true)
  }, [])

  const stopTour = useCallback(() => {
    setRun(false)
    setTour(null)
    setStepIndex(0)
  }, [])

  // Đổi route khi tour đang chạy: dừng ngay để không còn overlay/tooltip treo.
  useEffect(() => {
    stopTour()
  }, [pathname, stopTour])

  const handleEvent = useCallback(
    (data: EventData) => {
      const size = tour?.steps.length ?? 0
      const { type, action, index, status } = data
      // Hết tour hoặc bỏ qua: dừng.
      if (type === EVENTS.TOUR_END || status === STATUS.FINISHED || status === STATUS.SKIPPED) {
        stopTour()
        return
      }
      if (type === EVENTS.STEP_AFTER) {
        // Bấm đóng / Esc / overlay / bỏ qua: dừng.
        if (action === ACTIONS.CLOSE || action === ACTIONS.SKIP) stopTour()
        else if (action === ACTIONS.PREV) setStepIndex(Math.max(0, index - 1))
        else if (action === ACTIONS.NEXT) {
          if (index + 1 >= size) stopTour()
          else setStepIndex(index + 1)
        }
        return
      }
      // Phần tử biến mất giữa chừng: nhảy sang bước kế.
      if (type === EVENTS.TARGET_NOT_FOUND) {
        if (index + 1 >= size) stopTour()
        else setStepIndex(index + 1)
      }
    },
    [tour, stopTour]
  )

  const value = useMemo(() => ({ startTour, stopTour, isRunning: run }), [startTour, stopTour, run])

  return (
    <GuidedTourContext.Provider value={value}>
      {children}
      {tour && (
        <Joyride
          run={run}
          stepIndex={stepIndex}
          steps={toJoyrideSteps(tour.steps)}
          continuous
          options={joyrideOptions}
          locale={joyrideLocale}
          styles={joyrideStyles}
          onEvent={handleEvent}
        />
      )}
    </GuidedTourContext.Provider>
  )
}
