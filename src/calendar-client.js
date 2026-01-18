import { google } from 'googleapis';
import { authorize } from './auth.js';

/**
 * Google Calendar API Client wrapper
 */
class CalendarClient {
  constructor() {
    this.auth = null;
    this.calendar = null;
  }

  /**
   * Initialize the Calendar client with authentication
   */
  async initialize() {
    if (!this.auth) {
      this.auth = await authorize();
      this.calendar = google.calendar({ version: 'v3', auth: this.auth });
    }
    return this;
  }

  /**
   * List calendar events
   * @param {number} maxResults - Number of events to return (default 10)
   * @param {string} timeMin - Lower bound (ISO 8601) for event start time
   * @param {string} timeMax - Upper bound (ISO 8601) for event end time
   * @param {string} pageToken - Token for pagination
   * @returns {Promise<Object>} - List of events with nextPageToken
   */
  async listEvents(maxResults = 10, timeMin = null, timeMax = null, pageToken = null) {
    const params = {
      calendarId: 'primary',
      maxResults,
      singleEvents: true,
      orderBy: 'startTime',
    };

    // Default to current time if not specified
    if (!timeMin) {
      timeMin = new Date().toISOString();
    }
    params.timeMin = timeMin;

    if (timeMax) {
      params.timeMax = timeMax;
    }

    if (pageToken) {
      params.pageToken = pageToken;
    }

    const response = await this.calendar.events.list(params);
    const events = (response.data.items || []).map(event => this.formatEvent(event));

    return {
      events,
      nextPageToken: response.data.nextPageToken,
      summary: response.data.summary,
    };
  }

  /**
   * Get a specific calendar event
   * @param {string} eventId - The event ID
   * @returns {Promise<Object>} - Event details
   */
  async getEvent(eventId) {
    const response = await this.calendar.events.get({
      calendarId: 'primary',
      eventId: eventId,
    });

    return this.formatEvent(response.data);
  }

  /**
   * Create a new calendar event
   * @param {string} summary - Event title
   * @param {string} description - Event description
   * @param {string} startTime - Start time (ISO 8601)
   * @param {string} endTime - End time (ISO 8601)
   * @param {Array} attendees - Array of attendee email addresses
   * @param {string} location - Event location
   * @returns {Promise<Object>} - Created event
   */
  async createEvent(summary, description, startTime, endTime, attendees = [], location = null) {
    const event = {
      summary,
      description,
      start: {
        dateTime: startTime,
        timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      },
      end: {
        dateTime: endTime,
        timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      },
    };

    if (attendees && attendees.length > 0) {
      event.attendees = attendees.map(email => ({ email }));
    }

    if (location) {
      event.location = location;
    }

    const response = await this.calendar.events.insert({
      calendarId: 'primary',
      requestBody: event,
      sendUpdates: 'all', // Send email notifications to attendees
    });

    return this.formatEvent(response.data);
  }

  /**
   * Update an existing calendar event
   * @param {string} eventId - The event ID
   * @param {Object} updates - Object containing fields to update
   * @returns {Promise<Object>} - Updated event
   */
  async updateEvent(eventId, updates) {
    // Get the existing event first
    const existingEvent = await this.calendar.events.get({
      calendarId: 'primary',
      eventId: eventId,
    });

    const event = { ...existingEvent.data };

    // Apply updates
    if (updates.summary !== undefined) {
      event.summary = updates.summary;
    }
    if (updates.description !== undefined) {
      event.description = updates.description;
    }
    if (updates.location !== undefined) {
      event.location = updates.location;
    }
    if (updates.startTime !== undefined) {
      event.start = {
        dateTime: updates.startTime,
        timeZone: event.start.timeZone || Intl.DateTimeFormat().resolvedOptions().timeZone,
      };
    }
    if (updates.endTime !== undefined) {
      event.end = {
        dateTime: updates.endTime,
        timeZone: event.end.timeZone || Intl.DateTimeFormat().resolvedOptions().timeZone,
      };
    }
    if (updates.attendees !== undefined) {
      event.attendees = updates.attendees.map(email => ({ email }));
    }

    const response = await this.calendar.events.update({
      calendarId: 'primary',
      eventId: eventId,
      requestBody: event,
      sendUpdates: 'all', // Send email notifications to attendees
    });

    return this.formatEvent(response.data);
  }

  /**
   * Delete a calendar event
   * @param {string} eventId - The event ID
   * @returns {Promise<Object>} - Deletion confirmation
   */
  async deleteEvent(eventId) {
    await this.calendar.events.delete({
      calendarId: 'primary',
      eventId: eventId,
      sendUpdates: 'all', // Send cancellation emails to attendees
    });

    return {
      id: eventId,
      deleted: true,
    };
  }

  /**
   * Format event data for consistent API responses
   * @param {Object} event - Raw event from Google Calendar API
   * @returns {Object} - Formatted event
   */
  formatEvent(event) {
    const formatted = {
      id: event.id,
      summary: event.summary || 'No title',
      description: event.description || '',
      location: event.location || '',
      status: event.status,
      htmlLink: event.htmlLink,
      created: event.created,
      updated: event.updated,
    };

    // Handle start time (can be dateTime or date for all-day events)
    if (event.start) {
      formatted.start = event.start.dateTime || event.start.date;
      formatted.startTimeZone = event.start.timeZone;
    }

    // Handle end time
    if (event.end) {
      formatted.end = event.end.dateTime || event.end.date;
      formatted.endTimeZone = event.end.timeZone;
    }

    // Handle attendees
    if (event.attendees && event.attendees.length > 0) {
      formatted.attendees = event.attendees.map(attendee => ({
        email: attendee.email,
        responseStatus: attendee.responseStatus,
        displayName: attendee.displayName,
        organizer: attendee.organizer || false,
      }));
    } else {
      formatted.attendees = [];
    }

    // Include organizer info
    if (event.organizer) {
      formatted.organizer = {
        email: event.organizer.email,
        displayName: event.organizer.displayName,
        self: event.organizer.self || false,
      };
    }

    return formatted;
  }
}

export default CalendarClient;
