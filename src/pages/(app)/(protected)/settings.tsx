import { signOut, useUser } from 'deepspace'
import { Button } from '@/components/ui'
import AppearanceSettings from '../../../components/AppearanceSettings'

export default function SettingsPage() {
  const { user } = useUser()

  return (
    <div className="rw-grain min-h-full text-foreground">
      <div className="mx-auto max-w-2xl space-y-6 px-4 pb-16 pt-6">
        <header>
          <p className="rw-eyebrow text-primary">Settings</p>
          <h1 className="rw-display rw-title mt-1 text-3xl sm:text-4xl">Make it yours</h1>
        </header>

        <AppearanceSettings />

        <section className="rounded-2xl border border-border bg-card p-6">
          <h2 className="mb-4 text-lg font-semibold">Your account</h2>

          <dl className="space-y-3 text-sm">
            <div>
              <dt className="text-muted-foreground">Name</dt>
              <dd className="text-foreground">{user?.name ?? '-'}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Email</dt>
              <dd className="text-foreground">{user?.email ?? '-'}</dd>
            </div>
          </dl>

          <Button variant="secondary" className="mt-6" onClick={() => signOut()}>
            Sign out
          </Button>
        </section>
      </div>
    </div>
  )
}
