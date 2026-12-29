import { fireEvent, render, screen } from '@cedarjs/testing/web'

import ComposerActivityPet from './ComposerActivityPet'

describe('ComposerActivityPet', () => {
  beforeEach(() => {
    window.localStorage.clear()
  })

  it('renders nothing when inactive', () => {
    const { container } = render(<ComposerActivityPet active={false} />)
    expect(container).toBeEmptyDOMElement()
  })

  it('renders default pet when active and cycles pets while persisting preference', () => {
    render(<ComposerActivityPet active label="执行中" />)
    const btn = screen.getByRole('button', {
      name: '执行中，当前小宠：像素小猫，点击切换',
    })
    expect(btn).toBeInTheDocument()
    expect(btn).toHaveAttribute('data-pet', 'cat')

    fireEvent.click(btn)
    expect(btn).toHaveAttribute('data-pet', 'bird')
    expect(window.localStorage.getItem('pdt-composer-pet')).toBe('bird')

    fireEvent.click(btn)
    expect(btn).toHaveAttribute('data-pet', 'bot')
    expect(window.localStorage.getItem('pdt-composer-pet')).toBe('bot')

    fireEvent.click(btn)
    expect(btn).toHaveAttribute('data-pet', 'cat')
    expect(window.localStorage.getItem('pdt-composer-pet')).toBe('cat')
  })
})
