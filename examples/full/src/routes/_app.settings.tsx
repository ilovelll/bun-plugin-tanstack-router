import { createFileRoute, useBlocker } from '@tanstack/react-router'
import { useState } from 'react'

export const Route = createFileRoute('/_app/settings')({
  component: SettingsComponent,
})

function SettingsComponent() {
  const [name, setName] = useState('')
  const [dirty, setDirty] = useState(false)

  useBlocker({
    shouldBlockFn: () =>
      dirty && !window.confirm('You have unsaved changes. Leave anyway?'),
  })

  return (
    <div>
      <h1>Settings</h1>
      <p>
        Edit the field, then click another nav button: useBlocker asks first.
      </p>
      <input
        placeholder="Display name"
        value={name}
        onChange={(e) => {
          setName(e.target.value)
          setDirty(true)
        }}
      />{' '}
      <button disabled={!dirty} onClick={() => setDirty(false)}>
        Save
      </button>
    </div>
  )
}
