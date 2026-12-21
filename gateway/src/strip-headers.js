module.exports = (req, res, next) => {
  for (const name of Object.keys(req.headers)) {
    if (name.startsWith('x-user-') || name === 'x-internal-key') delete req.headers[name];
  }
  next();
};
