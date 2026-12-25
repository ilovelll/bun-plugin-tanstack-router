import { useState } from 'react'

export function Counter() {
  const [count, setCount] = useState(0)
  return (
    <p>
      <button onClick={() => setCount((c) => c + 1)}>
        HMR counter: {count}
      </button>{' '}
      (state survives hot updates in dev)
    </p>
  )
}
