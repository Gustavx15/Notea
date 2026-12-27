import Echo from 'laravel-echo'
import Pusher from 'pusher-js'

declare global {
  interface Window {
    Pusher: typeof Pusher
  }
}

window.Pusher = Pusher

let echoInstance: Echo<'reverb'> | null = null

export function getEcho(): Echo<'reverb'> | null {
  const key = import.meta.env.VITE_REVERB_APP_KEY as string | undefined
  if (!key) return null

  if (!echoInstance) {
    const wsHost = (import.meta.env.VITE_REVERB_HOST as string | undefined) || '127.0.0.1'
    const wsPort = Number(import.meta.env.VITE_REVERB_PORT || 8080)
    const scheme = (import.meta.env.VITE_REVERB_SCHEME as string | undefined) || 'http'

    echoInstance = new Echo({
      broadcaster: 'reverb',
      key,
      wsHost,
      wsPort,
      wssPort: wsPort,
      forceTLS: scheme === 'https',
      enabledTransports: ['ws', 'wss'],
    })
  }

  return echoInstance
}
