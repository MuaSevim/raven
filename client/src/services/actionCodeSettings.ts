/**
 * Firebase ActionCodeSettings for verification and password-reset emails.
 *
 * Firebase Dynamic Links has been shut down, so we no longer use a dynamic link
 * domain or handleCodeInApp. Emails open Firebase's hosted action page (verify /
 * reset password there), then the user returns to the app. The verification
 * screen has an "I've Verified My Email" button that reloads the session.
 * `url` must be an authorized domain (the default *.firebaseapp.com is).
 */

export const actionCodeSettings = {
  url: "https://raven-app-e21c2.firebaseapp.com",
};
