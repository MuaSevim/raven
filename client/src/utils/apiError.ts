/** Turns an axios/Firebase error into one user-facing sentence. */
export function getApiErrorMessage(err: any, fallback = 'Something went wrong. Please try again.'): string {
  const msg = err?.response?.data?.message;
  if (msg) return Array.isArray(msg) ? msg.join('\n') : String(msg);
  if (err?.code === 'ERR_NETWORK' || err?.message?.includes('Network')) {
    return 'Unable to reach the server. Please check your connection.';
  }
  return err?.message || fallback;
}
