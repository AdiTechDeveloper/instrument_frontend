export default function FormCheckbox({ label, registration }) {
  return (
    <label className="flex items-center gap-2 text-sm font-medium">
      <input type="checkbox" className="h-4 w-4" {...registration} />
      {label}
    </label>
  )
}