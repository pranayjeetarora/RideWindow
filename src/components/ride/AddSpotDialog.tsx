import { useState } from 'react'
import { useMutations, useR2Files } from 'deepspace'
import { Camera, Crosshair } from 'lucide-react'
import { Button, Input, Label, Modal, Textarea, useToast } from '@/components/ui'
import { callAction } from '../../lib/actions'
import { compassLabel, regionFor } from '../../lib/geo'
import { getHere } from '../../hooks/useLocation'
import type { SpotRow } from '../../hooks/useRideData'
import { compressImage } from '../../lib/image'
import { spotVerdict } from '../../lib/sun'
import type { LngLat } from '../../lib/types'
import RideMap from './RideMap'
import { cn } from '../../lib/utils'

const DIRS = [0, 45, 90, 135, 180, 225, 270, 315]

interface Props {
  open: boolean
  onClose: () => void
  start: LngLat
  admin?: boolean
  editing?: SpotRow
}

export default function AddSpotDialog({ open, onClose, start, admin = false, editing }: Props) {
  const { createConfirmed, ready } = useMutations<Record<string, unknown>>('spots')
  const { upload, isUploading } = useR2Files({ scope: 'app' })
  const { success, error } = useToast()
  const [name, setName] = useState(editing?.name ?? '')
  const [note, setNote] = useState(editing?.note ?? '')
  const [facing, setFacing] = useState(editing?.facing ?? 270)
  const [pin, setPin] = useState<LngLat | null>(editing ? [editing.lng, editing.lat] : null)
  const [file, setFile] = useState<File | null>(null)
  const [busy, setBusy] = useState(false)

  const reset = () => {
    setName('')
    setNote('')
    setFacing(270)
    setPin(null)
    setFile(null)
  }

  const locate = () => {
    getHere().then(
      (pos) => setPin([pos.lng, pos.lat]),
      (e: Error) => error(e.message),
    )
  }

  const submit = async () => {
    if (!pin || !name.trim()) return
    setBusy(true)
    try {
      let photoUrl: string | undefined
      if (file) {
        const blob = await compressImage(file)
        const res = await upload(blob, `${name.trim().slice(0, 40)}.jpg`)
        if (!res.success || !res.url) throw new Error(res.error ?? 'Photo upload failed')
        photoUrl = res.url
      }
      const fields = {
        name: name.trim().slice(0, 60),
        note: note.trim().slice(0, 280),
        lat: Number(pin[1].toFixed(5)),
        lng: Number(pin[0].toFixed(5)),
        facing,
        ...(photoUrl ? { photoUrl } : {}),
      }
      if (admin) {
        const res = await callAction('saveSpot', { id: editing?.id, ...fields })
        if (!res.ok) throw new Error(res.error)
      } else {
        await createConfirmed({ ...fields, region: regionFor(pin[1], pin[0]) })
      }
      success(editing ? 'Spot updated' : 'Spot added', 'Everyone can see it now.')
      if (!editing) reset()
      onClose()
    } catch (e) {
      error('Could not add spot', e instanceof Error ? e.message : undefined)
    } finally {
      setBusy(false)
    }
  }

  const verdict = pin ? spotVerdict(facing, pin[1], pin[0], new Date()) : null

  return (
    <Modal open={open} onClose={onClose} size="lg" aria-label={editing ? 'Edit photo spot' : 'Add a photo spot'}>
      <div className="space-y-4 overflow-y-auto p-5">
        <div>
          <h2 className="rw-display text-2xl text-foreground">{editing ? 'Edit photo spot' : 'Add a photo spot'}</h2>
          <p className="text-sm text-muted-foreground">Tap the map where you parked. The direction your camera faces decides when the light is best.</p>
        </div>
        <div className="relative h-52 overflow-hidden rounded-xl border border-border">
          <RideMap pins={pin ? [{ id: 'pick', lng: pin[0], lat: pin[1], tone: 'pick' }] : []} focus={pin ? [pin] : [start]} onMapClick={setPin} />
          <button type="button" onClick={locate} className="absolute right-2 top-2 inline-flex items-center gap-1 rounded-lg bg-background/90 px-2 py-1 text-xs font-semibold text-foreground">
            <Crosshair className="size-3.5" aria-hidden /> I am here
          </button>
          {!pin && <div className="pointer-events-none absolute inset-x-0 bottom-2 text-center text-xs font-semibold text-foreground drop-shadow">Tap to drop a pin</div>}
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="spot-name">Name</Label>
            <Input id="spot-name" value={name} maxLength={60} onChange={(e) => setName(e.target.value)} placeholder="Lake overlook on FM 4" />
          </div>
          <div className="space-y-1.5">
            <Label>Camera faces {compassLabel(facing)}</Label>
            <div className="grid grid-cols-8 gap-1">
              {DIRS.map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setFacing(d)}
                  className={cn('h-9 rounded-md border text-xs font-semibold', facing === d ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-card text-muted-foreground')}
                >
                  {compassLabel(d)}
                </button>
              ))}
            </div>
          </div>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="spot-note">Tip for other riders</Label>
          <Textarea id="spot-note" value={note} maxLength={280} rows={2} onChange={(e) => setNote(e.target.value)} placeholder="Wide gravel pullout. Watch the drop-off." />
        </div>
        <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-dashed border-border p-3 text-sm text-muted-foreground hover:border-primary">
          <Camera className="size-5" aria-hidden />
          <span className="flex-1 truncate">{file ? file.name : editing?.photoUrl ? 'Replace the photo (optional)' : 'Add a photo (optional)'}</span>
          <input type="file" accept="image/*" className="sr-only" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
        </label>
        {verdict && (
          <p className="text-xs text-muted-foreground">
            Today this spot reads as <span className="font-semibold text-primary">{verdict.label}</span>. {verdict.detail}
          </p>
        )}
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={submit} disabled={(!admin && !ready) || !pin || !name.trim()} loading={busy || isUploading}>
            {editing ? 'Save spot' : 'Add spot'}
          </Button>
        </div>
      </div>
    </Modal>
  )
}
