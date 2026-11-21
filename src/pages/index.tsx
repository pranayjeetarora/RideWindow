import { Link } from 'react-router-dom'
import { Seo } from '../components/Seo'
import Logo from '../components/Logo'
import { APP_NAME } from '../constants'
import { SEED_ROUTES, SEED_SPOTS } from '../data/seed'
import { seo } from '../seo'

const POINTS = [
  { title: 'Built for your bike', body: 'A sport bike wants clean, open pavement. A naked bike wants turns. A cruiser wants smooth scenic miles. Picks change with what you ride.' },
  { title: 'Ranked for right now', body: 'Live weather, rush-hour patterns and your time budget decide the order. A great road at 5pm rush hour drops down the list.' },
  { title: 'Photo spots that know the light', body: 'Every spot records which way the camera faces, so the app tells you which ones glow at sunset today.' },
]

const STATS = [
  { value: String(SEED_ROUTES.length), label: 'Texas routes' },
  { value: String(SEED_SPOTS.length), label: 'Photo spots' },
  { value: 'Live', label: 'Weather and traffic' },
]

export default function Landing() {
  return (
    <>
      <Seo {...seo} path="/" />
      <div data-testid="static-landing" className="rw-grain flex min-h-screen flex-col overflow-hidden">
        <div className="mx-auto grid w-full max-w-6xl flex-1 items-center gap-10 px-6 py-16 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,0.7fr)]">
          <div>
            <p className="rw-eyebrow text-primary">{APP_NAME} · Texas</p>
            <h1 className="rw-display mt-3 max-w-3xl text-5xl leading-[1.02] text-foreground sm:text-7xl">
              You have an hour. <span className="rw-title">Where should you ride?</span>
            </h1>
            <p className="mt-5 max-w-xl text-lg text-muted-foreground">
              {APP_NAME} picks the best motorcycle route for your bike and the time you have, then hands you off to Google Maps to ride it.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link to="/home" className="inline-flex h-12 items-center rounded-full bg-primary px-7 text-sm font-semibold text-primary-foreground">
                Find my ride
              </Link>
              <Link to="/spots" className="inline-flex h-12 items-center rounded-full border border-border bg-card/60 px-7 text-sm font-semibold text-foreground backdrop-blur transition-colors hover:border-primary/50">
                Browse photo spots
              </Link>
            </div>
            <dl className="mt-10 flex flex-wrap gap-x-10 gap-y-4">
              {STATS.map((s) => (
                <div key={s.label}>
                  <dt className="rw-eyebrow text-muted-foreground">{s.label}</dt>
                  <dd className="rw-display rw-title text-3xl">{s.value}</dd>
                </div>
              ))}
            </dl>
          </div>
          <div className="relative mx-auto hidden w-full max-w-xs lg:block" aria-hidden>
            <div className="absolute inset-0 -z-10 rounded-full bg-primary/25 blur-3xl" />
            <Logo className="w-full drop-shadow-[0_20px_50px_rgba(0,0,0,0.5)]" />
          </div>
        </div>
        <div className="mx-auto grid w-full max-w-6xl gap-4 px-6 pb-16 sm:grid-cols-3">
          {POINTS.map((p) => (
            <div key={p.title} className="rw-lift rounded-2xl border border-border bg-card/70 p-5 backdrop-blur">
              <span className="block h-1 w-10 rounded-full bg-primary" />
              <h2 className="mt-3 font-semibold text-foreground">{p.title}</h2>
              <p className="mt-2 text-sm text-muted-foreground">{p.body}</p>
            </div>
          ))}
        </div>
      </div>
    </>
  )
}
