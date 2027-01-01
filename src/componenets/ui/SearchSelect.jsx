import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Check, Search } from 'lucide-react'

import { ADD_NEW } from '../../lib/addNew'

const MIN_WIDTH = 240
const MAX_LIST = 288
const GAP = 4
const EDGE = 8

const words = (text) => text.toLowerCase().split(/\s+/).filter(Boolean)

/** Every word typed must be in the option, in any order. "+ Add new" always stays, also when nothing is found. */
const matching = (items, query) => {
  const typed = words(query)
  if (!typed.length) return items
  return items.filter((o) => o.value === ADD_NEW || typed.every((w) => o.label.toLowerCase().includes(w)))
}

/** What Enter picks after typing: a real option before the empty one ("Select hospital"), never "+ Add new". */
const firstMatch = (items, query) => {
  const found = matching(items, query).filter((o) => !o.disabled && o.value !== ADD_NEW)
  return (found.find((o) => o.value !== '') ?? found[0])?.index ?? -1
}

const readOptions = (select) =>
  [...select.options].map((o) => ({ index: o.index, value: o.value, label: o.text, disabled: o.disabled, selected: o.selected }))

/** Where the list goes: under the box, or above it when there is more room there. */
const place = (box) => {
  const r = box.getBoundingClientRect()
  const viewHeight = window.visualViewport?.height ?? window.innerHeight
  const below = viewHeight - r.bottom - GAP - EDGE
  const above = r.top - GAP - EDGE
  const up = below < 220 && above > below
  const width = Math.min(Math.max(r.width, MIN_WIDTH), window.innerWidth - EDGE * 2)
  return {
    left: Math.max(EDGE, Math.min(r.left, window.innerWidth - width - EDGE)),
    width,
    maxHeight: Math.max(140, Math.min(MAX_LIST + 56, up ? above : below)),
    ...(up ? { bottom: window.innerHeight - r.top + GAP } : { top: r.bottom + GAP }),
  }
}

/**
 * A dropdown with a search box. Use it exactly like a <select>: same props, same <option> children, and onChange gets
 * the same event (e.target.value), so it works with plain state and with react-hook-form.
 *
 * The real <select> is still on the page: it shows the chosen text, holds the value and takes the focus. Only its
 * list is replaced by ours, which opens on a click or a key (typing a letter starts the search).
 */
export default function SearchSelect({ children, className = '', ref, onKeyDown, ...rest }) {
  const boxRef = useRef(null)
  const selectRef = useRef(null)
  // null = closed, else { query, active (option index in the select), items, pos }
  const [list, setList] = useState(null)
  const isOpen = list !== null

  const setRefs = useCallback(
    (el) => {
      selectRef.current = el
      if (typeof ref === 'function') ref(el)
      else if (ref) ref.current = el
    },
    [ref]
  )

  const open = (query = '') => {
    const select = selectRef.current
    if (!select || select.disabled) return
    const items = readOptions(select)
    const active = query ? firstMatch(items, query) : select.selectedIndex
    setList({ query, active, items, pos: place(boxRef.current) })
  }

  const close = useCallback((refocus = true) => {
    setList(null)
    if (refocus) selectRef.current?.focus({ preventScroll: true })
  }, [])

  const choose = (item) => {
    if (item.disabled) return
    const select = selectRef.current
    close()
    if (select.selectedIndex === item.index) return
    select.selectedIndex = item.index
    select.dispatchEvent(new Event('change', { bubbles: true }))
  }

  // Options that arrive (or change) while the list is open
  useLayoutEffect(() => {
    setList((l) => l && { ...l, items: readOptions(selectRef.current) })
  }, [children])

  useEffect(() => {
    if (!isOpen) return undefined
    const move = () => setList((l) => l && { ...l, pos: place(boxRef.current) })
    window.addEventListener('scroll', move, true)
    window.addEventListener('resize', move)
    window.visualViewport?.addEventListener('resize', move)
    return () => {
      window.removeEventListener('scroll', move, true)
      window.removeEventListener('resize', move)
      window.visualViewport?.removeEventListener('resize', move)
    }
  }, [isOpen])

  const onSelectKey = (e) => {
    onKeyDown?.(e)
    if (e.defaultPrevented || e.ctrlKey || e.metaKey) return
    const typed = e.key.length === 1 && e.key !== ' ' && !e.altKey
    if (typed || [' ', 'Enter', 'ArrowDown', 'ArrowUp', 'F4'].includes(e.key)) {
      e.preventDefault()
      open(typed ? e.key : '')
    }
  }

  return (
    <div
      ref={boxRef}
      className={`relative max-w-full min-w-0 cursor-pointer has-disabled:cursor-not-allowed ${/\bw-auto\b/.test(className) ? 'inline-block' : 'w-full'}`}
      onClick={(e) => {
        // From a label: the browser only focuses the select
        if (e.target === selectRef.current) return
        e.preventDefault()
        if (isOpen) close()
        else open()
      }}
    >
      {/* No pointer events: the click reaches the box, so the browser's own list never opens */}
      <select {...rest} ref={setRefs} className={`${className} pointer-events-none`} onKeyDown={onSelectKey}>
        {children}
      </select>
      {isOpen && <OptionList list={list} setList={setList} boxRef={boxRef} onChoose={choose} onClose={close} />}
    </div>
  )
}

function OptionList({ list, setList, boxRef, onChoose, onClose }) {
  const id = useId()
  const popRef = useRef(null)
  const shown = matching(list.items, list.query)

  // A press anywhere else closes it (the box itself toggles on click)
  useEffect(() => {
    const onPress = (e) => {
      if (!popRef.current?.contains(e.target) && !boxRef.current?.contains(e.target)) onClose(false)
    }
    document.addEventListener('pointerdown', onPress, true)
    return () => document.removeEventListener('pointerdown', onPress, true)
  }, [boxRef, onClose])

  useEffect(() => {
    popRef.current?.querySelector('[data-active]')?.scrollIntoView({ block: 'nearest' })
  }, [list.active, list.query])

  const step = (by) => {
    const usable = shown.filter((o) => !o.disabled)
    if (!usable.length) return
    const at = usable.findIndex((o) => o.index === list.active)
    const next = at < 0 ? (by > 0 ? 0 : usable.length - 1) : (at + by + usable.length) % usable.length
    setList((l) => l && { ...l, active: usable[next].index })
  }

  const onKeyDown = (e) => {
    // Keys stay here: Escape must not close the modal behind, Enter must not submit the form
    e.stopPropagation()
    if (e.nativeEvent.isComposing) return
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault()
      step(e.key === 'ArrowDown' ? 1 : -1)
    } else if (e.key === 'Enter') {
      e.preventDefault()
      const item = shown.find((o) => o.index === list.active)
      if (item) onChoose(item)
    } else if (e.key === 'Escape') {
      e.preventDefault()
      onClose()
    } else if (e.key === 'Tab') {
      onClose() // focus is back on the select, so Tab goes on from there
    }
  }

  const stop = (e) => e.stopPropagation()

  return createPortal(
    <div
      ref={popRef}
      style={list.pos}
      onClick={stop}
      onMouseDown={stop}
      onKeyDown={onKeyDown}
      className="fixed z-[60] flex cursor-default flex-col overflow-hidden rounded-lg border bg-white text-left text-sm font-normal text-slate-900 shadow-xl"
    >
      <div className="relative shrink-0 border-b p-2">
        <Search size={15} className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-slate-400" aria-hidden />
        <input
          autoFocus
          value={list.query}
          onChange={(e) => {
            e.stopPropagation()
            const query = e.target.value
            setList((l) => l && { ...l, query, active: firstMatch(l.items, query) })
          }}
          maxLength={100}
          placeholder="Search..."
          autoComplete="off"
          role="combobox"
          aria-label="Search options"
          aria-expanded="true"
          aria-autocomplete="list"
          aria-controls={`${id}-list`}
          aria-activedescendant={list.active >= 0 ? `${id}-${list.active}` : undefined}
          className="w-full rounded-md border border-slate-300 bg-white py-1.5 pr-2 pl-8 text-base placeholder:text-slate-400 focus:border-brand-500 focus:outline-none sm:text-sm"
        />
      </div>
      <ul id={`${id}-list`} role="listbox" className="min-h-0 flex-1 overflow-y-auto overscroll-contain py-1">
        {shown.map((o) => {
          const active = o.index === list.active
          return (
            <li
              key={o.index}
              id={`${id}-${o.index}`}
              role="option"
              aria-selected={o.selected}
              aria-disabled={o.disabled || undefined}
              data-active={active || undefined}
              // Keeps the focus in the search box
              onMouseDown={(e) => e.preventDefault()}
              onMouseMove={() => !active && !o.disabled && setList((l) => l && { ...l, active: o.index })}
              onClick={() => onChoose(o)}
              className={`flex items-center justify-between gap-2 px-3 py-2 break-words ${
                o.disabled ? 'cursor-not-allowed text-slate-400' : 'cursor-pointer'
              } ${active ? 'bg-brand-50 text-brand-700' : ''} ${o.value === ADD_NEW ? 'font-medium text-brand-600' : ''}`}
            >
              <span className="min-w-0">{o.label}</span>
              {o.selected && <Check size={15} className="shrink-0 text-brand-600" aria-hidden />}
            </li>
          )
        })}
        {!shown.some((o) => o.value !== ADD_NEW) && <li className="px-3 py-2 text-slate-500">{list.query.trim() ? 'No match found.' : 'Nothing to choose.'}</li>}
      </ul>
    </div>,
    document.body
  )
}
