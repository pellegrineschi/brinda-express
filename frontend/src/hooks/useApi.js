import { useCallback, useEffect, useState } from 'react'
import { getData } from '../services/api.js'

export function useApi(path) {
  const [attempt, setAttempt] = useState(0)
  const [result, setResult] = useState(null)
  const key = `${path}:${attempt}`

  useEffect(() => {
    const controller = new AbortController()

    async function load() {
      try {
        const data = await getData(path, controller.signal)
        if (!controller.signal.aborted) setResult({ key, data, error: null })
      } catch (error) {
        if (!controller.signal.aborted) setResult({ key, data: null, error })
      }
    }

    load()
    // Una respuesta vieja no puede reemplazar los filtros que elegimos después.
    return () => controller.abort()
  }, [path, key])

  const retry = useCallback(() => setAttempt((value) => value + 1), [])
  const current = result?.key === key
  return {
    data: current ? result.data : null,
    error: current ? result.error : null,
    loading: !current,
    retry,
  }
}
