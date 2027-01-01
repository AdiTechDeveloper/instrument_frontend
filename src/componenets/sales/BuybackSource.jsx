import { Link } from 'react-router-dom'

/** Where an old machine of a buyback came from: its repair job, or a direct exchange (still to collect, or taken in). */
export default function BuybackSource({ machine }) {
  if (machine.repair_id) {
    return <Link to={`/repairs/${machine.repair_id}`} className="link-action">repair #{machine.repair_id}</Link>
  }
  return (
    <>
      <Link to={`/movements/${machine.exchange_id}`} className="link-action">direct exchange</Link>
      {machine.to_collect && <span className="badge ml-1 bg-amber-50 text-amber-700">to collect</span>}
    </>
  )
}
