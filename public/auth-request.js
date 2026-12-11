// Bound UI waiting without retrying account mutations or claiming they were cancelled.
export async function authRequest(operation, {timeoutMs = 20000, email = false} = {}) {
  const uncertain = email
    ? 'We could not confirm your email request. It may still arrive. Check your inbox and spam folder before requesting another link, or contact Calvren support.'
    : 'We could not confirm the account action. Refresh to check your account before trying again, or contact Calvren support.';
  let timer;
  try {
    return await Promise.race([
      Promise.resolve().then(operation).then(result => {
        if (!result || typeof result !== 'object' || Array.isArray(result) ||
            (!Object.hasOwn(result, 'error') && !Object.hasOwn(result, 'data'))) throw Error(uncertain);
        if (result.error) throw result.error;
        if (result.error !== null && (!result.data || typeof result.data !== 'object' || Array.isArray(result.data))) throw Error(uncertain);
        return result;
      }).catch(error => {
        if (error instanceof TypeError || /failed to fetch|network request failed/i.test(error?.message || '')) throw Error(uncertain);
        throw error;
      }),
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(Error('The connection timed out. ' + uncertain)), timeoutMs);
      })
    ]);
  } finally { clearTimeout(timer); }
}
