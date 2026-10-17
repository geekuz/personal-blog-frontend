import { useMemo, useState } from 'react'

const PARTITION_COUNT = 3
const EVENT_TYPES = [
  { key: 'order-17', label: 'Order created' },
  { key: 'customer-4', label: 'Email requested' },
  { key: 'order-17', label: 'Payment captured' },
  { key: 'order-52', label: 'Order created' },
  { key: 'customer-9', label: 'Email requested' },
  { key: 'order-52', label: 'Shipment booked' },
]

function makeEvent(id, attempts = 0) {
  const template = EVENT_TYPES[(id - 1) % EVENT_TYPES.length]
  return { id, key: template.key, label: template.label, attempts }
}

function initialEvents() {
  return Array.from({ length: 6 }, (_, index) => makeEvent(index + 1))
}

function partitionFor(key) {
  let hash = 0
  for (const character of key) hash = (hash * 31 + character.charCodeAt(0)) >>> 0
  return hash % PARTITION_COUNT
}

function partitionEvents(events) {
  const partitions = Array.from({ length: PARTITION_COUNT }, () => [])
  for (const event of events) {
    const partition = partitionFor(event.key)
    partitions[partition].push({ ...event, partition, offset: partitions[partition].length })
  }
  return partitions
}

function BrokerEvent({ event, detail }) {
  return (
    <article className="rounded-md border border-border bg-surface px-3 py-2" aria-label={`Message ${event.id}: ${event.label}`}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-heading">#{event.id} · {event.label}</p>
          <p className="mt-0.5 font-mono text-xs text-muted">key={event.key}</p>
        </div>
        {detail && <span className="whitespace-nowrap font-mono text-xs text-accent">{detail}</span>}
      </div>
    </article>
  )
}

function RabbitMqModel() {
  const [queue, setQueue] = useState(initialEvents)
  const [inFlight, setInFlight] = useState([])
  const [completed, setCompleted] = useState([])
  const [consumerCount, setConsumerCount] = useState(2)
  const [cursor, setCursor] = useState(0)
  const [nextId, setNextId] = useState(7)
  const [status, setStatus] = useState('Six messages are waiting in one work queue.')

  function reset() {
    setQueue(initialEvents())
    setInFlight([])
    setCompleted([])
    setCursor(0)
    setNextId(7)
    setStatus('Six messages are waiting in one work queue.')
  }

  function publish() {
    const event = makeEvent(nextId)
    setQueue((current) => [...current, event])
    setNextId((current) => current + 1)
    setStatus(`Exchange routed message #${event.id} to the work queue.`)
  }

  function deliver() {
    if (queue.length === 0) {
      setStatus('The queue is empty. Publish another message first.')
      return
    }
    const busy = new Set(inFlight.map((delivery) => delivery.consumer))
    let selected = null
    for (let offset = 0; offset < consumerCount; offset += 1) {
      const candidate = ((cursor + offset) % consumerCount) + 1
      if (!busy.has(candidate)) {
        selected = candidate
        break
      }
    }
    if (selected === null) {
      setStatus('Every consumer already has one unacknowledged delivery (prefetch = 1).')
      return
    }
    const [event, ...remaining] = queue
    setQueue(remaining)
    setInFlight((current) => [...current, { event, consumer: selected }])
    setCursor(selected % consumerCount)
    setStatus(`Message #${event.id} was delivered to consumer ${selected}; it still needs an acknowledgement.`)
  }

  function acknowledge(id) {
    const delivery = inFlight.find((candidate) => candidate.event.id === id)
    if (!delivery) return
    setInFlight((current) => current.filter((candidate) => candidate.event.id !== id))
    setCompleted((current) => [...current, delivery.event])
    setStatus(`Consumer ${delivery.consumer} acknowledged message #${id}; the broker can delete it.`)
  }

  function requeue(id) {
    const delivery = inFlight.find((candidate) => candidate.event.id === id)
    if (!delivery) return
    const retried = { ...delivery.event, attempts: delivery.event.attempts + 1 }
    setInFlight((current) => current.filter((candidate) => candidate.event.id !== id))
    setQueue((current) => [retried, ...current])
    setStatus(`Consumer ${delivery.consumer} failed message #${id}; it returned to the head of the queue.`)
  }

  function changeConsumerCount(value) {
    const returned = inFlight.map((delivery) => delivery.event)
    setConsumerCount(value)
    setQueue((current) => [...returned, ...current])
    setInFlight([])
    setCursor(0)
    setStatus(returned.length > 0
      ? `Consumer count changed; ${returned.length} unacknowledged ${returned.length === 1 ? 'delivery was' : 'deliveries were'} returned to the queue.`
      : 'Consumer count changed. New deliveries will use the updated worker pool.')
  }

  return (
    <div className="mt-6 grid gap-5 lg:grid-cols-[minmax(0,1fr)_17rem]">
      <div className="min-w-0 rounded-lg border border-border bg-surface p-4 sm:p-5">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="eyebrow text-muted">RabbitMQ work queue</p>
            <h4 className="mt-1 text-lg font-semibold text-heading">Deliver ownership, then acknowledge</h4>
          </div>
          <label className="text-sm font-medium text-heading">Consumers: <span className="font-mono">{consumerCount}</span>
            <input className="mt-2 block w-40 accent-[var(--color-accent)]" type="range" min="1" max="4" value={consumerCount} onChange={(event) => changeConsumerCount(Number(event.target.value))} />
          </label>
        </div>

        <div className="mt-5 grid gap-4 md:grid-cols-2">
          <section aria-labelledby="rabbit-queue-heading" className="rounded-lg border border-border bg-surface-raised p-3">
            <div className="flex items-center justify-between gap-3">
              <h5 id="rabbit-queue-heading" className="text-sm font-semibold text-heading">Ready queue</h5>
              <span className="font-mono text-xs text-muted">{queue.length} ready</span>
            </div>
            <div className="mt-3 space-y-2">
              {queue.length > 0 ? queue.map((event) => <BrokerEvent key={event.id} event={event} detail={event.attempts > 0 ? `redelivered ×${event.attempts}` : null} />) : <p className="text-sm text-muted">No ready messages.</p>}
            </div>
          </section>

          <section aria-labelledby="rabbit-flight-heading" className="rounded-lg border border-border bg-surface-raised p-3">
            <div className="flex items-center justify-between gap-3">
              <h5 id="rabbit-flight-heading" className="text-sm font-semibold text-heading">Unacknowledged</h5>
              <span className="font-mono text-xs text-muted">prefetch 1</span>
            </div>
            <div className="mt-3 space-y-2">
              {inFlight.length > 0 ? inFlight.map(({ event, consumer }) => (
                <div key={event.id} className="rounded-md border border-accent/40 bg-accent-soft p-3">
                  <BrokerEvent event={event} detail={`consumer ${consumer}`} />
                  <div className="mt-2 flex gap-2">
                    <button type="button" onClick={() => acknowledge(event.id)} className="rounded-md bg-accent px-3 py-1.5 text-xs font-semibold text-white" aria-label={`Acknowledge message ${event.id}`}>Acknowledge</button>
                    <button type="button" onClick={() => requeue(event.id)} className="rounded-md border border-border-strong px-3 py-1.5 text-xs font-semibold text-heading" aria-label={`Fail and requeue message ${event.id}`}>Fail + requeue</button>
                  </div>
                </div>
              )) : <p className="text-sm text-muted">No deliveries are awaiting acknowledgement.</p>}
            </div>
          </section>
        </div>

        <div className="mt-4 min-h-14 rounded-lg border border-border bg-surface-raised p-3" aria-live="polite"><p className="text-sm text-heading">{status}</p></div>
        <div className="mt-4 flex flex-wrap gap-2">
          <button type="button" onClick={deliver} className="rounded-md bg-accent px-4 py-2 text-sm font-semibold text-white">Deliver next</button>
          <button type="button" onClick={publish} className="rounded-md border border-border-strong px-4 py-2 text-sm font-semibold text-heading">Publish message</button>
          <button type="button" onClick={reset} className="rounded-md px-4 py-2 text-sm font-medium text-muted hover:text-heading">Reset</button>
        </div>
      </div>

      <aside className="rounded-lg border border-border bg-surface p-4">
        <h4 className="text-sm font-semibold text-heading">What this model proves</h4>
        <dl className="mt-4 space-y-4 text-sm">
          <div><dt className="font-semibold text-heading">Ownership</dt><dd className="mt-1 leading-relaxed text-muted">Consumers on one queue compete. One delivery goes to one consumer.</dd></div>
          <div><dt className="font-semibold text-heading">Completion</dt><dd className="mt-1 leading-relaxed text-muted">A successful acknowledgement lets the queue delete that message.</dd></div>
          <div><dt className="font-semibold text-heading">Failure</dt><dd className="mt-1 leading-relaxed text-muted">A negative acknowledgement can requeue this individual delivery.</dd></div>
          <div><dt className="font-semibold text-heading">Backpressure</dt><dd className="mt-1 leading-relaxed text-muted">Prefetch limits how many unacknowledged messages each consumer holds.</dd></div>
        </dl>
        <p className="mt-5 border-t border-border pt-4 text-xs leading-relaxed text-muted">Completed in this run: <strong className="text-heading">{completed.length}</strong>. Messages are independent work items, not positions in a retained history.</p>
      </aside>
    </div>
  )
}

function KafkaModel() {
  const [partitions, setPartitions] = useState(() => partitionEvents(initialEvents()))
  const [groups, setGroups] = useState(() => ({ analytics: { offsets: [0, 0, 0], inFlight: null, cursor: 0 }, billing: { offsets: [0, 0, 0], inFlight: null, cursor: 0 } }))
  const [activeGroup, setActiveGroup] = useState('analytics')
  const [consumerCount, setConsumerCount] = useState(2)
  const [nextId, setNextId] = useState(7)
  const [status, setStatus] = useState('Both consumer groups start at offset 0 in every partition.')
  const group = groups[activeGroup]

  const assignments = useMemo(() => Array.from({ length: PARTITION_COUNT }, (_, partition) => ({ partition, consumer: (partition % consumerCount) + 1 })), [consumerCount])

  function updateGroup(updater) {
    setGroups((current) => ({ ...current, [activeGroup]: updater(current[activeGroup]) }))
  }

  function reset() {
    setPartitions(partitionEvents(initialEvents()))
    setGroups({ analytics: { offsets: [0, 0, 0], inFlight: null, cursor: 0 }, billing: { offsets: [0, 0, 0], inFlight: null, cursor: 0 } })
    setActiveGroup('analytics')
    setNextId(7)
    setStatus('Both consumer groups start at offset 0 in every partition.')
  }

  function append() {
    const event = makeEvent(nextId)
    const partition = partitionFor(event.key)
    setPartitions((current) => current.map((records, index) => index === partition ? [...records, { ...event, partition, offset: records.length }] : records))
    setNextId((current) => current + 1)
    setStatus(`Producer appended message #${event.id} to partition ${partition}. Existing records stayed in place.`)
  }

  function fetchNext() {
    if (group.inFlight) {
      setStatus(`${activeGroup} already has an uncommitted record. Commit or fail it first.`)
      return
    }
    let selected = null
    for (let offset = 0; offset < PARTITION_COUNT; offset += 1) {
      const partition = (group.cursor + offset) % PARTITION_COUNT
      const record = partitions[partition][group.offsets[partition]]
      if (record) {
        selected = { record, partition, consumer: (partition % consumerCount) + 1 }
        break
      }
    }
    if (!selected) {
      setStatus(`${activeGroup} is caught up. Append a record or replay from the beginning.`)
      return
    }
    updateGroup((current) => ({ ...current, inFlight: selected, cursor: (selected.partition + 1) % PARTITION_COUNT }))
    setStatus(`${activeGroup} fetched partition ${selected.partition}, offset ${selected.record.offset}; the committed offset has not moved yet.`)
  }

  function commit() {
    if (!group.inFlight) return
    const { partition, record } = group.inFlight
    updateGroup((current) => ({ ...current, offsets: current.offsets.map((value, index) => index === partition ? record.offset + 1 : value), inFlight: null }))
    setStatus(`${activeGroup} committed partition ${partition} at offset ${record.offset + 1}. The record remains in the log.`)
  }

  function fail() {
    if (!group.inFlight) return
    const { partition, record } = group.inFlight
    updateGroup((current) => ({ ...current, inFlight: null }))
    setStatus(`Processing failed. ${activeGroup} did not commit, so partition ${partition}, offset ${record.offset} will be fetched again.`)
  }

  function replay() {
    updateGroup((current) => ({ ...current, offsets: [0, 0, 0], inFlight: null, cursor: 0 }))
    setStatus(`${activeGroup} rewound its offsets. No records were copied or re-published.`)
  }

  return (
    <div className="mt-6 grid gap-5 lg:grid-cols-[minmax(0,1fr)_17rem]">
      <div className="min-w-0 rounded-lg border border-border bg-surface p-4 sm:p-5">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="eyebrow text-muted">Kafka consumer groups</p>
            <h4 className="mt-1 text-lg font-semibold text-heading">Retain records, advance positions</h4>
          </div>
          <label className="text-sm font-medium text-heading">Consumers in group: <span className="font-mono">{consumerCount}</span>
            <input className="mt-2 block w-40 accent-[var(--color-accent)]" type="range" min="1" max="5" value={consumerCount} onChange={(event) => { setConsumerCount(Number(event.target.value)); setStatus('Partition assignments changed. Consumers beyond the partition count are idle.') }} />
          </label>
        </div>

        <div className="mt-5 flex flex-wrap gap-2" role="group" aria-label="Kafka consumer group">
          {['analytics', 'billing'].map((name) => <button key={name} type="button" aria-pressed={activeGroup === name} onClick={() => { setActiveGroup(name); setStatus(`Now viewing the independent ${name} consumer group.`) }} className={`rounded-md border px-3 py-2 text-sm font-semibold ${activeGroup === name ? 'border-accent bg-accent-soft text-heading' : 'border-border bg-surface-raised text-muted'}`}>{name}</button>)}
        </div>

        <div className="mt-5 grid gap-3 md:grid-cols-3" aria-label="Kafka partition log">
          {partitions.map((records, partition) => {
            const assignment = assignments[partition]
            return (
              <section key={partition} aria-labelledby={`partition-${partition}-heading`} className="min-w-0 rounded-lg border border-border bg-surface-raised p-3">
                <div className="flex items-center justify-between gap-2">
                  <h5 id={`partition-${partition}-heading`} className="text-sm font-semibold text-heading">Partition {partition}</h5>
                  <span className="font-mono text-[11px] text-muted">consumer {assignment.consumer}</span>
                </div>
                <p className="mt-1 font-mono text-[11px] text-accent">{activeGroup} next={group.offsets[partition]}</p>
                <div className="mt-3 space-y-2">
                  {records.map((record) => {
                    const consumed = record.offset < group.offsets[partition]
                    const current = group.inFlight?.partition === partition && group.inFlight.record.offset === record.offset
                    return <div key={record.offset} className={`${consumed ? 'opacity-45' : ''} ${current ? 'ring-2 ring-accent/30' : ''}`}><BrokerEvent event={record} detail={`offset ${record.offset}`} /></div>
                  })}
                </div>
              </section>
            )
          })}
        </div>

        {group.inFlight && (
          <div className="mt-4 rounded-lg border border-accent/40 bg-accent-soft p-3">
            <p className="text-sm font-semibold text-heading">In flight to consumer {group.inFlight.consumer}</p>
            <p className="mt-1 font-mono text-xs text-muted">partition {group.inFlight.partition}, offset {group.inFlight.record.offset}</p>
            <div className="mt-3 flex gap-2">
              <button type="button" onClick={commit} className="rounded-md bg-accent px-3 py-1.5 text-xs font-semibold text-white">Commit offset</button>
              <button type="button" onClick={fail} className="rounded-md border border-border-strong px-3 py-1.5 text-xs font-semibold text-heading">Fail before commit</button>
            </div>
          </div>
        )}

        <div className="mt-4 min-h-14 rounded-lg border border-border bg-surface-raised p-3" aria-live="polite"><p className="text-sm text-heading">{status}</p></div>
        <div className="mt-4 flex flex-wrap gap-2">
          <button type="button" onClick={fetchNext} className="rounded-md bg-accent px-4 py-2 text-sm font-semibold text-white">Fetch next</button>
          <button type="button" onClick={append} className="rounded-md border border-border-strong px-4 py-2 text-sm font-semibold text-heading">Append record</button>
          <button type="button" onClick={replay} className="rounded-md border border-border px-4 py-2 text-sm font-medium text-muted">Replay group</button>
          <button type="button" onClick={reset} className="rounded-md px-4 py-2 text-sm font-medium text-muted hover:text-heading">Reset</button>
        </div>
      </div>

      <aside className="rounded-lg border border-border bg-surface p-4">
        <h4 className="text-sm font-semibold text-heading">What this model proves</h4>
        <dl className="mt-4 space-y-4 text-sm">
          <div><dt className="font-semibold text-heading">Identity</dt><dd className="mt-1 leading-relaxed text-muted">A record is addressed by partition and offset.</dd></div>
          <div><dt className="font-semibold text-heading">Retention</dt><dd className="mt-1 leading-relaxed text-muted">Committing changes the group’s position; it does not delete the record.</dd></div>
          <div><dt className="font-semibold text-heading">Replay</dt><dd className="mt-1 leading-relaxed text-muted">A group can rewind offsets and read retained records again.</dd></div>
          <div><dt className="font-semibold text-heading">Parallelism</dt><dd className="mt-1 leading-relaxed text-muted">Traditional consumer-group parallelism is bounded by partitions.</dd></div>
        </dl>
        <p className="mt-5 border-t border-border pt-4 text-xs leading-relaxed text-muted">With {consumerCount} consumers and {PARTITION_COUNT} partitions, <strong className="text-heading">{Math.max(0, consumerCount - PARTITION_COUNT)}</strong> consumer{Math.max(0, consumerCount - PARTITION_COUNT) === 1 ? '' : 's'} sit idle in this traditional group model.</p>
      </aside>
    </div>
  )
}

export default function MessageBrokerLab() {
  const [mode, setMode] = useState('rabbitmq')

  return (
    <section aria-labelledby="broker-lab-title" className="mt-8 min-w-0 max-w-full overflow-hidden rounded-xl border border-border bg-surface-raised p-4 shadow-sm sm:p-6">
      <div className="max-w-2xl">
        <p className="eyebrow text-accent">Interactive comparison</p>
        <h3 id="broker-lab-title" className="mt-2 text-2xl font-semibold tracking-tight text-heading">Run the same events through a queue and a log</h3>
        <p className="mt-3 leading-relaxed text-muted">This is a conceptual model of RabbitMQ queues and Kafka consumer groups. It deliberately exposes the ownership rule, failure boundary, retained data, and scaling limit that architecture diagrams often hide.</p>
      </div>
      <div className="mt-6 grid gap-2 sm:grid-cols-2" role="group" aria-label="Broker model">
        <button type="button" aria-pressed={mode === 'rabbitmq'} onClick={() => setMode('rabbitmq')} className={`rounded-lg border p-4 text-left transition-colors ${mode === 'rabbitmq' ? 'border-accent bg-accent-soft text-heading' : 'border-border bg-surface text-muted hover:border-border-strong hover:text-heading'}`}>
          <span className="block font-semibold">RabbitMQ · queue ownership</span>
          <span className="mt-1 block text-sm leading-relaxed">Deliver one work item, acknowledge it, or requeue that item.</span>
        </button>
        <button type="button" aria-pressed={mode === 'kafka'} onClick={() => setMode('kafka')} className={`rounded-lg border p-4 text-left transition-colors ${mode === 'kafka' ? 'border-accent bg-accent-soft text-heading' : 'border-border bg-surface text-muted hover:border-border-strong hover:text-heading'}`}>
          <span className="block font-semibold">Kafka · retained positions</span>
          <span className="mt-1 block text-sm leading-relaxed">Append once, let independent groups advance or replay offsets.</span>
        </button>
      </div>
      {mode === 'rabbitmq' ? <RabbitMqModel /> : <KafkaModel />}
    </section>
  )
}
