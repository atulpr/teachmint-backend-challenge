# Design Decisions

## 1. Database Structure

### Why this database structure was chosen

our two main tables: `events` and `bookings`.

*Events Table:*
- the events table is just storing `total_tickets` and `available_tickets`
- `available_tickets` is being contantly updated
- but we maintain both to ensure data integrity
*Bookings Table:*
- whole booking record with `event_id`, `user_id`, `ticket_count`, and `status`
- `status` column we are using to track active vs cancelled bookings


## 2. Race Condition Handling

this is a classic problem where more than 1 users can try to go for the same seat.
in this case, we just have to ensure:- 
- No overbooking occurs
- The ticket count remains accurate
- Only one user successfully books

### Approaches Considered

#### Approach 1: Optimistic Locking
Add a version column, read with version, update only if version matches, retry on conflict.
This we rejected because there will be too many retries when many users will book simultaneously. Also, the retry logic can be complex.


#### Approach 2: Application-Level Locks (Redis/Memory)
 Use external lock service like Redis to lock each event 
this we rejected because there will be extra infrastructure dependency, deadlock risks, network overhead. what if locks don't survive restarts?

#### Approach 3: Database Row-Level Locking (SELECT FOR UPDATE) ✅
DB locks the row during transaction - `select ... for update` blocks other transactions until commit.
We chose this because this is native database feature. The ACID guarantee it provides is good and simple to implement. It is also highly reliable, and works across multiple app instances.

### Implementation

We use raw SQL with PostgreSQL transactions:

`
await client.query('BEGIN');

const event = await client.query(
  'SELECT * FROM events WHERE id = $1 FOR UPDATE',
  [eventId]
);

await client.query('COMMIT');
`

txn A locks the row → txn B waits → A finishes and commits → B reads updated (lower) ticket count → Only one person gets the ticket.


## 3. Scalability to 1 Million Requests Per Second

### Current Bottlenecks

At 1 million requests per second, the current design would face several bottlenecks:

1. DB Connection Pool will exhaust
2. Single DB Write bottleneck
- All writes must update the same `events` table row which means, even with connection pooling, writes are sequential per event

3. Row-Level Lock Contention
- For a popular event (last ticket), all concurrent requests queue for the same lock
- Only one request succeeds; others wait and potentially fail
- this means high latency and low success rate under heavy load

4. Synchronous operations
- Each request blocks until db operations complete
- there is no async offloading to lower the overhead


### Solutions for Scale

#### Immediate Improvements (10K-100K req/s)

1. DB Connection Pooling
   - Increase pool size appropriately

2. Read Replicas
   - huge amount of reads can be offloaded to read replicas
   - we can keep writes on primary database which will reduces load on primary

3. have a caching layer like Redis
   - Cache event availability counts
   - Use optimistic locking: check cache first, validate in DB
   - Reduces database queries but requires careful invalidation

4. Horizontal Scaling
   - Multiple API server instances behind load balancer

#### for 100K-1M+ req/s

5. Region-based Sharding
   - we can have shards dedicated to regions(US, EU, Asia, etc.) which will give us natural load distribution if events are spread geographocally
   - Popular events in a region still create hotspots, but manageable with fixed shard count

6. Message Queue System
   - we can use Kafka/RabbitMQ for booking requests which will help to Queue processes bookings asynchronously

7. Database Partitioning
   - even in a single region, the data will keep on growing making our queries slower witht time.
   - Partition `bookings` table by event_id or date
   - Reduces index size and improves query performance

8. CQRS Command Query Responsibility Segregation
   - Separate read and write models
   - Write model handles bookings with strict consistency
   - Read model optimized for queries (eventual consistency)
   - this allows independent scaling too

9. Event Sourcing
   - Store all booking attempts as events
   - Rebuild state from events
   - Better audit trail and ability to handle complex workflows
   - though on runtime, handling this might increase latency


### Trade-offs

Synchronous vs Asynchronous:
- Synchronous (user gets immediate response)
- Asynchronous (user gets confirmation later)
- we can consider hybrid model, fast-path for available tickets, queue for high contention

Consistency vs Availability:
- Current: Strong consistency (ACID guarantees)
- Scaled: May need eventual consistency for reads

Complexity vs Performance:
- Simple solutions (row locking) work well for moderate scale
- High scale requires more complex architectures (CQRS, event sourcing)
- Balance based on actual requirements
