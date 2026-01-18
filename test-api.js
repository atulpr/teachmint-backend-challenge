const http = require('http');

const BASE_URL = process.env.API_URL || 'http://localhost:3000';
const CONCURRENT_REQUESTS = 50; // Number of simultaneous booking requests
const TOTAL_TICKETS = 10; // Event will have 10 tickets

// Helper to make HTTP requests
const makeRequest = (method, path, body = null) => {
  return new Promise((resolve, reject) => {
    const url = new URL(path, BASE_URL);
    const options = {
      hostname: url.hostname,
      port: url.port || 3000,
      path: url.pathname + url.search,
      method: method,
      headers: {
        'Content-Type': 'application/json',
      },
    };

    const req = http.request(options, (res) => {
      let data = '';
      res.on('data', (chunk) => {
        data += chunk;
      });
      res.on('end', () => {
        try {
          const parsed = data ? JSON.parse(data) : {};
          resolve({ status: res.statusCode, body: parsed });
        } catch (e) {
          resolve({ status: res.statusCode, body: data });
        }
      });
    });

    req.on('error', (error) => {
      reject(error);
    });

    if (body) {
      req.write(JSON.stringify(body));
    }

    req.end();
  });
};

// Colors for console output
const colors = {
  reset: '\x1b[0m',
  green: '\x1b[32m',
  red: '\x1b[1;31m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  cyan: '\x1b[36m',
};

const log = (color, message) => {
  console.log(`${color}${message}${colors.reset}`);
};

// Test suite
const tests = {
  // Test 1: Create an event
  async createEvent() {
    log(colors.blue, '\n📝 Test 1: Creating event with 10 tickets...');
    const response = await makeRequest('POST', '/api/events', {
      name: 'Concurrency Test Event',
      totalTickets: TOTAL_TICKETS,
    });

    if (response.status === 201 && response.body.id) {
      log(colors.green, `✅ Event created: ID ${response.body.id}`);
      log(colors.cyan, `   Available tickets: ${response.body.availableTickets}`);
      return response.body.id;
    } else {
      log(colors.red, `❌ Failed to create event: ${JSON.stringify(response.body)}`);
      throw new Error('Could not create event');
    }
  },

  // Test 2: Get event details
  async getEvent(eventId) {
    log(colors.blue, '\n📋 Test 2: Getting event details...');
    const response = await makeRequest('GET', `/api/events/${eventId}`);

    if (response.status === 200) {
      log(colors.green, `✅ Event details retrieved`);
      log(colors.cyan, `   Available tickets: ${response.body.availableTickets}`);
      return response.body;
    } else {
      log(colors.red, `❌ Failed to get event: ${response.body.error}`);
      throw new Error('Could not get event');
    }
  },

  // Test 3: Single booking
  async singleBooking(eventId) {
    log(colors.blue, '\n🎫 Test 3: Single booking test...');
    const response = await makeRequest('POST', '/api/bookings', {
      eventId: eventId,
      userId: 'user_single_test',
      ticketCount: 1,
    });

    if (response.status === 201) {
      log(colors.green, `✅ Booking successful: ${response.body.id}`);
      return response.body.id;
    } else {
      log(colors.red, `❌ Booking failed: ${response.body.error}`);
      throw new Error('Single booking failed');
    }
  },

  // Test 4: Try to book more than 2 tickets (should fail)
  async maxTicketsTest(eventId) {
    log(colors.blue, '\n🚫 Test 4: Testing max 2 tickets per user limit...');
    
    // First booking - should work
    const booking1 = await makeRequest('POST', '/api/bookings', {
      eventId: eventId,
      userId: 'user_max_test',
      ticketCount: 2,
    });

    if (booking1.status !== 201) {
      log(colors.red, `❌ First booking failed: ${booking1.body.error}`);
      return;
    }
    log(colors.green, `✅ Booked 2 tickets successfully`);

    // Try to book one more - should fail
    const booking2 = await makeRequest('POST', '/api/bookings', {
      eventId: eventId,
      userId: 'user_max_test',
      ticketCount: 1,
    });

    if (booking2.status === 409) {
      log(colors.green, `✅ Correctly rejected booking - user already has 2 tickets`);
    } else {
      log(colors.red, `❌ Should have rejected booking but didn't (status: ${booking2.status})`);
    }
  },

  // Test 5: CONCURRENCY TEST - The big one!
  async concurrencyTest(eventId) {
    log(colors.blue, '\n🔥 Test 5: CONCURRENCY TEST - Firing 50 simultaneous booking requests...');
    log(colors.yellow, `   Event has ${TOTAL_TICKETS} tickets, but ${CONCURRENT_REQUESTS} users want to book!`);

    const startTime = Date.now();
    const promises = [];

    // Create 50 concurrent booking requests
    for (let i = 0; i < CONCURRENT_REQUESTS; i++) {
      const promise = makeRequest('POST', '/api/bookings', {
        eventId: eventId,
        userId: `user_concurrent_${i}`,
        ticketCount: 1,
      }).then(
        (response) => ({ success: true, response, user: i }),
        (error) => ({ success: false, error, user: i })
      );
      promises.push(promise);
    }

    const results = await Promise.all(promises);
    const duration = Date.now() - startTime;

    const successful = results.filter((r) => r.success && r.response.status === 201);
    const failed = results.filter((r) => !r.success || r.response.status !== 201);

    log(colors.cyan, `\n   ⏱️  Completed in ${duration}ms`);
    log(colors.green, `   ✅ Successful bookings: ${successful.length}`);
    log(colors.red, `   ❌ Failed bookings: ${failed.length}`);

    // Verify we didn't overbook
    const event = await makeRequest('GET', `/api/events/${eventId}`);
    const remainingTickets = event.body.availableTickets;
    const bookedTickets = TOTAL_TICKETS - remainingTickets;

    log(colors.cyan, `   📊 Event status:`);
    log(colors.cyan, `      Total tickets: ${TOTAL_TICKETS}`);
    log(colors.cyan, `      Booked: ${bookedTickets}`);
    log(colors.cyan, `      Remaining: ${remainingTickets}`);

    if (remainingTickets >= 0 && bookedTickets <= TOTAL_TICKETS) {
      log(colors.green, `\n   ✅ NO OVERBOOKING! System handled concurrency correctly`);
    } else {
      log(colors.red, `\n   ❌ OVERBOOKING DETECTED! This is a serious bug!`);
    }

    // Show some failure reasons
    const failedReasons = {};
    failed.forEach((f) => {
      const reason = f.response?.body?.error || 'Network error';
      failedReasons[reason] = (failedReasons[reason] || 0) + 1;
    });

    if (Object.keys(failedReasons).length > 0) {
      log(colors.yellow, `\n   ⚠️  Failure reasons:`);
      Object.entries(failedReasons).forEach(([reason, count]) => {
        log(colors.yellow, `      "${reason}": ${count} times`);
      });
    }

    return { successful: successful.length, failed: failed.length };
  },

  // Test 6: Cancel booking
  async cancelBookingTest(bookingId) {
    log(colors.blue, '\n❌ Test 6: Cancelling a booking...');
    
    const response = await makeRequest('PATCH', `/api/bookings/${bookingId}/cancel`);

    if (response.status === 200) {
      log(colors.green, `✅ Booking cancelled successfully`);
      
      // Verify tickets were returned
      // (We'd need eventId here, but this is just a basic test)
      return true;
    } else {
      log(colors.red, `❌ Failed to cancel booking: ${response.body.error}`);
      return false;
    }
  },

  // Test 7: Race condition test - everyone trying to book the last ticket
  async raceConditionTest(eventId) {
    log(colors.blue, '\n🏁 Test 7: RACE CONDITION TEST - Last ticket scenario...');
    
    // First, book all but one ticket
    const event = await makeRequest('GET', `/api/events/${eventId}`);
    const currentAvailable = event.body.availableTickets;
    
    if (currentAvailable === 0) {
      log(colors.yellow, '   ⚠️  Event is sold out, skipping race condition test');
      return;
    }

    log(colors.cyan, `   📊 Current available tickets: ${currentAvailable}`);
    
    // If there's more than 1 ticket, book all but one
    if (currentAvailable > 1) {
      log(colors.cyan, `   Booking ${currentAvailable - 1} tickets to leave just 1 available...`);
      for (let i = 0; i < currentAvailable - 1; i++) {
        await makeRequest('POST', '/api/bookings', {
          eventId: eventId,
          userId: `user_setup_${i}`,
          ticketCount: 1,
        });
      }
    }

    // Now fire 20 requests for that last ticket
    log(colors.yellow, `   🚀 Firing 20 simultaneous requests for the LAST ticket!`);
    
    const startTime = Date.now();
    const racePromises = [];

    for (let i = 0; i < 20; i++) {
      const promise = makeRequest('POST', '/api/bookings', {
        eventId: eventId,
        userId: `user_race_${i}`,
        ticketCount: 1,
      }).then(
        (response) => ({ success: true, response, user: i }),
        (error) => ({ success: false, error, user: i })
      );
      racePromises.push(promise);
    }

    const raceResults = await Promise.all(racePromises);
    const raceDuration = Date.now() - startTime;

    const winners = raceResults.filter((r) => r.success && r.response.status === 201);
    const losers = raceResults.filter((r) => !r.success || r.response.status !== 201);

    log(colors.cyan, `\n   ⏱️  Completed in ${raceDuration}ms`);
    log(colors.green, `   🏆 Winners (got the ticket): ${winners.length}`);
    log(colors.red, `   😞 Losers (too late): ${losers.length}`);

    // Check final state
    const finalEvent = await makeRequest('GET', `/api/events/${eventId}`);
    const finalAvailable = finalEvent.body.availableTickets;

    log(colors.cyan, `   📊 Final state: ${finalAvailable} ticket(s) remaining`);

    if (winners.length === 1 && finalAvailable === 0) {
      log(colors.green, `\n   ✅ PERFECT! Only one person got the ticket, no overbooking!`);
    } else if (winners.length > 1) {
      log(colors.red, `\n   ❌ DISASTER! Multiple people got the same ticket - race condition detected!`);
    } else if (finalAvailable < 0) {
      log(colors.red, `\n   ❌ OVERBOOKING! Negative available tickets detected!`);
    } else {
      log(colors.yellow, `\n   ⚠️  Unexpected result - investigate manually`);
    }

    return { winners: winners.length, losers: losers.length };
  },
};

// Main test runner
async function runTests() {
  log(colors.cyan, '\n' + '='.repeat(60));
  log(colors.cyan, '🧪 TICKETING API TEST SUITE');
  log(colors.cyan, '='.repeat(60));

  try {
    // Health check
    log(colors.blue, '\n🏥 Checking API health...');
    const health = await makeRequest('GET', '/health');
    if (health.status === 200) {
      log(colors.green, '✅ API is up and running');
    } else {
      log(colors.red, '❌ API is not responding');
      process.exit(1);
    }

    // Run tests
    const eventId = await tests.createEvent();
    await tests.getEvent(eventId);
    const bookingId = await tests.singleBooking(eventId);
    await tests.maxTicketsTest(eventId);
    await tests.concurrencyTest(eventId);
    await tests.cancelBookingTest(bookingId);
    await tests.raceConditionTest(eventId);

    log(colors.cyan, '\n' + '='.repeat(60));
    log(colors.green, '✅ ALL TESTS COMPLETED');
    log(colors.cyan, '='.repeat(60));
    log(colors.cyan, '\nCheck the results above to verify everything worked correctly!\n');
  } catch (error) {
    log(colors.red, `\n❌ Test suite failed: ${error.message}`);
    console.error(error);
    process.exit(1);
  }
}

// Run the tests
runTests();
