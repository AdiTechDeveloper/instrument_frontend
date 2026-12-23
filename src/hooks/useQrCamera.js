import { useEffect, useRef, useState } from 'react'
import { Html5Qrcode } from 'html5-qrcode'
import toast from 'react-hot-toast'

/**
 * Reads a QR label with the back camera.
 * start() opens the camera inside the element with `elementId` (render that element while `on` is true).
 * The first code read goes to onScan and the camera stops. It also stops when the component unmounts.
 */
export default function useQrCamera(elementId, onScan) {
  const scannerRef = useRef(null)
  const onScanRef = useRef(onScan)
  const [on, setOn] = useState(false)

  useEffect(() => {
    onScanRef.current = onScan
  })

  const stop = async () => {
    const s = scannerRef.current
    scannerRef.current = null
    setOn(false)
    if (s) {
      try {
        await s.stop()
        s.clear()
      } catch {
        /* already stopped */
      }
    }
  }

  const start = () => {
    setOn(true)
    // Start after the element has rendered
    setTimeout(async () => {
      try {
        const scanner = new Html5Qrcode(elementId)
        scannerRef.current = scanner
        await scanner.start(
          { facingMode: 'environment' },
          { fps: 10, qrbox: { width: 220, height: 220 } },
          (text) => {
            stop()
            onScanRef.current(text)
          },
          () => {}
        )
      } catch {
        toast.error('Camera could not start. Allow camera access (the site must be on https or localhost).')
        stop()
      }
    }, 0)
  }

  // Stop the camera when leaving the page
  useEffect(() => () => {
    scannerRef.current?.stop().catch(() => {})
  }, [])

  return { on, start, stop }
}
