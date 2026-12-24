const mongoose = require('mongoose')

module.exports = async function connect() {
  if (mongoose.connection.readyState === 1) return
  if (!globalThis.cmsConnection) {
    const { url, options } = require('./database')
    globalThis.cmsConnection = mongoose.connect(url, options)
      .finally(() => { globalThis.cmsConnection = null })
  }
  await globalThis.cmsConnection
}
