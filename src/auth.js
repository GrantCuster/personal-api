import { google } from 'googleapis';
import fs from 'fs';
import { promisify } from 'util';
import readline from 'readline';

const readFile = promisify(fs.readFile);
const writeFile = promisify(fs.writeFile);

const TOKEN_PATH = 'token.json';
const CREDENTIALS_PATH = 'credentials.json';

// Gmail and Calendar API scopes
const SCOPES = [
  'https://www.googleapis.com/auth/gmail.modify',
  'https://www.googleapis.com/auth/calendar',
];

/**
 * Generate OAuth2 client and get authorization
 */
async function authorize() {
  try {
    // Load credentials
    const credentials = JSON.parse(await readFile(CREDENTIALS_PATH, 'utf-8'));
    const { client_secret, client_id, redirect_uris } = credentials.installed || credentials.web;

    const oAuth2Client = new google.auth.OAuth2(
      client_id,
      client_secret,
      redirect_uris[0]
    );

    // Check if we already have a token
    try {
      const token = JSON.parse(await readFile(TOKEN_PATH, 'utf-8'));
      oAuth2Client.setCredentials(token);
      console.log('✓ Token already exists and is loaded.');
      return oAuth2Client;
    } catch (err) {
      // No token exists, need to generate one
      return getNewToken(oAuth2Client);
    }
  } catch (err) {
    console.error('Error loading credentials:', err.message);
    console.error('\nMake sure you have created credentials.json:');
    console.error('1. Go to https://console.cloud.google.com/');
    console.error('2. Create a new project (or select existing)');
    console.error('3. Enable Gmail API');
    console.error('4. Create OAuth 2.0 credentials (Desktop app)');
    console.error('5. Download credentials and save as credentials.json');
    process.exit(1);
  }
}

/**
 * Get new OAuth token by prompting user to visit URL
 */
function getNewToken(oAuth2Client) {
  return new Promise((resolve, reject) => {
    const authUrl = oAuth2Client.generateAuthUrl({
      access_type: 'offline',
      scope: SCOPES,
    });

    console.log('\n=== Gmail API Authentication ===');
    console.log('\nAuthorize this app by visiting this URL:');
    console.log('\n' + authUrl + '\n');
    console.log('After authorizing, Google will try to redirect to localhost.');
    console.log('The page may show "localhost refused to connect" - this is normal.');
    console.log('Copy the CODE from the URL bar (the part after "code=")');
    console.log('Example: http://localhost/?code=YOUR_CODE_HERE&scope=...');
    console.log('         ^^^^^^^^^^^^^^^^^^^^');
    console.log('         Copy this part only\n');

    const rl = readline.createInterface({
      input: process.stdin,
      output: process.stdout,
    });

    rl.question('Enter the authorization code: ', async (code) => {
      rl.close();

      try {
        const { tokens } = await oAuth2Client.getToken(code);
        oAuth2Client.setCredentials(tokens);

        // Save token for future use
        await writeFile(TOKEN_PATH, JSON.stringify(tokens));
        console.log('\n✓ Token saved to', TOKEN_PATH);
        console.log('✓ Authentication successful!\n');

        resolve(oAuth2Client);
      } catch (err) {
        console.error('Error retrieving access token:', err.message);
        reject(err);
      }
    });
  });
}

// Run auth if called directly
if (import.meta.url === `file://${process.argv[1]}`) {
  authorize()
    .then(() => {
      console.log('You can now run: npm start');
      process.exit(0);
    })
    .catch((err) => {
      console.error('Authentication failed:', err);
      process.exit(1);
    });
}

export { authorize, SCOPES };
