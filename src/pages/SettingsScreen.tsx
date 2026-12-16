import { useRef, useState, type ReactNode } from 'react'
import { Icon } from '../components/icons/Icon'
import type { UiIconName } from '../components/icons/paths'
import { askConfirm, showToast } from '../components/overlays'
import { Menu } from '../components/Popover'
import { backupFileName, BackupError, exportBackup, importBackup, readBackup } from '../db/backup'
import { setTheme, useThemeChoice, type ThemeChoice } from '../theme'

// Settings (docs/mock/09-settings-sync.png). Google Drive sync comes in Phase 5 and
// "Install" in Phase 4: their sections are added then.

function Row({ icon, title, text, children }: { icon: UiIconName; title: string; text: string; children: ReactNode }) {
  return (
    <div className="settings-row">
      <Icon name={icon} size={20} className="settings-row-icon" />
      <div className="settings-row-text">
        <div className="settings-row-title">{title}</div>
        <div className="settings-row-hint">{text}</div>
      </div>
      {children}
    </div>
  )
}

const themeNames: Record<ThemeChoice, string> = { system: 'Same as the device', light: 'Light', dark: 'Dark' }

function download(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = name
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function SettingsScreen() {
  const theme = useThemeChoice()
  const [themeMenu, setThemeMenu] = useState<HTMLElement>()
  const [busy, setBusy] = useState(false)
  const fileInput = useRef<HTMLInputElement>(null)

  const onExport = async () => {
    setBusy(true)
    try {
      download(await exportBackup(), backupFileName())
    } catch (error) {
      console.error('Backup failed', error)
      showToast('Could not make the backup')
    } finally {
      setBusy(false)
    }
  }

  const onFile = async (file: File | undefined) => {
    if (!file) return
    setBusy(true)
    try {
      const plan = await readBackup(file)
      if (!plan.pages.length) return showToast('This backup has no pages')
      const parts = [
        plan.added && `${plan.added} new ${plan.added === 1 ? 'page' : 'pages'} will be added.`,
        plan.merged && `${plan.merged} ${plan.merged === 1 ? 'page is' : 'pages are'} already here: the backup is merged into them, and nothing on this device is removed.`,
      ]
      askConfirm({
        title: 'Import this backup?',
        text: parts.filter(Boolean).join(' '),
        confirmLabel: 'Import',
        danger: false,
        onConfirm: () => {
          setBusy(true)
          importBackup(plan)
            .then(() => showToast('Backup imported'))
            .catch((error: unknown) => {
              console.error('Import failed', error)
              showToast('The import stopped: pages imported so far are kept')
            })
            .finally(() => setBusy(false))
        },
      })
    } catch (error) {
      if (!(error instanceof BackupError)) console.error('Reading the backup failed', error)
      showToast(error instanceof BackupError ? error.message : 'Could not read this file')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="settings">
      <h1>Settings</h1>

      <section className="settings-card" aria-labelledby="settings-data">
        <h2 id="settings-data">Your data</h2>
        <Row icon="download" title="Backup" text="One file with every page, including the ones in Trash.">
          <button type="button" className="secondary-button" disabled={busy} onClick={() => void onExport()}>
            Export
          </button>
        </Row>
        <Row icon="file" title="Import" text="An Anota backup. Pages already here are merged, never replaced.">
          <button type="button" className="secondary-button" disabled={busy} onClick={() => fileInput.current?.click()}>
            Import
          </button>
          <input
            ref={fileInput}
            type="file"
            accept=".json,application/json"
            hidden
            onChange={(event) => {
              void onFile(event.target.files?.[0])
              // The same file can be chosen again.
              event.target.value = ''
            }}
          />
        </Row>
      </section>

      <section className="settings-card" aria-labelledby="settings-app">
        <h2 id="settings-app">App</h2>
        <Row icon="sun" title="Appearance" text={`Light, dark or the same as the device. Now: ${themeNames[theme]}.`}>
          <button type="button" className="secondary-button" aria-haspopup="menu" onClick={(event) => setThemeMenu(event.currentTarget)}>
            Switch theme
          </button>
        </Row>
      </section>

      {themeMenu && (
        <Menu
          anchor={themeMenu}
          label="Theme"
          onClose={() => setThemeMenu(undefined)}
          actions={(Object.keys(themeNames) as ThemeChoice[]).map((choice) => ({
            label: themeNames[choice],
            icon: <Icon name={choice === theme ? 'check' : 'blank'} />,
            onSelect: () => setTheme(choice),
          }))}
        />
      )}
    </div>
  )
}
