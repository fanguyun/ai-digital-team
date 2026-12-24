import { getFocusableElements, handleFocusTrapKeyDown } from './focusTrap'

describe('focusTrap', () => {
  afterEach(() => {
    document.body.innerHTML = ''
  })

  it('cycles focus between first and last enabled elements and skips disabled ones', () => {
    document.body.innerHTML = `
      <div id="dialog" tabindex="-1">
        <button id="first">First</button>
        <button id="disabled" disabled>Disabled</button>
        <button id="last">Last</button>
      </div>
      <button id="outside">Outside</button>
    `
    const dialog = document.getElementById('dialog')
    const first = document.getElementById('first')
    const last = document.getElementById('last')
    const outside = document.getElementById('outside')

    expect(getFocusableElements(dialog)).toEqual([first, last])

    last.focus()
    const tabEvent = new KeyboardEvent('keydown', {
      key: 'Tab',
      cancelable: true,
    })
    handleFocusTrapKeyDown(tabEvent, dialog)
    expect(tabEvent.defaultPrevented).toBe(true)
    expect(first).toHaveFocus()

    const shiftTabEvent = new KeyboardEvent('keydown', {
      key: 'Tab',
      shiftKey: true,
      cancelable: true,
    })
    handleFocusTrapKeyDown(shiftTabEvent, dialog)
    expect(shiftTabEvent.defaultPrevented).toBe(true)
    expect(last).toHaveFocus()

    outside.focus()
    const rescueEvent = new KeyboardEvent('keydown', {
      key: 'Tab',
      cancelable: true,
    })
    handleFocusTrapKeyDown(rescueEvent, dialog)
    expect(rescueEvent.defaultPrevented).toBe(true)
    expect(first).toHaveFocus()
  })
})
