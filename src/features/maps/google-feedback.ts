import { GoogleConnectionError } from './google-session';

/** Operator feedback only. Never include provider bodies, request URLs or credentials. */
export function googleConnectionFeedback(error: unknown): string {
  const code = error instanceof GoogleConnectionError ? error.code : 'unavailable';
  switch (code) {
    case 'denied':
      return 'Google denied satellite access. Check the server API key, its API/IP restrictions, Map Tiles API and billing in Google Cloud. This is not the app’s daily request allowance.';
    case 'quota':
      return 'Google reported a map usage limit. Check the Google Cloud quota before trying again.';
    case 'invalid_response':
      return 'Google returned an unusable satellite response. Check imagery coverage and the Google connection before reopening the preview.';
    default:
      return 'The satellite service could not be reached. Check the server connection and certificate setup before trying again.';
  }
}

/** Allowlisted fields prevent raw fetch errors from leaking keys or signed sessions. */
export function googleFailureDetails(error: unknown) {
  return error instanceof GoogleConnectionError
    ? { code: error.code, httpStatus: error.httpStatus }
    : { code: 'unavailable' as const, httpStatus: undefined };
}
