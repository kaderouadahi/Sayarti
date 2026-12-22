const { timingSafeEqual } = require('node:crypto');

module.exports = (key) => {
  const expected = Buffer.from(key);
  return (req, res, next) => {
    const received = Buffer.from(req.get('X-Internal-Key') || '');
    if (received.length !== expected.length || !timingSafeEqual(received, expected)) {
      return res.status(401).json({ message: 'Clé interne absente ou invalide.' });
    }
    next();
  };
};
