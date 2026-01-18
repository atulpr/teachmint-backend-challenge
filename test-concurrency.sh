#!/bin/bash

# Quick concurrency test using curl
# Make sure your API is running on localhost:3000

echo "🧪 Quick Concurrency Test"
echo "========================="
echo ""

# First, create an event
echo "📝 Creating event..."
EVENT_RESPONSE=$(curl -s -X POST http://localhost:3000/api/events \
  -H "Content-Type: application/json" \
  -d '{"name": "Quick Test Event", "totalTickets": 5}')

EVENT_ID=$(echo $EVENT_RESPONSE | grep -o '"id":[0-9]*' | grep -o '[0-9]*')
echo "✅ Event created with ID: $EVENT_ID"
echo ""

# Fire 20 concurrent booking requests
echo "🔥 Firing 20 simultaneous booking requests..."
echo ""

for i in {1..20}; do
  curl -s -X POST http://localhost:3000/api/bookings \
    -H "Content-Type: application/json" \
    -d "{\"eventId\": $EVENT_ID, \"userId\": \"user_$i\", \"ticketCount\": 1}" \
    > /tmp/booking_$i.json &
done

# Wait for all requests to complete
wait

echo ""
echo "📊 Results:"
echo ""

SUCCESS=0
FAILED=0

for i in {1..20}; do
  if [ -f /tmp/booking_$i.json ]; then
    if grep -q '"id"' /tmp/booking_$i.json 2>/dev/null; then
      SUCCESS=$((SUCCESS + 1))
    else
      FAILED=$((FAILED + 1))
      echo "Failed request $i: $(cat /tmp/booking_$i.json)"
    fi
  fi
done

echo "✅ Successful: $SUCCESS"
echo "❌ Failed: $FAILED"
echo ""

# Check final event state
echo "📋 Final event status:"
curl -s http://localhost:3000/api/events/$EVENT_ID | grep -o '"availableTickets":[0-9]*'
echo ""

# Cleanup
rm -f /tmp/booking_*.json
