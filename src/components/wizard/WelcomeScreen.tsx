import { ArrowRight, Factory, LayoutGrid, Ruler, TriangleAlert } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { FoundryBrand } from '@/components/FoundryBrand'
import { usePlanner } from '@/store'

const HIGHLIGHTS = [
  { icon: Ruler, title: 'Shape your floor', text: 'Set the size and shape of the hall you are planning.' },
  { icon: LayoutGrid, title: 'Place equipment', text: 'Drag machines and utilities onto the floor and rotate them.' },
  { icon: TriangleAlert, title: 'Check the layout', text: 'See clashes, missing clearance and utility gaps as you go.' },
]

/** First screen: what the tool is, and a way in. */
export function WelcomeScreen() {
  const startSetup = usePlanner((s) => s.startSetup)
  const openExample = usePlanner((s) => s.openExample)
  const loadDemoProjects = usePlanner((s) => s.loadDemoProjects)

  return (
    <div className="theme-chrome flex h-screen flex-col">
      <header className="foundry-header relative z-10 flex h-14 items-center border-b px-4 pr-16 shadow-soft">
        <FoundryBrand />
      </header>

      <main className="flex flex-1 items-center overflow-y-auto">
        <div className="mx-auto grid max-w-7xl items-center gap-12 px-6 py-12 lg:grid-cols-2">
          <div>
            <p className="text-xs font-semibold tracking-widest text-(--amber-text) uppercase">
              Production layout planning
            </p>
            <h1 className="mt-3 text-4xl leading-tight font-semibold lg:text-5xl">
              Plan your factory floor, one step at a time.
            </h1>
            <p className="mt-4 max-w-xl text-lg text-muted-foreground">
              Answer a few questions about what you want to plan, then lay out machines on a 2D
              floor and see straight away what fits and what doesn't.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Button
                size="lg"
                className="bg-primary text-primary-foreground hover:bg-primary/90"
                onClick={startSetup}
                autoFocus
              >
                Start planning <ArrowRight />
              </Button>
              <Button size="lg" variant="outline" onClick={openExample}>
                <Factory /> Open an example workshop
              </Button>
            </div>
            <button
              type="button"
              onClick={loadDemoProjects}
              className="mt-3 text-xs text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
            >
              Load the demo projects (Workshop 3)
            </button>

            <ul className="mt-12 grid gap-6 sm:grid-cols-3">
              {HIGHLIGHTS.map(({ icon: Icon, title, text }) => (
                <li key={title}>
                  <Icon className="size-5 text-primary" aria-hidden />
                  <h2 className="mt-2 text-sm font-semibold">{title}</h2>
                  <p className="mt-1 text-sm text-muted-foreground">{text}</p>
                </li>
              ))}
            </ul>
          </div>

          <img
            src="/example-workshop.png"
            alt="Example mechanical workshop layout showing machining, welding, assembly, loading, and support areas"
            className="hidden w-[118%] max-w-none justify-self-center lg:block"
          />
        </div>
      </main>
    </div>
  )
}
