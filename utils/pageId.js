const { randomInt } = require('node:crypto')
const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'
const pattern = /^YM_[A-Z]{18}$/
const validPageId = value => typeof value === 'string' && pattern.test(value)
function newPageId() {
  return 'YM_' + Array.from({ length: 18 }, () => alphabet[randomInt(alphabet.length)]).join('')
}
module.exports = { pattern, validPageId, newPageId }
