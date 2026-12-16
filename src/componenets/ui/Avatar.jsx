import { useState } from 'react'

const SIZES = { sm: 'h-7 w-7 text-xs', md: 'h-9 w-9 text-sm', lg: 'h-20 w-20 text-2xl' }

/** The user's profile photo; without a photo (or if it fails to load), the first letter of the name. */
export default function Avatar({ user, size = 'md', className = '' }) {
  const [failedUrl, setFailedUrl] = useState(null)
  const url = user?.avatar_url
  const box = `${SIZES[size] ?? SIZES.md} shrink-0 rounded-full ${className}`

  if (url && failedUrl !== url) {
    return <img src={url} alt={user.name} onError={() => setFailedUrl(url)} className={`${box} object-cover`} />
  }
  return (
    <span className={`${box} inline-flex items-center justify-center bg-brand-600 font-semibold text-white`}>
      {user?.name?.charAt(0).toUpperCase()}
    </span>
  )
}
