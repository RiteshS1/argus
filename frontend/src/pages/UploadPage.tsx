import { useMutation, useQuery } from '@tanstack/react-query'
import { motion } from 'motion/react'
import { useId, useState, type DragEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useNavigate } from 'react-router'

import { Eye } from '../components/ui/Eye'
import { Tip } from '../components/ui/Tip'
import { api } from '../lib/api'
import type { Batch, Profile } from '../lib/types'

const MAX_FILES = 100
const ACCEPT = 'image/jpeg,image/png,image/webp,image/bmp'
const PROFILE_KEYS: Profile[] = ['portrait', 'inspection']

/** Studio home: pick a profile, drop photos (or run a demo batch), see recent batches. */
export function UploadPage() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [profile, setProfile] = useState<Profile>('portrait')
  const [files, setFiles] = useState<File[]>([])

  const goToScan = (batch: Batch) => navigate(`/app/batches/${batch.id}/scan`)
  const upload = useMutation({ mutationFn: () => api.upload(profile, files), onSuccess: goToScan })
  const demo = useMutation({ mutationFn: () => api.demo(profile), onSuccess: goToScan })
  const error = upload.error ?? demo.error
  const busy = upload.isPending || demo.isPending

  return (
    <div className="grid gap-12 xl:grid-cols-[1fr_20rem]">
      <section>
        <h1 className="font-display display-wide text-[clamp(2.2rem,4vw,3.6rem)] leading-[0.95]">{t('upload.title')}</h1>
        <p className="mt-3 max-w-xl text-paper/75">{t('upload.body')}</p>

        <ProfilePicker value={profile} onChange={setProfile} />
        <DropZone files={files} onFiles={setFiles} />

        <div className="mt-8 flex flex-wrap items-center gap-4">
          <button type="button" disabled={files.length === 0 || busy} onClick={() => upload.mutate()} className="btn-primary">
            {upload.isPending ? t('upload.uploading') : t('upload.scan', { count: files.length })}
          </button>
          <Tip label={t('upload.demoTip')}>
            <button type="button" disabled={busy} onClick={() => demo.mutate()} className="btn-ghost">
              {demo.isPending ? t('upload.starting') : t('upload.demo', { profile: t(`profiles.${profile}.name`).toLowerCase() })}
            </button>
          </Tip>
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
  const { t } = useTranslation()
  return (
    <fieldset className="mt-10">
      <legend className="mb-3 font-mono text-xs text-mist">{t('upload.profileLegend')}</legend>
      <div className="grid gap-4 sm:grid-cols-2">
        {PROFILE_KEYS.map((p) => {
          const selected = value === p
          return (
            <label
              key={p}
              className={`group relative cursor-pointer border p-5 transition-colors duration-200 ${
                selected
                  ? 'border-paper bg-coal'
                  : 'border-rule hover:border-paper/60'
              }`}
            >
              <input type="radio" name="profile" value={p} checked={selected} onChange={() => onChange(p)} className="sr-only" />
              <span className="flex items-start justify-between gap-3">
                <span className="font-display display-wide text-2xl">{t('profiles', { returnObjects: true })[p].name}</span>
                <Eye state={selected ? 'looking' : 'closed'} size={26} />
              </span>
              <span className="mt-1 block text-sm text-mist">{t('profiles', { returnObjects: true })[p].example}</span>
              <span className="mt-4 block text-sm text-paper/80">
                <span className="font-mono text-xs text-accent">{t('upload.checksLabel')} </span>
                {t('profiles', { returnObjects: true })[p].checks}
              </span>
            </label>
          )
        })}
      </div>
    </fieldset>
  )
}

function DropZone({ files, onFiles }: { files: File[]; onFiles: (f: File[]) => void }) {
  const { t } = useTranslation()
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
    <motion.div
      onDragOver={(e) => {
        e.preventDefault()
        setHover(true)
      }}
      onDragLeave={() => setHover(false)}
      onDrop={onDrop}
      animate={{ scale: hover ? 1.01 : 1 }}
      className={`mt-6 flex min-h-40 flex-col items-center justify-center gap-3 border-2 border-dashed p-8 text-center transition-colors ${
        hover ? 'border-accent bg-accent/5' : 'border-rule'
      }`}
    >
      <Eye state={hover || files.length ? 'looking' : 'closed'} size={40} />
      <input id={inputId} type="file" multiple accept={ACCEPT} className="sr-only" onChange={(e) => accept(e.target.files)} />
      {files.length === 0 ? (
        <p className="text-paper/75">
          {t('upload.drop', { max: MAX_FILES })}{' '}
          <label htmlFor={inputId} className="cursor-pointer text-accent underline underline-offset-4 hover:text-paper">
            {t('upload.choose')}
          </label>
        </p>
      ) : (
        <p>
          <span className="font-mono text-accent">{t('upload.ready', { count: files.length })}</span>{' '}
          <button type="button" onClick={() => onFiles([])} className="ml-2 text-mist underline underline-offset-4 hover:text-paper">
            {t('upload.clear')}
          </button>
        </p>
      )}
    </motion.div>
  )
}

function RecentBatches() {
  const { t } = useTranslation()
  const { data: batches, isLoading } = useQuery({
    queryKey: ['batches'],
    queryFn: api.batches,
    refetchInterval: 4000, // keep progress counts fresh
  })

  return (
    <aside aria-labelledby="recent-heading">
      <h2 id="recent-heading" className="font-mono text-xs font-normal text-mist">
        {t('upload.recent')}
      </h2>
      {isLoading && <p className="mt-3 text-mist">{t('common.loading')}</p>}
      {batches?.length === 0 && <p className="mt-3 text-sm text-mist">{t('upload.none')}</p>}
      <ul className="mt-3 border-t border-rule">
        {batches?.map((b) => (
          <li key={b.id} className="group border-b border-rule py-4 transition-colors hover:bg-coal/60">
            <div className="flex items-baseline justify-between gap-2">
              <span className="truncate">{b.name}</span>
              <span className="shrink-0 font-mono text-xs text-mist">{t('profiles', { returnObjects: true })[b.profile].name}</span>
            </div>
            <p className="mt-1 font-mono text-xs text-mist">
              {b.status === 'done'
                ? t('upload.flaggedOf', { flagged: b.flagged, total: b.total, reviewed: b.reviewed })
                : b.status === 'failed'
                  ? t('upload.failed')
                  : t('upload.scanning', { done: b.processed, total: b.total })}
            </p>
            <div className="mt-2 flex gap-4 text-sm">
              <Link to={`/app/batches/${b.id}/scan`} className="text-accent hover:underline">
                {t('upload.scanView')}
              </Link>
              {b.status === 'done' && (
                <Link to={`/app/batches/${b.id}/review`} className="text-accent hover:underline">
                  {t('upload.reviewQueue')}
                </Link>
              )}
            </div>
          </li>
        ))}
      </ul>
    </aside>
  )
}
