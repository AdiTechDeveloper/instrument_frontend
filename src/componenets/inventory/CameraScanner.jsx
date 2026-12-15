import { useEffect, useId, useRef } from 'react'
import { Html5Qrcode } from 'html5-qrcode'
import toast from 'react-hot-toast'

/**
 * Phone / laptop camera se QR label padhta hai. Ek code milte hi onScan(text) aur camera band (onClose).
 * Mount hote hi camera chalu, hatte hi band. https ya localhost par hi chalta hai.
 */
export default function CameraScanner({ onScan, onClose }) {
  const id = `qr-${useId().replace(/[^a-zA-Z0-9]/g, '')}`
  const scannerRef = useRef(null)
  // Latest callbacks, taaki camera dobara start na karna pade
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
        /* pehle se band */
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
