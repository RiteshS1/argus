import { useMutation, useQuery } from '@tanstack/react-query'
import { useId, useState, type DragEvent } from 'react'
import { Link, useNavigate } from 'react-router'

import { api } from '../lib/api'
import { PROFILES } from '../lib/labels'
import type { Batch, Profile } from '../lib/types'

const MAX_FILES = 100
const ACCEPT = 'image/jpeg,image/png,image/webp,image/bmp'

/** Home: pick a profile, drop images (or use a demo batch), see recent batches. */
export function UploadPage() {
  const navigate = useNavigate()
  const [profile, setProfile] = useState<Profile>('portrait')
  const [files, setFiles] = useState<File[]>([])

  const goToScan = (batch: Batch) => navigate(`/batches/${batch.id}/scan`)
  const upload = useMutation({ mutationFn: () => api.upload(profile, files), onSuccess: goToScan })
  const demo = useMutation({ mutationFn: () => api.demo(profile), onSuccess: goToScan })
  const error = upload.error ?? demo.error
  const busy = upload.isPending || demo.isPending

  return (
    <div className="mx-auto grid max-w-6xl gap-10 px-4 py-10 sm:px-8 lg:grid-cols-[1fr_22rem]">
      <section>
        <h1 className="text-4xl font-semibold leading-tight sm:text-5xl">
          Find the photos that need a second look.
        </h1>
        <p className="mt-4 max-w-xl text-mist">
          Argus scores every image in a batch, flags the ones likely to have a problem, and learns
          from your review decisions.
        </p>

        <ProfilePicker value={profile} onChange={setProfile} />
        <DropZone files={files} onFiles={setFiles} />

        <div className="mt-6 flex flex-wrap items-center gap-3">
          <button
            type="button"
            disabled={files.length === 0 || busy}
            onClick={() => upload.mutate()}
            className="rounded-md bg-scan px-5 py-2.5 font-medium text-ink transition-opacity disabled:opacity-40"
          >
            {upload.isPending ? 'Uploading…' : files.length ? `Scan ${files.length} images` : 'Scan images'}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => demo.mutate()}
            className="rounded-md border border-rule px-5 py-2.5 text-paper hover:border-scan disabled:opacity-40"
          >
            {demo.isPending ? 'Starting…' : `Try the ${PROFILES[profile].name.toLowerCase()} demo`}
          </button>
        </div>
        {error && (
          <p role="alert" className="mt-4 text-flag">
            {error.message}
          </p>
        )}
      </section>

      <RecentBatches />
    </div>
  )
}

function ProfilePicker({ value, onChange }: { value: Profile; onChange: (p: Profile) => void }) {
  return (
    <fieldset className="mt-8">
      <legend className="mb-3 text-sm text-mist">What are you checking?</legend>
      <div className="grid gap-3 sm:grid-cols-2">
        {(Object.keys(PROFILES) as Profile[]).map((p) => (
          <label
            key={p}
            className={`cursor-pointer rounded-lg border p-4 transition-colors ${
              value === p ? 'border-scan bg-panel' : 'border-rule hover:border-mist'
            }`}
          >
            <input
              type="radio"
              name="profile"
              value={p}
              checked={value === p}
              onChange={() => onChange(p)}
              className="sr-only"
            />
            <span className="font-display text-lg font-medium">{PROFILES[p].name}</span>
            <span className="mt-1 block text-sm text-mist">{PROFILES[p].example}</span>
            <span className="mt-3 block text-sm">Checks: {PROFILES[p].checks}</span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}

function DropZone({ files, onFiles }: { files: File[]; onFiles: (f: File[]) => void }) {
  const inputId = useId()
  const [hover, setHover] = useState(false)
  const accept = (list: FileList | null) =>
    onFiles([...(list ?? [])].filter((f) => f.type.startsWith('image/')).slice(0, MAX_FILES))

  const onDrop = (e: DragEvent) => {
    e.preventDefault() // stop the browser from opening the dropped file
    setHover(false)
    accept(e.dataTransfer.files)
  }

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault()
        setHover(true)
      }}
      onDragLeave={() => setHover(false)}
      onDrop={onDrop}
      className={`mt-6 rounded-lg border-2 border-dashed p-8 text-center transition-colors ${
        hover ? 'border-scan bg-panel' : 'border-rule'
      }`}
    >
      <input
        id={inputId}
        type="file"
        multiple
        accept={ACCEPT}
        className="sr-only"
        onChange={(e) => accept(e.target.files)}
      />
      {files.length === 0 ? (
        <p className="text-mist">
          Drop up to {MAX_FILES} images here, or{' '}
          <label htmlFor={inputId} className="cursor-pointer text-scan underline underline-offset-4">
            choose files
          </label>
          .
        </p>
      ) : (
        <p>
          <span className="font-mono">{files.length}</span> images ready.{' '}
          <button type="button" onClick={() => onFiles([])} className="text-mist underline underline-offset-4">
            Clear
          </button>
        </p>
      )}
    </div>
  )
}

function RecentBatches() {
  const { data: batches, isLoading } = useQuery({
    queryKey: ['batches'],
    queryFn: api.batches,
    refetchInterval: 4000, // keep progress counts fresh
  })

  return (
    <aside aria-labelledby="recent-heading">
      <h2 id="recent-heading" className="text-lg font-medium">
        Recent batches
      </h2>
      {isLoading && <p className="mt-3 text-mist">Loading…</p>}
      {batches?.length === 0 && (
        <p className="mt-3 text-mist">No batches yet. Start with a demo batch to see a scan.</p>
      )}
      <ul className="mt-3 divide-y divide-rule border-y border-rule">
        {batches?.map((b) => (
          <li key={b.id} className="py-3">
            <div className="flex items-baseline justify-between gap-2">
              <span className="truncate">{b.name}</span>
              <span className="shrink-0 text-sm text-mist">{PROFILES[b.profile].name}</span>
            </div>
            <p className="mt-1 text-sm text-mist">
              {b.status === 'done' ? (
                <>
                  <span className="font-mono text-flag">{b.flagged}</span> flagged of{' '}
                  <span className="font-mono">{b.total}</span>, {b.reviewed} reviewed
                </>
              ) : (
                <>
                  {b.status === 'failed' ? 'Failed' : 'Scanning'}{' '}
                  <span className="font-mono">
                    {b.processed}/{b.total}
                  </span>
                </>
              )}
            </p>
            <div className="mt-2 flex gap-4 text-sm">
              <Link to={`/batches/${b.id}/scan`} className="text-scan hover:underline">
                Scan view
              </Link>
              {b.status === 'done' && (
                <Link to={`/batches/${b.id}/review`} className="text-scan hover:underline">
                  Review queue
                </Link>
              )}
            </div>
          </li>
        ))}
      </ul>
    </aside>
  )
}
