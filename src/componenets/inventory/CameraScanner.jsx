import { useEffect, useId, useRef } from 'react'
import { Html5Qrcode } from 'html5-qrcode'
import toast from 'react-hot-toast'

/**
 * Reads a QR label with the phone / laptop camera. On the first code: onScan(text) and the camera stops (onClose).
 * The camera starts on mount and stops on unmount. Works only on https or localhost.
 */
export default function CameraScanner({ onScan, onClose }) {
  const id = `qr-${useId().replace(/[^a-zA-Z0-9]/g, '')}`
  const scannerRef = useRef(null)
  // Latest callbacks, so the camera does not have to restart
  const handlers = useRef({ onScan, onClose })
  useEffect(() => {
    handlers.current = { onScan, onClose }
  })

  useEffect(() => {
    let stopped = false
    const scanner = new Html5Qrcode(id)
    scannerRef.current = scanner

    const stop = async () => {
      if (stopped) return
      stopped = true
      try {
        await scanner.stop()
        scanner.clear()
      } catch {
        /* already stopped */
      }
    }

    scanner
      .start(
        { facingMode: 'environment' },
        { fps: 10, qrbox: { width: 220, height: 220 } },
        (text) => {
          stop()
          handlers.current.onScan(text)
          handlers.current.onClose()
        },
        () => {}
      )
      .catch(() => {
        toast.error('Camera could not start. Allow camera access (the site must be on https or localhost).')
        handlers.current.onClose()
      })

    return () => {
      stop()
    }
  }, [id])

  return <div id={id} className="mt-3 max-w-sm overflow-hidden rounded-lg" />
}
