export async function api(path, options = {}) {
  const response = await fetch('/api' + path, {
    ...options, credentials: 'same-origin',
    headers: { ...(options.method && options.method !== 'GET' ? { 'Content-Type': 'application/json' } : {}), ...options.headers },
    ...(options.body !== undefined ? { body: JSON.stringify(options.body) } : {})
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || 'Unable to reach the server. Please try again.');
  return data;
}
