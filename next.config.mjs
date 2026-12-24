export default {
  serverExternalPackages: ['mongoose', 'busboy'],
  async rewrites() {
    return [{ source: '/api/uploads/:path(.+)', destination: '/files?path=:path' }]
  },
  async headers() {
    const origin = process.env.CORS_ORIGIN
    if (!origin) return []
    return [{ source: '/api/:path*', headers: [
      { key: 'Access-Control-Allow-Origin', value: origin },
      { key: 'Access-Control-Allow-Methods', value: 'GET, HEAD, POST, OPTIONS' },
      { key: 'Access-Control-Allow-Headers', value: 'Authorization, Content-Type, X-Requested-With' },
      { key: 'Access-Control-Expose-Headers', value: 'X-New-Token' },
      ...(origin === '*' ? [] : [{ key: 'Access-Control-Allow-Credentials', value: 'true' }])
    ] }]
  }
}
