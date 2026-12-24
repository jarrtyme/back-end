function success(data = null, message = 'Success', code = 200) {
  return Response.json({ code, message, data }, { status: code, headers: { 'Cache-Control': 'no-store' } })
}
const failure = (message = 'Error', code = 500, data = null) => success(data, message, code)
module.exports = { success, failure }
