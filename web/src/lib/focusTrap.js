import { useEffect } from 'react'

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not(:disabled)',
  'input:not(:disabled)',
  'select:not(:disabled)',
  'textarea:not(:disabled)',
  '[tabindex]:not([tabindex="-1"])',
].join(', ')

const isElementHidden = (element) => {
  if (!element || element.hasAttribute('hidden')) return true
  if (element.getAttribute('aria-hidden') === 'true') return true
  if (element.inert) return true
  if (element.closest('[inert], [hidden], [aria-hidden="true"]')) return true
  return false
}

export const getFocusableElements = (container) => {
  if (!container) return []
  return Array.from(container.querySelectorAll(FOCUSABLE_SELECTOR)).filter(
    (element) => !isElementHidden(element)
  )
}

export const handleFocusTrapKeyDown = (event, container) => {
  if (event.key !== 'Tab' || !container) return
  const focusable = getFocusableElements(container)
  if (!focusable.length) {
    event.preventDefault()
    container.focus()
    return
  }

  const first = focusable[0]
  const last = focusable[focusable.length - 1]
  const active = document.activeElement
  const inside = container.contains(active)

  if (!inside) {
    event.preventDefault()
    ;(event.shiftKey ? last : first).focus()
    return
  }

  if (event.shiftKey && (active === first || active === container)) {
    event.preventDefault()
    last.focus()
    return
  }

  if (!event.shiftKey && active === last) {
    event.preventDefault()
    first.focus()
  }
}

export const useFocusTrap = (containerRef, active) => {
  useEffect(() => {
    if (!active || typeof document === 'undefined') return undefined
    const handleKeyDown = (event) => {
      handleFocusTrapKeyDown(event, containerRef.current)
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [active, containerRef])
}
