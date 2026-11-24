SwaggerUIBundle({
  url: '/openapi.json',
  dom_id: '#swagger-ui',
  validatorUrl: null,
  deepLinking: true,
  defaultModelsExpandDepth: 0,
  requestInterceptor: async request => {
    const url = new URL(request.url, location.href)
    if (url.origin === location.origin && ['/api/profile','/api/inventory','/api/inventory/import','/api/inventory/connection'].includes(url.pathname) && request.method.toUpperCase() === 'POST') {
      const token = () => document.cookie.match(/(?:^|;\s*)csrftoken=([^;]+)/)?.[1]
      if (!token()) await fetch('/api/profile')
      request.headers['X-CSRFToken'] = token()
    }
    return request
  }
})
