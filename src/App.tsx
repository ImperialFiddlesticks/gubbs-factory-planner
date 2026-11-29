import { useEffect, useRef, useState } from 'react'
import { CatalogPanel } from '@/components/CatalogPanel'
import { ComparePage } from '@/components/compare/ComparePage'
import { FloorCanvas } from '@/components/FloorCanvas'
import { GuidedTour } from '@/components/GuidedTour'
import { QuickGuide } from '@/components/QuickGuide'
import { PropertiesPanel } from '@/components/PropertiesPanel'
import { SimulationView } from '@/components/SimulationView'
import { SafetyReportsDialog } from '@/components/SafetyReportsDialog'
import { RiskOverviewDialog } from '@/components/RiskOverviewDialog'
import { TimeEstimatesDialog } from '@/components/TimeEstimatesDialog'
import { SupplyChainPanel } from '@/components/SupplyChainPanel'
import { TopBar } from '@/components/TopBar'
import { WelcomeScreen } from '@/components/wizard/WelcomeScreen'
import { Wizard } from '@/components/wizard/Wizard'
import { usePlanner } from '@/store'
const QUICK_GUIDE_SEEN_KEY = 'gubbs-factory-planner:quick-guide-seen-v2'

function App() {
  const screen = usePlanner((s) => s.screen)
  const [guideSeen, setGuideSeen] = useState(() => localStorage.getItem(QUICK_GUIDE_SEEN_KEY) === 'true')
  const [guideRequested, setGuideRequested] = useState(false)
  const [tourActive, setTourActive] = useState(false)
  const [tourStep, setTourStep] = useState(0)

  // Show the first-visit guide as soon as a new floor reaches the planner.
  const guideOpen = screen === 'planner' && (guideRequested || !guideSeen)

  function handleGuideOpenChange(open: boolean) {
    setGuideRequested(open)
    if (!open) {
      localStorage.setItem(QUICK_GUIDE_SEEN_KEY, 'true')
      setGuideSeen(true)
    }
  }

  function startGuidedTour() {
    localStorage.setItem(QUICK_GUIDE_SEEN_KEY, 'true')
    setGuideSeen(true)
    setGuideRequested(false)
    setTourStep(0)
    setTourActive(true)
  }

  function closeGuidedTour() {
    setTourActive(false)
    localStorage.setItem(QUICK_GUIDE_SEEN_KEY, 'true')
    setGuideSeen(true)
  }

  return (
    <>
      {screen === 'welcome' ? <WelcomeScreen />
        : screen === 'wizard' ? <Wizard onCreated={() => setGuideRequested(true)} />
          : screen === 'compare' ? <ComparePage />
            : <Planner onOpenHelp={() => setGuideRequested(true)} />}
      <GlobalGripenCursor />
      <QuickGuide open={guideOpen} onOpenChange={handleGuideOpenChange} onStartTour={startGuidedTour} />
      {tourActive && screen === 'planner' && (
        <GuidedTour stepIndex={tourStep} onStepChange={setTourStep} onClose={closeGuidedTour} />
      )}
    </>
  )
}

function GlobalGripenCursor() {
  const imageRef = useRef<HTMLImageElement>(null)

  useEffect(() => {
    const image = imageRef.current
    if (!image) return

    document.body.classList.add('gripen-cursor-global')
    const move = (event: PointerEvent) => {
      const target = event.target instanceof Element ? event.target : null
      const canvas = target?.closest('.konvajs-content')?.closest('.planner-canvas')
      const cursorMode = canvas?.getAttribute('data-cursor-mode')
      const keepHandCursor = cursorMode === 'hand' || cursorMode === 'grabbing'

      image.style.visibility = keepHandCursor ? 'hidden' : 'visible'
      if (!keepHandCursor) image.style.transform = `translate3d(${event.clientX - 9}px, ${event.clientY - 9}px, 0)`
    }
    const leaveDocument = (event: PointerEvent) => {
      if (!event.relatedTarget) image.style.visibility = 'hidden'
    }

    document.addEventListener('pointermove', move, true)
    document.addEventListener('pointerout', leaveDocument, true)
    return () => {
      document.removeEventListener('pointermove', move, true)
      document.removeEventListener('pointerout', leaveDocument, true)
      document.body.classList.remove('gripen-cursor-global')
    }
  }, [])

  return <img
    ref={imageRef}
    src="/gripen-cursor.png"
    alt=""
    aria-hidden="true"
    draggable={false}
    className="global-gripen-cursor"
  />
}

function Planner({ onOpenHelp }: { onOpenHelp: () => void }) {
  const floorplan = usePlanner((s) => s.floorplan)
  const startSetup = usePlanner((s) => s.startSetup)

  const [timeEstimatesOpen, setTimeEstimatesOpen] = useState(false)
  const [safetyReportsOpen, setSafetyReportsOpen] = useState(false)
  const [riskOverviewOpen, setRiskOverviewOpen] = useState(false)
  const [simulationOpen, setSimulationOpen] = useState(false)
  const [catalogCollapsed, setCatalogCollapsed] = useState(false)
  const [propertiesCollapsed, setPropertiesCollapsed] = useState(false)
  const [factoryPropertiesOpen, setFactoryPropertiesOpen] = useState(false)
  const [layoutChecksRequest, setLayoutChecksRequest] = useState(0)

  function openNotifications() {
    setFactoryPropertiesOpen(false)
    setPropertiesCollapsed(false)
    setLayoutChecksRequest((request) => request + 1)
  }

  return (
    <div className={`planner-shell${catalogCollapsed ? ' catalog-collapsed' : ''}${propertiesCollapsed ? ' properties-collapsed' : ''}`}>

      <TopBar
        onNewFloor={startSetup}
        onOpenFactoryProperties={() => setFactoryPropertiesOpen(true)}
        onOpenHelp={() => {
          setCatalogCollapsed(false)
          setPropertiesCollapsed(false)
          onOpenHelp()
        }}
        onOpenSimulation={() => setSimulationOpen(true)}
        onOpenTimeEstimates={() => setTimeEstimatesOpen(true)}
        onOpenSafetyReports={() => setSafetyReportsOpen(true)}
        onOpenRiskOverview={() => setRiskOverviewOpen(true)}
        onOpenNotifications={openNotifications}
      />

      <CatalogPanel
        collapsed={catalogCollapsed}
        onToggle={() => setCatalogCollapsed((collapsed) => !collapsed)}
      />

      <FloorCanvas
        floorplan={floorplan}
      />

      {simulationOpen && floorplan && (
        <SimulationView
          floor={floorplan}
          onClose={() => setSimulationOpen(false)}
        />
      )}

      {!simulationOpen && <SupplyChainPanel onOpenSimulation={() => setSimulationOpen(true)} />}
      {timeEstimatesOpen && <TimeEstimatesDialog open onOpenChange={setTimeEstimatesOpen} />}
      {safetyReportsOpen && floorplan && <SafetyReportsDialog projectId={floorplan.id} open onOpenChange={setSafetyReportsOpen} />}
      {riskOverviewOpen && <RiskOverviewDialog open onOpenChange={setRiskOverviewOpen} />}

      <PropertiesPanel
        showFactoryProperties={factoryPropertiesOpen}
        collapsed={propertiesCollapsed}
        onToggle={() => setPropertiesCollapsed((collapsed) => !collapsed)}
        layoutChecksRequest={layoutChecksRequest}
      />

    </div>
  )
}

export default App
