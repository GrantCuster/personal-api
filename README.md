# Personal Google API Server

A simple REST API server for accessing your Gmail and Google Calendar accounts. Built for personal use with Node.js, Express, and Google APIs.

## Features

### Email
- List emails from inbox with pagination
- Read full email content
- Archive emails
- Reply to emails
- Compose and send new emails

### Calendar
- List upcoming calendar events
- Get event details
- Create new events
- Update existing events
- Delete events

### General
- OAuth 2.0 authentication with automatic token refresh
- Localhost-only binding for security

## Setup

### 1. Install Dependencies

```bash
npm install
```

### 2. Create Google Cloud Project and Enable APIs

1. Go to [Google Cloud Console](https://console.cloud.google.com/)
2. Create a new project (or select existing)
3. Enable the required APIs:
   - Navigate to "APIs & Services" > "Library"
   - Search for "Gmail API" and click "Enable"
   - Search for "Google Calendar API" and click "Enable"

### 3. Create OAuth 2.0 Credentials

1. Go to "APIs & Services" > "Credentials"
2. Click "Create Credentials" > "OAuth client ID"
3. If prompted, configure the OAuth consent screen:
   - Choose "External" user type
   - Fill in required fields (app name, user support email, developer email)
   - Add your email as a test user
   - Add scopes:
     - `https://www.googleapis.com/auth/gmail.modify`
     - `https://www.googleapis.com/auth/calendar`
4. Select "Desktop app" as the application type
5. Name it (e.g., "Gmail API Client")
6. Download the credentials JSON file
7. Rename it to `credentials.json` and place it in the project root

### 4. Authenticate

Run the authentication script:

```bash
npm run auth
```

This will:
1. Generate an authorization URL
2. Prompt you to visit the URL in your browser
3. After you grant permissions, Google will redirect to localhost (which will fail - that's expected)
4. Copy the authorization code from the URL bar (the part after `code=`)
5. Paste it into the terminal
6. Save a `token.json` file for future use

**Note:** When the browser tries to redirect to localhost, you'll see "This site can't be reached" or "refused to connect". This is normal - just copy the code from the URL bar.

Example URL after authorization:
```
http://localhost/?code=4/0AWtgzh5abc123def456&scope=https://...
```
Copy just the code part: `4/0AWtgzh5abc123def456`

**Important:** If you previously authenticated with only Gmail access, you'll need to re-authenticate to grant Calendar permissions. Delete `token.json` and run `npm run auth` again.

### 5. Start the Server

```bash
npm start
```

The server will run on `http://127.0.0.1:3000`

## API Endpoints

### List Emails

```bash
GET /emails?maxResults=20&pageToken=<token>
```

Returns a list of emails from your inbox with pagination.

Query parameters:
- `maxResults` (optional): Number of emails to return (default: 20)
- `pageToken` (optional): Token for next page

Example:
```bash
curl http://localhost:3000/emails?maxResults=10
```

Response:
```json
{
  "emails": [
    {
      "id": "123abc",
      "threadId": "123abc",
      "snippet": "Email preview text...",
      "from": "sender@example.com",
      "subject": "Email Subject",
      "date": "Mon, 17 Jan 2026 10:30:00 -0800",
      "labels": ["INBOX", "UNREAD"]
    }
  ],
  "nextPageToken": "xyz789",
  "resultSizeEstimate": 42
}
```

### Get Email Details

```bash
GET /emails/:id
```

Returns full details of a specific email including body content.

Example:
```bash
curl http://localhost:3000/emails/123abc
```

Response:
```json
{
  "id": "123abc",
  "threadId": "123abc",
  "from": "sender@example.com",
  "to": "you@example.com",
  "subject": "Email Subject",
  "date": "Mon, 17 Jan 2026 10:30:00 -0800",
  "snippet": "Email preview...",
  "labels": ["INBOX"],
  "body": {
    "text": "Plain text content",
    "html": "<html>HTML content</html>"
  }
}
```

### Archive Email

```bash
POST /emails/:id/archive
```

Removes the INBOX label from an email (archives it).

Example:
```bash
curl -X POST http://localhost:3000/emails/123abc/archive
```

Response:
```json
{
  "success": true,
  "message": "Email archived",
  "id": "123abc",
  "labels": ["UNREAD"]
}
```

### Reply to Email

```bash
POST /emails/:id/reply
Content-Type: application/json

{
  "body": "Reply text"
}
```

Sends a reply to the specified email.

Example:
```bash
curl -X POST http://localhost:3000/emails/123abc/reply \
  -H "Content-Type: application/json" \
  -d '{"body":"Thanks for your email!"}'
```

Response:
```json
{
  "success": true,
  "message": "Reply sent",
  "id": "456def",
  "threadId": "123abc"
}
```

### Send New Email

```bash
POST /emails
Content-Type: application/json

{
  "to": "recipient@example.com",
  "subject": "Subject line",
  "body": "Email body text"
}
```

Sends a new email.

Example:
```bash
curl -X POST http://localhost:3000/emails \
  -H "Content-Type: application/json" \
  -d '{
    "to":"friend@example.com",
    "subject":"Hello",
    "body":"Just saying hi!"
  }'
```

Response:
```json
{
  "success": true,
  "message": "Email sent",
  "id": "789ghi",
  "threadId": "789ghi"
}
```

## Calendar Endpoints

### List Calendar Events

```bash
GET /calendar/events?maxResults=10&timeMin=<ISO8601>&timeMax=<ISO8601>&pageToken=<token>
```

Returns a list of upcoming calendar events.

Query parameters:
- `maxResults` (optional): Number of events to return (default: 10)
- `timeMin` (optional): Start time filter in ISO 8601 format (defaults to current time)
- `timeMax` (optional): End time filter in ISO 8601 format
- `pageToken` (optional): Token for next page

Example:
```bash
curl "http://localhost:3000/calendar/events?maxResults=5"
```

Response:
```json
{
  "events": [
    {
      "id": "abc123",
      "summary": "Team Meeting",
      "description": "Weekly sync",
      "location": "Conference Room A",
      "start": "2026-01-20T10:00:00-08:00",
      "end": "2026-01-20T11:00:00-08:00",
      "status": "confirmed",
      "attendees": [
        {
          "email": "colleague@example.com",
          "responseStatus": "accepted"
        }
      ]
    }
  ],
  "nextPageToken": "xyz789",
  "summary": "primary"
}
```

### Get Event Details

```bash
GET /calendar/events/:id
```

Returns full details of a specific calendar event.

Example:
```bash
curl http://localhost:3000/calendar/events/abc123
```

Response:
```json
{
  "id": "abc123",
  "summary": "Team Meeting",
  "description": "Weekly sync",
  "location": "Conference Room A",
  "start": "2026-01-20T10:00:00-08:00",
  "end": "2026-01-20T11:00:00-08:00",
  "startTimeZone": "America/Los_Angeles",
  "endTimeZone": "America/Los_Angeles",
  "status": "confirmed",
  "htmlLink": "https://calendar.google.com/calendar/event?eid=...",
  "created": "2026-01-15T09:00:00Z",
  "updated": "2026-01-15T09:30:00Z",
  "attendees": [
    {
      "email": "colleague@example.com",
      "responseStatus": "accepted",
      "displayName": "Colleague Name",
      "organizer": false
    }
  ],
  "organizer": {
    "email": "you@example.com",
    "displayName": "Your Name",
    "self": true
  }
}
```

### Create Calendar Event

```bash
POST /calendar/events
Content-Type: application/json

{
  "summary": "Event title",
  "description": "Event description",
  "startTime": "2026-01-20T10:00:00-08:00",
  "endTime": "2026-01-20T11:00:00-08:00",
  "attendees": ["colleague@example.com"],
  "location": "Conference Room A"
}
```

Creates a new calendar event. Email notifications are sent to attendees.

Required fields:
- `summary`: Event title
- `startTime`: Start time in ISO 8601 format
- `endTime`: End time in ISO 8601 format

Optional fields:
- `description`: Event description
- `attendees`: Array of attendee email addresses
- `location`: Event location

Example:
```bash
curl -X POST http://localhost:3000/calendar/events \
  -H "Content-Type: application/json" \
  -d '{
    "summary": "Coffee Chat",
    "description": "Catch up over coffee",
    "startTime": "2026-01-21T14:00:00-08:00",
    "endTime": "2026-01-21T15:00:00-08:00",
    "attendees": ["friend@example.com"],
    "location": "Local Coffee Shop"
  }'
```

Response:
```json
{
  "success": true,
  "message": "Event created",
  "event": {
    "id": "def456",
    "summary": "Coffee Chat",
    "start": "2026-01-21T14:00:00-08:00",
    "end": "2026-01-21T15:00:00-08:00",
    ...
  }
}
```

### Update Calendar Event

```bash
PUT /calendar/events/:id
Content-Type: application/json

{
  "summary": "Updated title",
  "startTime": "2026-01-20T11:00:00-08:00"
}
```

Updates an existing calendar event. Only include fields you want to change. Email notifications are sent to attendees.

Updatable fields:
- `summary`: Event title
- `description`: Event description
- `startTime`: Start time in ISO 8601 format
- `endTime`: End time in ISO 8601 format
- `attendees`: Array of attendee email addresses
- `location`: Event location

Example:
```bash
curl -X PUT http://localhost:3000/calendar/events/abc123 \
  -H "Content-Type: application/json" \
  -d '{
    "summary": "Team Meeting - RESCHEDULED",
    "startTime": "2026-01-20T15:00:00-08:00",
    "endTime": "2026-01-20T16:00:00-08:00"
  }'
```

Response:
```json
{
  "success": true,
  "message": "Event updated",
  "event": {
    "id": "abc123",
    "summary": "Team Meeting - RESCHEDULED",
    "start": "2026-01-20T15:00:00-08:00",
    ...
  }
}
```

### Delete Calendar Event

```bash
DELETE /calendar/events/:id
```

Deletes a calendar event. Cancellation emails are sent to attendees.

Example:
```bash
curl -X DELETE http://localhost:3000/calendar/events/abc123
```

Response:
```json
{
  "success": true,
  "message": "Event deleted",
  "id": "abc123",
  "deleted": true
}
```

### Health Check

```bash
GET /health
```

Returns server status.

## Project Structure

```
personal-api/
├── src/
│   ├── auth.js            # OAuth authentication handler
│   ├── gmail-client.js    # Gmail API client wrapper
│   ├── calendar-client.js # Calendar API client wrapper
│   └── server.js          # Express server with API routes
├── credentials.json       # OAuth credentials (not in git)
├── token.json             # OAuth token (not in git, auto-generated)
├── .env                   # Environment variables (not in git)
├── .env.example           # Example environment config
├── .gitignore
├── package.json
└── README.md
```

## Security Notes

- Server binds to `127.0.0.1` (localhost only) by default
- OAuth credentials and tokens are ignored by git
- Token automatically refreshes when expired
- For personal use only - not designed for multi-user scenarios

## Troubleshooting

### "Not authenticated" error

Run `npm run auth` to authenticate with Gmail.

### "Invalid credentials" error

Make sure `credentials.json` is in the project root and contains valid OAuth 2.0 credentials.

### Token expired errors

The token should refresh automatically. If issues persist, delete `token.json` and run `npm run auth` again.

## Future Enhancements

### Email
- Search functionality
- Label management
- Attachment handling
- Mark as read/unread
- Delete/trash emails
- Batch operations
- Draft support

### Calendar
- Recurring events support
- Multiple calendar support
- Event search
- Free/busy queries
- Calendar sharing management

### General
- Push notifications via webhooks
- Rate limiting
- Request logging
