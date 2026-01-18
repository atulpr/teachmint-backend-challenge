# Ticketing Backend API

A RESTful API for handling ticket bookings for events with built-in concurrency protection. Built with Node.js, Express, and PostgreSQL.

## Features

- ✅ Initialize events with a specific number of available tickets
- ✅ Book tickets (1-2 per user per event) with race condition protection
- ✅ Cancel bookings and return tickets to the pool
- ✅ Database-level locking for concurrent booking safety
- ✅ Dockerized setup for easy deployment
- ✅ Input validation and error handling

## Quick Start

### Prerequisites

- Docker and Docker Compose
- Node.js 18+ (for local development)

### Sample Data

The database automatically seeds with sample data on first run:
- **8 sample events** with different ticket counts (30 to 1000 tickets)
- **7 sample bookings** from different users (alice, bob, charlie, diana, eve, frank, grace)
- **1 cancelled booking** to demonstrate cancellation flow

You can test the API immediately with these sample events and users!

### Using Docker (Recommended)

1. Clone the repository:
```bash
git clone <repository-url>
cd teachmint-backend-challenge
```

2. Start the application:
```bash
docker-compose up
```

This will:
- Start PostgreSQL database
- Build and start the Node.js application
- Run database migrations automatically
- Seed sample data

The API will be available at `http://localhost:3000`

### Local Development

1. Install dependencies:
```bash
npm install
```

2. Set up environment variables:
```bash
cp .env.example .env
# Edit .env with your database credentials
```

3. Start PostgreSQL database (or use Docker):
```bash
docker-compose up postgres -d
```

4. Run migrations:
```bash
npm run migrate
```

5. Seed sample data (optional):
```bash
npm run seed
```

6. Start the server:
```bash
npm run dev  # Development mode with nodemon
# or
npm start    # Production mode
```

## API Endpoints

### Health Check

```
GET /health
```

Returns server status.

### Events

#### Create Event
```
POST /api/events
Content-Type: application/json

{
  "name": "Summer Music Festival",
  "totalTickets": 100
}
```

**Response:**
```json
{
  "id": 1,
  "name": "Summer Music Festival",
  "totalTickets": 100,
  "availableTickets": 100
}
```

#### Get Event
```
GET /api/events/:id
```

**Response:**
```json
{
  "id": 1,
  "name": "Summer Music Festival",
  "totalTickets": 100,
  "availableTickets": 95
}
```

### Bookings

#### Book Tickets
```
POST /api/bookings
Content-Type: application/json

{
  "eventId": 1,
  "userId": "user123",
  "ticketCount": 2
}
```

**Response:**
```json
{
  "id": 1,
  "eventId": 1,
  "userId": "user123",
  "ticketCount": 2,
  "status": "active"
}
```

**Error Responses:**
- `400 Bad Request`: Invalid input or validation error
- `404 Not Found`: Event not found
- `409 Conflict`: Not enough tickets available or user already has 2 tickets

#### Cancel Booking
```
PATCH /api/bookings/:id/cancel
```

**Response:**
```json
{
  "message": "Booking cancelled successfully"
}
```

#### Get Booking
```
GET /api/bookings/:id
```

**Response:**
```json
{
  "id": 1,
  "eventId": 1,
  "userId": "user123",
  "ticketCount": 2,
  "status": "active",
  "event": {
    "id": 1,
    "name": "Summer Music Festival"
  }
}
```

#### Get User Bookings
```
GET /api/bookings?userId=user123
```

**Response:**
```json
[
  {
    "id": 1,
    "eventId": 1,
    "userId": "user123",
    "ticketCount": 2,
    "status": "active",
    "event": {
      "id": 1,
      "name": "Summer Music Festival"
    }
  }
]
```

## Testing the API

### Quick Test with Sample Data

The database comes pre-seeded with sample data. Try these:

```bash
# Get event details (see what's available)
curl http://localhost:3000/api/events/1

# Check alice's bookings (she has 2 tickets for event 1 - max limit)
curl "http://localhost:3000/api/bookings?userId=alice"

# Try booking for alice again (should fail - max 2 tickets per user)
curl -X POST http://localhost:3000/api/bookings \
  -H "Content-Type: application/json" \
  -d '{"eventId": 1, "userId": "alice", "ticketCount": 1}'

# Book a ticket for a new user
curl -X POST http://localhost:3000/api/bookings \
  -H "Content-Type: application/json" \
  -d '{"eventId": 1, "userId": "newuser", "ticketCount": 2}'
```

### Using cURL

1. Create a new event:
```bash
curl -X POST http://localhost:3000/api/events \
  -H "Content-Type: application/json" \
  -d '{"name": "Concert", "totalTickets": 10}'
```

2. Book tickets:
```bash
curl -X POST http://localhost:3000/api/bookings \
  -H "Content-Type: application/json" \
  -d '{"eventId": 1, "userId": "user1", "ticketCount": 2}'
```

3. Get event status:
```bash
curl http://localhost:3000/api/events/1
```

4. Cancel booking:
```bash
curl -X PATCH http://localhost:3000/api/bookings/1/cancel
```

### Testing Concurrency

You can test concurrent booking requests using tools like `ab` (Apache Bench) or `wrk`:

```bash
# Install Apache Bench (on macOS)
brew install httpd

# Test 100 concurrent requests
ab -n 100 -c 10 -p booking.json -T application/json \
   http://localhost:3000/api/bookings
```

## Architecture

### Database Schema

**Events:**
- `id` (Primary Key)
- `name` (VARCHAR)
- `total_tickets` (INTEGER)
- `available_tickets` (INTEGER)
- `created_at`, `updated_at`

**Bookings:**
- `id` (Primary Key)
- `event_id` (Foreign Key → Events)
- `user_id` (VARCHAR)
- `ticket_count` (INTEGER, 1-2)
- `status` (ENUM: 'active', 'cancelled')
- `created_at`, `updated_at`

### Concurrency Handling

The system uses **database row-level locking** (`SELECT FOR UPDATE`) within transactions to prevent race conditions. When booking tickets:

1. Transaction locks the event row
2. Checks availability and user constraints
3. Creates booking and updates available tickets
4. Commits transaction
5. Other concurrent requests wait for the lock and see updated data

This ensures:
- No overbooking can occur
- ACID compliance guaranteed by the database
- Simple and reliable implementation

See [decisions.md](./decisions.md) for detailed explanation of design choices.

## Project Structure

```
src/
├── app.js              # Express app configuration
├── server.js           # Server startup and initialization
├── routes/             # API route definitions
├── controllers/        # Request handlers
├── services/           # Business logic
├── models/             # Sequelize models
├── db/                 # Database configuration
│   ├── migrations/     # Database migrations
│   └── seeds/          # Seed data
├── middlewares/        # Express middlewares
├── utils/              # Utility functions
└── config/             # Configuration files
```

## Environment Variables

```env
PORT=3000
DB_HOST=postgres
DB_PORT=5432
DB_NAME=ticketing_db
DB_USER=postgres
DB_PASSWORD=postgres
NODE_ENV=development
```

## Development

### Running Migrations

```bash
# Run all pending migrations
npm run migrate

# Undo last migration
npm run migrate:undo
```

### Running Seeds

```bash
npm run seed
```

### Scripts

- `npm start`: Start production server
- `npm run dev`: Start development server with nodemon
- `npm test`: Run tests (when implemented)

## Design Decisions

See [decisions.md](./decisions.md) for detailed explanations of:
- Database structure choices
- Race condition handling approaches
- Scalability considerations for 1M+ requests/second

## License

ISC
