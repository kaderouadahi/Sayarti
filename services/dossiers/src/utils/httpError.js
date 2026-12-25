// Erreur avec un code HTTP, traitée par middlewares/errorHandler.js.
function httpError(status, message) {
  return Object.assign(new Error(message), { status });
}

module.exports = httpError;
