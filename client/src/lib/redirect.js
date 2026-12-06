// Only allow redirects inside the app (prevents open-redirects such as ?redirect=https://evil.example).
export const safeRedirect = (value) => (value && value.startsWith('/') && !value.startsWith('//') ? value : '/')
