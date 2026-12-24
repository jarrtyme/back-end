const path = require('path')
const { uploadsDir } = require('../config/paths')

function ownedFile(absolutePath, ownerId) {
  const parts = path.relative(uploadsDir, absolutePath).split(path.sep)
  return parts.length === 3 && parts[0] !== '..' && parts[1] === String(ownerId)
}

module.exports = ownedFile
