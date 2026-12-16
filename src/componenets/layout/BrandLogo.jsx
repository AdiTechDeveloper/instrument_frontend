// The client's logo (public/logo.svg = full, public/logo-mark.svg = the round emblem only).
// full: "Shreeji Medical · All health care services"; mark: for small spaces (mobile topbar).
// Dark mode: *-dark.svg (light navy text), so it shows on a dark background.
// className = wrapper (placement / show-hide), imgClassName = size.
export default function BrandLogo({ variant = 'full', className = '', imgClassName = '' }) {
  const mark = variant === 'mark'
  const src = mark ? '/logo-mark' : '/logo'
  const alt = mark ? 'Shreeji Medical' : 'Shreeji Medical, all health care services'
  const size = `${mark ? 'h-9 w-9' : 'h-10 w-auto'} ${imgClassName}`
  return (
    <span className={className}>
      <img src={`${src}.svg`} alt={alt} className={`${size} dark:hidden`} />
      <img src={`${src}-dark.svg`} alt={alt} className={`${size} hidden dark:block`} />
    </span>
  )
}
