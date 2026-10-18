import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import SpringReactContractLab from './SpringReactContractLab'

describe('SpringReactContractLab', () => {
  it('steps through the render and request timeline', async () => {
    const user = userEvent.setup()
    render(<SpringReactContractLab />)

    expect(screen.getByRole('heading', { name: '1. Event' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Next phase' }))
    expect(screen.getByRole('heading', { name: '2. State update' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Reset' }))
    expect(screen.getByRole('heading', { name: '1. Event' })).toBeInTheDocument()
  })

  it('maps distinct HTTP outcomes to distinct UI and ownership guidance', async () => {
    const user = userEvent.setup()
    render(<SpringReactContractLab />)

    await user.click(screen.getByRole('button', { name: /Response contract explorer/ }))
    await user.click(screen.getByRole('button', { name: '409 · conflict' }))

    expect(screen.getByRole('heading', { name: 'This profile changed elsewhere' })).toBeInTheDocument()
    expect(screen.getByText(/Detect stale writes/)).toBeInTheDocument()
    expect(screen.getByText(/Do not overwrite newer data/)).toBeInTheDocument()
  })

  it('rolls back an optimistic update when the server rejects it', async () => {
    const user = userEvent.setup()
    render(<SpringReactContractLab />)

    await user.click(screen.getByRole('button', { name: /Optimistic mutation/ }))
    await user.click(screen.getByRole('button', { name: 'Like article, 12 likes' }))
    expect(screen.getByRole('button', { name: 'Liked, 13 likes' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Server rejects' }))

    expect(screen.getByRole('button', { name: 'Like article, 12 likes' })).toBeInTheDocument()
    expect(screen.getByText(/rolled back to the saved snapshot/)).toBeInTheDocument()
  })
})
