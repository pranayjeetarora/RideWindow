import { Link } from 'react-router-dom'
import { Seo } from '../components/Seo'
import { APP_NAME } from '../constants'
import { seo } from '../seo'

const POINTS = [
  { title: 'Built for your bike', body: 'A ZX6R wants tight curves and clean pavement. A cruiser wants smooth scenic miles. Picks change with what you ride.' },
  { title: 'Ranked for right now', body: 'Live weather, rush-hour patterns and your time budget decide the order. A great road at 5pm rush hour drops down the list.' },
  { title: 'Photo spots that know the light', body: 'Every spot records which way the camera faces, so the app tells you which ones glow at sunset today.' },
]

export default function Landing() {
  return (
    <>
      <Seo {...seo} path="/" />
      <div data-testid="static-landing" className="rw-grain flex min-h-screen flex-col">
        <div className="mx-auto flex w-full max-w-5xl flex-1 flex-col justify-center px-6 py-16">
          <p className="rw-eyebrow text-primary">{APP_NAME} · Texas</p>
          <h1 className="rw-display mt-3 max-w-3xl text-5xl leading-[1.02] text-foreground sm:text-7xl">You have an hour. Where should you ride?</h1>
          <p className="mt-5 max-w-xl text-lg text-muted-foreground">
            {APP_NAME} picks the best motorcycle route for your bike and the time you have, then hands you off to Google Maps to ride it.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link to="/home" className="inline-flex h-12 items-center rounded-full bg-primary px-6 text-sm font-semibold text-primary-foreground hover:opacity-90">
              Find my ride
            </Link>
            <Link to="/spots" className="inline-flex h-12 items-center rounded-full border border-border px-6 text-sm font-semibold text-foreground hover:bg-white/5">
              Browse photo spots
            </Link>
          </div>
          <div className="mt-14 grid gap-4 sm:grid-cols-3">
            {POINTS.map((p) => (
              <div key={p.title} className="rounded-2xl border border-border bg-card/70 p-5">
                <h2 className="font-semibold text-foreground">{p.title}</h2>
                <p className="mt-2 text-sm text-muted-foreground">{p.body}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </>
  )
}
