import { google } from 'googleapis';
import { authorize } from './auth.js';

/**
 * Gmail API Client wrapper
 */
class GmailClient {
  constructor() {
    this.auth = null;
    this.gmail = null;
  }

  /**
   * Initialize the Gmail client with authentication
   */
  async initialize() {
    if (!this.auth) {
      this.auth = await authorize();
      this.gmail = google.gmail({ version: 'v1', auth: this.auth });
    }
    return this;
  }

  /**
   * List emails from inbox with pagination
   * @param {number} maxResults - Number of emails to return (default 20)
   * @param {string} pageToken - Token for pagination
   * @returns {Promise<Object>} - List of emails with nextPageToken
   */
  async listEmails(maxResults = 20, pageToken = null) {
    const params = {
      userId: 'me',
      labelIds: ['INBOX'],
      maxResults,
    };

    if (pageToken) {
      params.pageToken = pageToken;
    }

    const response = await this.gmail.users.messages.list(params);
    const messages = response.data.messages || [];

    // Get full details for each message
    const emails = await Promise.all(
      messages.map(async (message) => {
        const details = await this.getEmail(message.id);
        return {
          id: message.id,
          threadId: message.threadId,
          snippet: details.snippet,
          from: details.from,
          subject: details.subject,
          date: details.date,
          labels: details.labels,
        };
      })
    );

    return {
      emails,
      nextPageToken: response.data.nextPageToken,
      resultSizeEstimate: response.data.resultSizeEstimate,
    };
  }

  /**
   * Get full email details
   * @param {string} messageId - The message ID
   * @returns {Promise<Object>} - Full email details
   */
  async getEmail(messageId) {
    const response = await this.gmail.users.messages.get({
      userId: 'me',
      id: messageId,
      format: 'full',
    });

    const message = response.data;
    const headers = message.payload.headers;

    // Extract common headers
    const getHeader = (name) => {
      const header = headers.find((h) => h.name.toLowerCase() === name.toLowerCase());
      return header ? header.value : '';
    };

    // Get email body
    const body = this.extractBody(message.payload);

    return {
      id: message.id,
      threadId: message.threadId,
      snippet: message.snippet,
      from: getHeader('From'),
      to: getHeader('To'),
      subject: getHeader('Subject'),
      date: getHeader('Date'),
      labels: message.labelIds || [],
      body: body,
      raw: message,
    };
  }

  /**
   * Extract body from email payload
   */
  extractBody(payload) {
    let body = { text: '', html: '' };

    if (payload.body.data) {
      const text = Buffer.from(payload.body.data, 'base64').toString('utf-8');
      if (payload.mimeType === 'text/html') {
        body.html = text;
      } else {
        body.text = text;
      }
    }

    // Handle multipart messages
    if (payload.parts) {
      payload.parts.forEach((part) => {
        if (part.mimeType === 'text/plain' && part.body.data) {
          body.text = Buffer.from(part.body.data, 'base64').toString('utf-8');
        } else if (part.mimeType === 'text/html' && part.body.data) {
          body.html = Buffer.from(part.body.data, 'base64').toString('utf-8');
        } else if (part.parts) {
          // Nested multipart
          const nested = this.extractBody(part);
          body.text = body.text || nested.text;
          body.html = body.html || nested.html;
        }
      });
    }

    return body;
  }

  /**
   * Archive an email (remove INBOX label)
   * @param {string} messageId - The message ID
   * @returns {Promise<Object>} - Updated message
   */
  async archiveEmail(messageId) {
    const response = await this.gmail.users.messages.modify({
      userId: 'me',
      id: messageId,
      requestBody: {
        removeLabelIds: ['INBOX'],
      },
    });

    return {
      id: response.data.id,
      labels: response.data.labelIds,
    };
  }

  /**
   * Reply to an email
   * @param {string} messageId - Original message ID
   * @param {string} body - Reply body text
   * @returns {Promise<Object>} - Sent message
   */
  async replyToEmail(messageId, body) {
    // Get original message to extract headers
    const originalMessage = await this.getEmail(messageId);

    // Create email headers for reply
    const subject = originalMessage.subject.startsWith('Re:')
      ? originalMessage.subject
      : `Re: ${originalMessage.subject}`;

    const to = originalMessage.from;
    const threadId = originalMessage.threadId;

    // Build RFC 2822 formatted email
    const email = [
      `To: ${to}`,
      `Subject: ${subject}`,
      `In-Reply-To: ${messageId}`,
      `References: ${messageId}`,
      '',
      body,
    ].join('\n');

    const encodedEmail = Buffer.from(email)
      .toString('base64')
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=+$/, '');

    const response = await this.gmail.users.messages.send({
      userId: 'me',
      requestBody: {
        raw: encodedEmail,
        threadId: threadId,
      },
    });

    return {
      id: response.data.id,
      threadId: response.data.threadId,
    };
  }

  /**
   * Send a new email
   * @param {string} to - Recipient email
   * @param {string} subject - Email subject
   * @param {string} body - Email body text
   * @returns {Promise<Object>} - Sent message
   */
  async sendEmail(to, subject, body) {
    // Build RFC 2822 formatted email
    const email = [
      `To: ${to}`,
      `Subject: ${subject}`,
      '',
      body,
    ].join('\n');

    const encodedEmail = Buffer.from(email)
      .toString('base64')
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=+$/, '');

    const response = await this.gmail.users.messages.send({
      userId: 'me',
      requestBody: {
        raw: encodedEmail,
      },
    });

    return {
      id: response.data.id,
      threadId: response.data.threadId,
    };
  }
}

export default GmailClient;
