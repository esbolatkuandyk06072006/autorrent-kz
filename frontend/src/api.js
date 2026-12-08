const TOKEN_KEY = 'autorent_token'
const API_BASE = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '')

export const apiUrl = (path) => {
  if (!path) return API_BASE || '/'
  if (/^https?:\/\//i.test(path)) return path
  return `${API_BASE}${path.startsWith('/') ? path : `/${path}`}`
}

export const getToken = () => localStorage.getItem(TOKEN_KEY)
export const setToken = (token) => {
  if (token) localStorage.setItem(TOKEN_KEY, token)
  else localStorage.removeItem(TOKEN_KEY)
}

// Universal API client: sends JSON, attaches the JWT, unwraps page responses
// and converts backend errors into Error objects with fieldErrors.
export async function api(path, { method = 'GET', body, params } = {}) {
  const url = new URL(apiUrl(path), window.location.origin)
  if (params) {
    for (const [key, value] of Object.entries(params)) {
      if (value !== '' && value !== null && value !== undefined) {
        url.searchParams.set(key, value)
      }
    }
  }

  const headers = { 'Content-Type': 'application/json' }
  const token = getToken()
  if (token) headers.Authorization = `Bearer ${token}`

  const response = await fetch(url, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined
  })

  if (response.status === 204) return null

  const text = await response.text()
  let data = null
  try {
    data = text ? JSON.parse(text) : null
  } catch {
    data = { message: text }
  }

  if (!response.ok) {
    if (response.status === 401) setToken(null)
    const error = new Error(data?.message || `Ошибка HTTP ${response.status}`)
    error.status = response.status
    error.fieldErrors = data?.fieldErrors || null
    throw error
  }
  return data
}

export const apiGet = (path, params) => api(path, { params })
export const apiPost = (path, body) => api(path, { method: 'POST', body })
export const apiPut = (path, body) => api(path, { method: 'PUT', body })
export const apiPatch = (path, body, params) => api(path, { method: 'PATCH', body, params })
export const apiDelete = (path) => api(path, { method: 'DELETE' })

// Скачивание файла (PDF) с JWT: fetch → blob → временная ссылка для сохранения.
export async function apiDownload(path, filename) {
  const headers = {}
  const token = getToken()
  if (token) headers.Authorization = `Bearer ${token}`

  const response = await fetch(apiUrl(path), { method: 'GET', headers })
  if (!response.ok) {
    const text = await response.text()
    let data = null
    try {
      data = text ? JSON.parse(text) : null
    } catch {
      data = { message: text }
    }
    const error = new Error(data?.message || `Ошибка HTTP ${response.status}`)
    error.status = response.status
    throw error
  }

  const blob = await response.blob()
  const url = window.URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  window.URL.revokeObjectURL(url)
}

// Multipart upload: sends FormData (files) without a JSON Content-Type header.
// Used for uploading vehicle photos to /api/v1/vehicles/{id}/images.
// opts.token — свой Bearer-токен (signup-токен для KYC-документов до создания аккаунта).
export async function apiUpload(path, files, opts = {}) {
  const formData = new FormData()
  for (const file of files) formData.append('files', file)

  const headers = {}
  const token = opts.token || getToken()
  if (token) headers.Authorization = `Bearer ${token}`

  const response = await fetch(apiUrl(path), { method: 'POST', headers, body: formData })
  const text = await response.text()
  let data = null
  try {
    data = text ? JSON.parse(text) : null
  } catch {
    data = { message: text }
  }

  if (!response.ok) {
    if (!opts.token && response.status === 401) setToken(null)
    const error = new Error(data?.message || `Ошибка HTTP ${response.status}`)
    error.status = response.status
    error.fieldErrors = data?.fieldErrors || null
    throw error
  }
  return data
}

// Multipart upload with a single file + text fields (KYC: slot + file),
// свой Authorization-токен и произвольные поля формы.
// opts.method — 'GET' для чтения списка (без тела), по умолчанию POST.
export async function apiUploadSingle(path, formData, opts = {}) {
  const headers = {}
  const token = opts.token || getToken()
  if (token) headers.Authorization = `Bearer ${token}`
  const method = opts.method || 'POST'

  const response = await fetch(apiUrl(path), {
    method,
    headers,
    body: method === 'POST' ? formData : undefined
  })
  const text = await response.text()
  let data = null
  try {
    data = text ? JSON.parse(text) : null
  } catch {
    data = { message: text }
  }

  if (!response.ok) {
    if (!opts.token && response.status === 401) setToken(null)
    const error = new Error(data?.message || `Ошибка HTTP ${response.status}`)
    error.status = response.status
    error.fieldErrors = data?.fieldErrors || null
    throw error
  }
  return data
}

// Multipart upload with extra text fields (шаг 8: акт приёма-передачи —
// поля формы + несколько фото в одном запросе). FormData собирается на месте вызова.
export async function apiUploadForm(path, formData) {
  const headers = {}
  const token = getToken()
  if (token) headers.Authorization = `Bearer ${token}`

  const response = await fetch(apiUrl(path), { method: 'POST', headers, body: formData })
  const text = await response.text()
  let data = null
  try {
    data = text ? JSON.parse(text) : null
  } catch {
    data = { message: text }
  }

  if (!response.ok) {
    if (response.status === 401) setToken(null)
    const error = new Error(data?.message || `Ошибка HTTP ${response.status}`)
    error.status = response.status
    error.fieldErrors = data?.fieldErrors || null
    throw error
  }
  return data
}
