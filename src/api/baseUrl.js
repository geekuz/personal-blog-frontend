const configuredBaseUrl = import.meta.env.VITE_API_BASE_URL?.trim()

// Production is served from the same origin as the API. Local development and
// cross-origin test environments can still override this with VITE_API_BASE_URL.
export const API_BASE_URL = (configuredBaseUrl || '/api/v1').replace(/\/+$/, '')

export function apiUrl(path) {
  return `${API_BASE_URL}${path}`
}
