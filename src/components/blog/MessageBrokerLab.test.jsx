import { fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import MessageBrokerLab from './MessageBrokerLab'

describe('MessageBrokerLab', () => {
  it('delivers and acknowledges a RabbitMQ work item', async () => {
    const user = userEvent.setup()
    render(<MessageBrokerLab />)

    await user.click(screen.getByRole('button', { name: 'Deliver next' }))
    expect(screen.getByText(/Message #1 was delivered to consumer 1/)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Acknowledge message 1' }))

    expect(screen.getByText(/broker can delete it/)).toBeInTheDocument()
    expect(screen.getByText(/Completed in this run:/).parentElement).toHaveTextContent('1')
  })

  it('requeues a failed RabbitMQ delivery as an individual message', async () => {
    const user = userEvent.setup()
    render(<MessageBrokerLab />)

    await user.click(screen.getByRole('button', { name: 'Deliver next' }))
    await user.click(screen.getByRole('button', { name: 'Fail and requeue message 1' }))

    expect(screen.getByText(/returned to the head of the queue/)).toBeInTheDocument()
    expect(screen.getByText('redelivered ×1')).toBeInTheDocument()
  })

  it('returns unacknowledged deliveries when the RabbitMQ worker pool changes', async () => {
    const user = userEvent.setup()
    render(<MessageBrokerLab />)

    await user.click(screen.getByRole('button', { name: 'Deliver next' }))
    fireEvent.change(screen.getByRole('slider', { name: /Consumers:/ }), { target: { value: '3' } })

    expect(screen.getByText(/1 unacknowledged delivery was returned/)).toBeInTheDocument()
    expect(screen.getByLabelText('Message 1: Order created')).toBeInTheDocument()
    expect(screen.getByText('6 ready')).toBeInTheDocument()
  })

  it('keeps Kafka records while consumer groups advance independently', async () => {
    const user = userEvent.setup()
    render(<MessageBrokerLab />)
    await user.click(screen.getByRole('button', { name: /Kafka · retained positions/ }))

    const log = screen.getByLabelText('Kafka partition log')
    expect(within(log).getAllByRole('article')).toHaveLength(6)
    await user.click(screen.getByRole('button', { name: 'Fetch next' }))
    await user.click(screen.getByRole('button', { name: 'Commit offset' }))
    expect(within(log).getAllByRole('article')).toHaveLength(6)

    await user.click(screen.getByRole('button', { name: 'billing' }))
    expect(screen.getAllByText(/billing next=0/)).toHaveLength(3)
  })

  it('shows the traditional consumer-group partition ceiling', async () => {
    const user = userEvent.setup()
    render(<MessageBrokerLab />)
    await user.click(screen.getByRole('button', { name: /Kafka · retained positions/ }))

    const slider = screen.getByRole('slider', { name: /Consumers in group/ })
    fireEvent.change(slider, { target: { value: '5' } })
    expect(screen.getByText((_, element) => element?.tagName === 'P' && element.textContent.includes('2 consumers sit idle'))).toBeInTheDocument()
  })
})
