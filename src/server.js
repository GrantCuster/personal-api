import express from 'express';
import dotenv from 'dotenv';
import GmailClient from './gmail-client.js';
import CalendarClient from './calendar-client.js';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(express.json());

// Initialize Gmail client
let gmailClient = null;

async function initializeGmailClient() {
  if (!gmailClient) {
    gmailClient = new GmailClient();
    await gmailClient.initialize();
    console.log('✓ Gmail API client initialized');
  }
  return gmailClient;
}

// Initialize Calendar client
let calendarClient = null;

async function initializeCalendarClient() {
  if (!calendarClient) {
    calendarClient = new CalendarClient();
    await calendarClient.initialize();
    console.log('✓ Calendar API client initialized');
  }
  return calendarClient;
}

// Error handler middleware
function asyncHandler(fn) {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

// Routes

/**
 * GET /emails
 * List emails from inbox with pagination
 * Query params:
 *   - maxResults: number of emails to return (default 20)
 *   - pageToken: token for pagination
 */
app.get('/emails', asyncHandler(async (req, res) => {
  const client = await initializeGmailClient();
  const maxResults = parseInt(req.query.maxResults) || 20;
  const pageToken = req.query.pageToken || null;

  const result = await client.listEmails(maxResults, pageToken);
  res.json(result);
}));

/**
 * GET /emails/:id
 * Get full details of a specific email
 */
app.get('/emails/:id', asyncHandler(async (req, res) => {
  const client = await initializeGmailClient();
  const email = await client.getEmail(req.params.id);
  res.json(email);
}));

/**
 * POST /emails/:id/archive
 * Archive an email (remove from inbox)
 */
app.post('/emails/:id/archive', asyncHandler(async (req, res) => {
  const client = await initializeGmailClient();
  const result = await client.archiveEmail(req.params.id);
  res.json({
    success: true,
    message: 'Email archived',
    ...result,
  });
}));

/**
 * POST /emails/:id/reply
 * Reply to an email
 * Body:
 *   - body: reply text
 */
app.post('/emails/:id/reply', asyncHandler(async (req, res) => {
  const client = await initializeGmailClient();
  const { body } = req.body;

  if (!body) {
    return res.status(400).json({
      error: 'Missing required field: body',
    });
  }

  const result = await client.replyToEmail(req.params.id, body);
  res.json({
    success: true,
    message: 'Reply sent',
    ...result,
  });
}));

/**
 * POST /emails
 * Send a new email
 * Body:
 *   - to: recipient email address
 *   - subject: email subject
 *   - body: email body text
 */
app.post('/emails', asyncHandler(async (req, res) => {
  const client = await initializeGmailClient();
  const { to, subject, body } = req.body;

  if (!to || !subject || !body) {
    return res.status(400).json({
      error: 'Missing required fields: to, subject, body',
    });
  }

  const result = await client.sendEmail(to, subject, body);
  res.json({
    success: true,
    message: 'Email sent',
    ...result,
  });
}));

// Calendar Routes

/**
 * GET /calendar/events
 * List calendar events
 * Query params:
 *   - maxResults: number of events to return (default 10)
 *   - timeMin: start time filter (ISO 8601)
 *   - timeMax: end time filter (ISO 8601)
 *   - pageToken: token for pagination
 */
app.get('/calendar/events', asyncHandler(async (req, res) => {
  const client = await initializeCalendarClient();
  const maxResults = parseInt(req.query.maxResults) || 10;
  const timeMin = req.query.timeMin || null;
  const timeMax = req.query.timeMax || null;
  const pageToken = req.query.pageToken || null;

  const result = await client.listEvents(maxResults, timeMin, timeMax, pageToken);
  res.json(result);
}));

/**
 * GET /calendar/events/:id
 * Get details of a specific calendar event
 */
app.get('/calendar/events/:id', asyncHandler(async (req, res) => {
  const client = await initializeCalendarClient();
  const event = await client.getEvent(req.params.id);
  res.json(event);
}));

/**
 * POST /calendar/events
 * Create a new calendar event
 * Body:
 *   - summary: event title (required)
 *   - description: event description
 *   - startTime: start time ISO 8601 (required)
 *   - endTime: end time ISO 8601 (required)
 *   - attendees: array of attendee email addresses
 *   - location: event location
 */
app.post('/calendar/events', asyncHandler(async (req, res) => {
  const client = await initializeCalendarClient();
  const { summary, description, startTime, endTime, attendees, location } = req.body;

  if (!summary || !startTime || !endTime) {
    return res.status(400).json({
      error: 'Missing required fields: summary, startTime, endTime',
    });
  }

  const result = await client.createEvent(
    summary,
    description || '',
    startTime,
    endTime,
    attendees || [],
    location || null
  );

  res.json({
    success: true,
    message: 'Event created',
    event: result,
  });
}));

/**
 * PUT /calendar/events/:id
 * Update an existing calendar event
 * Body: any of the following fields
 *   - summary: event title
 *   - description: event description
 *   - startTime: start time ISO 8601
 *   - endTime: end time ISO 8601
 *   - attendees: array of attendee email addresses
 *   - location: event location
 */
app.put('/calendar/events/:id', asyncHandler(async (req, res) => {
  const client = await initializeCalendarClient();
  const updates = req.body;

  const result = await client.updateEvent(req.params.id, updates);
  res.json({
    success: true,
    message: 'Event updated',
    event: result,
  });
}));

/**
 * DELETE /calendar/events/:id
 * Delete a calendar event
 */
app.delete('/calendar/events/:id', asyncHandler(async (req, res) => {
  const client = await initializeCalendarClient();
  const result = await client.deleteEvent(req.params.id);
  res.json({
    success: true,
    message: 'Event deleted',
    ...result,
  });
}));

/**
 * GET /health
 * Health check endpoint
 */
app.get('/health', (req, res) => {
  res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
  });
});

// Error handling middleware
app.use((err, req, res, next) => {
  console.error('Error:', err);

  if (err.code === 'ENOENT' && err.path === 'token.json') {
    return res.status(401).json({
      error: 'Not authenticated',
      message: 'Run "npm run auth" to authenticate with Gmail',
    });
  }

  res.status(err.status || 500).json({
    error: err.message || 'Internal server error',
  });
});

// 404 handler
app.use((req, res) => {
  res.status(404).json({
    error: 'Not found',
    message: `Route ${req.method} ${req.path} not found`,
  });
});

// Start server
app.listen(PORT, '127.0.0.1', () => {
  console.log(`\n✓ Personal API server running on http://127.0.0.1:${PORT}`);
  console.log('\nAvailable endpoints:');
  console.log('\n  Email:');
  console.log('    GET    /emails              - List inbox emails');
  console.log('    GET    /emails/:id          - Get email details');
  console.log('    POST   /emails/:id/archive  - Archive email');
  console.log('    POST   /emails/:id/reply    - Reply to email');
  console.log('    POST   /emails              - Send new email');
  console.log('\n  Calendar:');
  console.log('    GET    /calendar/events     - List calendar events');
  console.log('    GET    /calendar/events/:id - Get event details');
  console.log('    POST   /calendar/events     - Create new event');
  console.log('    PUT    /calendar/events/:id - Update event');
  console.log('    DELETE /calendar/events/:id - Delete event');
  console.log('\n  Other:');
  console.log('    GET    /health              - Health check\n');
});
