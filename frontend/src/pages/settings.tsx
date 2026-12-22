import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { forgetAllAttempts } from '../api/attempts'
import { api, type Schemas } from '../api/client'
import { useCatalog, useSyncProblems } from '../api/catalog'
import { useConfig } from '../api/config'
import { Page } from '../components/layout/page'
import { Section } from '../components/layout/section'
import { Button } from '../components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '../components/ui/dialog'
import { EmptyState } from '../components/ui/empty-state'
import { Spinner } from '../components/ui/spinner'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../components/ui/table'
import { useToast } from '../components/ui/use-toast'
import { stopRecording } from '../lib/recorder'
import { readStorage, writeStorage } from '../lib/storage'
import { formatDateTime } from '../lib/time'

type Backup = Schemas['BackupOut']

const KIND = { daily: 'Daily', 'before-restore': 'Before restore' }
// survives the reload after a restore, so the page can say it worked
const RESTORED_KEY = 'rodeo.restoredFrom'

const plural = (n: number, word: string) => `${n.toLocaleString()} ${word}${n === 1 ? '' : 's'}`
const size = (bytes: number) =>
  bytes < 1_000_000 ? `${Math.max(1, Math.round(bytes / 1000))} KB` : `${(bytes / 1_000_000).toFixed(1)} MB`

export default function SettingsPage() {
  const config = useConfig().data
  return (
    <Page title="Settings">
      {config?.demo ? (
        <p className="max-w-[68ch] text-body text-ink-subtle">
          Backups, syncing from LeetCode and deleting all data are turned off in the demo. Run Rodeo yourself to use
          them.
        </p>
      ) : (
        config && (
          <div className="grid gap-12">
            <Backups />
            <Catalog />
            <DangerZone />
          </div>
        )
      )}
    </Page>
  )
}

function Backups() {
  const toast = useToast()
  const queryClient = useQueryClient()
  const backups = useQuery({ queryKey: ['backups'], queryFn: () => api<Backup[]>('/backups') })
  const [chosen, setChosen] = useState<Backup | null>(null)
  const [deleting, setDeleting] = useState<Backup | null>(null)

  useEffect(() => {
    const from = readStorage(RESTORED_KEY)
    if (from) {
      writeStorage(RESTORED_KEY, null)
      toast(`Restored the backup from ${from}`)
    }
  }, [toast])

  const deleteMut = useMutation({
    mutationFn: (name: string) => api(`/backups/${encodeURIComponent(name)}`, { method: 'DELETE' }),
    onSuccess: () => {
      toast('Backup deleted')
      setDeleting(null)
      queryClient.invalidateQueries({ queryKey: ['backups'] })
    },
  })

  return (
    <Section title="Backups">
      <p className="mb-4 max-w-[68ch] text-body text-ink-subtle">
        Rodeo backs up your data and recordings once a day when something changed, and keeps the last 10. Restoring
        one puts everything back the way it was then; what you have now is saved as a backup first, so you can undo it.
      </p>
      {backups.isError ? (
        <EmptyState
          message={`Your backups didn't load: ${backups.error.message}`}
          action={<Button onClick={() => backups.refetch()}>Try again</Button>}
        />
      ) : backups.data?.length === 0 ? (
        <EmptyState message="No backups yet. The first one is made in the background within the hour." />
      ) : (
        backups.data && (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Taken</TableHead>
                <TableHead className="max-md:hidden">Kind</TableHead>
                <TableHead className="text-right">Attempts</TableHead>
                <TableHead className="text-right max-md:hidden">Recordings</TableHead>
                <TableHead className="text-right max-md:hidden">Size</TableHead>
                <TableHead className="w-40">
                  <span className="sr-only">Actions</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {backups.data.map((backup) => (
                <TableRow key={backup.name}>
                  <TableCell className="text-ink">
                    {formatDateTime(backup.created_at)}
                    <span className="block text-caption text-ink-subtle md:hidden">{KIND[backup.kind]}</span>
                  </TableCell>
                  <TableCell className="text-ink-subtle max-md:hidden">{KIND[backup.kind]}</TableCell>
                  <TableCell className="text-right text-ink-muted">{backup.attempts.toLocaleString()}</TableCell>
                  <TableCell className="text-right text-ink-muted max-md:hidden">{backup.recordings.toLocaleString()}</TableCell>
                  <TableCell className="text-right text-ink-subtle max-md:hidden">{size(backup.size_bytes)}</TableCell>
                  <TableCell className="text-right">
                    <div className="flex items-center justify-end gap-2">
                      <Button onClick={() => setChosen(backup)}>Restore</Button>
                      <Button variant="ghost" onClick={() => setDeleting(backup)}>Delete</Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )
      )}
      <RestoreDialog backup={chosen} onClose={() => setChosen(null)} />
      <DeleteBackupDialog
        backup={deleting}
        mutation={deleteMut}
        onClose={() => {
          deleteMut.reset()
          setDeleting(null)
        }}
      />
    </Section>
  )
}

/** Confirm, then a spinner while the server swaps the data in, then a reload so every screen shows the restored data. */
function RestoreDialog({ backup, onClose }: { backup: Backup | null; onClose: () => void }) {
  const restore = useMutation({
    mutationFn: async (name: string) => {
      await stopRecording() // a running recording would block the reload and upload into the restored data
      return api<Backup>(`/backups/${encodeURIComponent(name)}/restore`, { method: 'POST' })
    },
    onSuccess: () => {
      forgetAllAttempts()
      writeStorage(RESTORED_KEY, formatDateTime(backup!.created_at))
      window.location.reload()
    },
  })
  // stays put while restoring and through the reload that follows
  const busy = restore.isPending || restore.isSuccess

  return (
    <Dialog
      open={!!backup}
      onOpenChange={(open) => {
        if (open || busy) return
        restore.reset()
        onClose()
      }}
    >
      <DialogContent showCloseButton={!busy}>
        {busy ? (
          <div className="flex items-center gap-3 py-2" aria-live="polite">
            <Spinner className="size-5 text-ink-subtle" />
            <div>
              <DialogTitle>Restoring backup…</DialogTitle>
              <DialogDescription>This takes a few seconds. The page reloads when it's done.</DialogDescription>
            </div>
          </div>
        ) : (
          backup && (
            <>
              <DialogHeader>
                <DialogTitle>Restore this backup?</DialogTitle>
                <DialogDescription>
                  Everything goes back to {formatDateTime(backup.created_at)}: {plural(backup.attempts, 'attempt')} and{' '}
                  {plural(backup.recordings, 'recording')}. What you have now is saved as a backup first, so you can undo
                  this.
                </DialogDescription>
              </DialogHeader>
              {restore.isError && <p className="text-caption text-hard">Restore failed: {restore.error.message}</p>}
              <DialogFooter>
                <Button variant="ghost" onClick={onClose}>
                  Cancel
                </Button>
                <Button variant="primary" onClick={() => restore.mutate(backup.name)}>
                  {restore.isError ? 'Try again' : 'Restore backup'}
                </Button>
              </DialogFooter>
            </>
          )
        )}
      </DialogContent>
    </Dialog>
  )
}

function DeleteBackupDialog({
  backup,
  mutation,
  onClose,
}: {
  backup: Backup | null
  mutation: ReturnType<typeof useMutation<unknown, Error, string>>
  onClose: () => void
}) {
  return (
    <Dialog
      open={!!backup}
      onOpenChange={(open) => {
        if (open || mutation.isPending) return
        onClose()
      }}
    >
      <DialogContent showCloseButton={!mutation.isPending}>
        {backup && (
          <>
            <DialogHeader>
              <DialogTitle>Delete this backup?</DialogTitle>
              <DialogDescription>
                The backup from {formatDateTime(backup.created_at)} ({size(backup.size_bytes)}) will be permanently
                deleted.
              </DialogDescription>
            </DialogHeader>
            {mutation.isError && <p className="text-caption text-hard">Delete failed: {mutation.error.message}</p>}
            <DialogFooter>
              <Button variant="ghost" onClick={onClose} disabled={mutation.isPending}>
                Cancel
              </Button>
              <Button variant="danger" onClick={() => mutation.mutate(backup.name)} disabled={mutation.isPending}>
                {mutation.isPending ? 'Deleting…' : mutation.isError ? 'Try again' : 'Delete backup'}
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}

function Catalog() {
  const catalog = useCatalog()
  const sync = useSyncProblems()
  return (
    <Section
      title="Problem catalog"
      action={
        <Button onClick={() => sync.mutate()} disabled={sync.isPending}>
          {sync.isPending && <Spinner />}
          {sync.isPending ? 'Syncing…' : 'Sync from LeetCode'}
        </Button>
      }
    >
      <p className="max-w-[68ch] text-body text-ink-subtle">
        {catalog.data &&
          (catalog.data.synced_at
            ? `${plural(catalog.data.problems, 'problem')} from LeetCode, last synced ${formatDateTime(catalog.data.synced_at)}.`
            : `${plural(catalog.data.problems, 'problem')}. Sync to load LeetCode's full list.`)}{' '}
        {sync.isPending && 'Syncing takes about 20 seconds.'}
      </p>
      {sync.isError && <p className="mt-2 text-caption text-hard">Sync failed: {sync.error.message}</p>}
    </Section>
  )
}

const RESET_KEY = 'rodeo.didReset'

function DangerZone() {
  const toast = useToast()
  const [open, setOpen] = useState(false)

  useEffect(() => {
    const did = readStorage(RESET_KEY)
    if (did) {
      writeStorage(RESET_KEY, null)
      toast('All data has been deleted')
    }
  }, [toast])

  const reset = useMutation({
    mutationFn: async () => {
      await stopRecording()
      return api('/backups/reset', { method: 'POST' })
    },
    onSuccess: () => {
      forgetAllAttempts()
      writeStorage(RESET_KEY, '1')
      window.location.reload()
    },
  })

  const busy = reset.isPending || reset.isSuccess

  return (
    <Section title="Danger zone">
      <p className="mb-4 max-w-[68ch] text-body text-ink-subtle">
        Permanently delete all your data: problems, attempts, recordings and backups. This cannot be undone.
      </p>
      <Button variant="danger" onClick={() => setOpen(true)}>
        Delete all data
      </Button>
      <Dialog
        open={open}
        onOpenChange={(o) => {
          if (o || busy) return
          reset.reset()
          setOpen(false)
        }}
      >
        <DialogContent showCloseButton={!busy}>
          {busy ? (
            <div className="flex items-center gap-3 py-2" aria-live="polite">
              <Spinner className="size-5 text-ink-subtle" />
              <div>
                <DialogTitle>Deleting all data…</DialogTitle>
                <DialogDescription>This takes a moment. The page reloads when it's done.</DialogDescription>
              </div>
            </div>
          ) : (
            <>
              <DialogHeader>
                <DialogTitle>Delete all data?</DialogTitle>
                <DialogDescription>
                  This permanently deletes every problem, attempt, recording and backup. There is no way to undo this.
                </DialogDescription>
              </DialogHeader>
              {reset.isError && <p className="text-caption text-hard">Reset failed: {reset.error.message}</p>}
              <DialogFooter>
                <Button
                  variant="ghost"
                  onClick={() => {
                    reset.reset()
                    setOpen(false)
                  }}
                >
                  Cancel
                </Button>
                <Button variant="danger" onClick={() => reset.mutate()}>
                  {reset.isError ? 'Try again' : 'Delete everything'}
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </Section>
  )
}
