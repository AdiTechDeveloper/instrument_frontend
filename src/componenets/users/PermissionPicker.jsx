export default function PermissionPicker({ modules, special = [], rolePermissions, value, onChange, canGrant }) {
  const selected = new Set(value)

  // Saare modules ke actions ek jagah (view, create, update, delete)
  const actions = [...new Set(modules.flatMap((m) => m.permissions.map((p) => p.action)))]

  const toggle = (name) =>
    onChange(selected.has(name) ? value.filter((v) => v !== name) : [...value, name])

  return (
    <div className="space-y-3">
    <div className="overflow-x-auto rounded-lg border">
      <table className="w-full text-sm">
        <thead className="bg-slate-50 text-xs text-slate-500 uppercase">
          <tr>
            <th className="px-3 py-2 text-left font-medium">Module</th>
            {actions.map((a) => (
              <th key={a} className="px-3 py-2 text-center font-medium">
                {a}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {modules.map((m) => (
            <tr key={m.module} className="border-t">
              <td className="px-3 py-2 font-medium capitalize">{m.module.replace(/[-_]/g, ' ')}</td>

              {actions.map((a) => {
                const perm = m.permissions.find((p) => p.action === a)
                if (!perm) {
                  return (
                    <td key={a} className="px-3 py-2 text-center text-slate-300">
                      –
                    </td>
                  )
                }

                const inRole = rolePermissions.has(perm.name)
                const grantable = canGrant(perm.name)

                return (
                  <td key={a} className="px-3 py-2 text-center">
                    <input
                      type="checkbox"
                      className="h-4 w-4 accent-brand-600 disabled:opacity-50"
                      checked={inRole || selected.has(perm.name)}
                      disabled={inRole || !grantable}
                      onChange={() => toggle(perm.name)}
                      title={
                        inRole
                          ? 'Included in role'
                          : !grantable
                            ? "You can't grant this permission"
                            : ''
                      }
                    />
                  </td>
                )
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>

      {/* Special permissions: kisi role mein default nahi, sirf extra ke taur par */}
      {special.length > 0 && (
        <div className="rounded-lg border">
          <p className="border-b bg-slate-50 px-3 py-2 text-xs font-medium text-slate-500 uppercase">
            Special permissions
          </p>
          <div className="divide-y">
            {special.map((p) => {
              const inRole = rolePermissions.has(p.name)
              const grantable = canGrant(p.name)
              return (
                <label
                  key={p.name}
                  className={`flex items-start gap-3 px-3 py-2 text-sm ${inRole || !grantable ? 'opacity-60' : 'cursor-pointer'}`}
                  title={inRole ? 'Included in role' : !grantable ? "You can't grant this permission" : ''}
                >
                  <input
                    type="checkbox"
                    className="mt-0.5 h-4 w-4 accent-brand-600"
                    checked={inRole || selected.has(p.name)}
                    disabled={inRole || !grantable}
                    onChange={() => toggle(p.name)}
                  />
                  <span>
                    <span className="font-medium">{p.description}</span>
                    <span className="block text-xs text-slate-400">{p.name}</span>
                  </span>
                </label>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}