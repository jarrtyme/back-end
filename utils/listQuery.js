function pagination(page, limit) {
  const requestedPage = Number.parseInt(page, 10)
  const requestedLimit = Number.parseInt(limit, 10)
  const limitNum = Number.isSafeInteger(requestedLimit) ? Math.min(100, Math.max(1, requestedLimit)) : 10
  const pageNum = requestedPage > 0 && Number.isSafeInteger(requestedPage * limitNum) ? requestedPage : 1
  return { pageNum, limitNum }
}

function escapeRegex(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

module.exports = { pagination, escapeRegex }
