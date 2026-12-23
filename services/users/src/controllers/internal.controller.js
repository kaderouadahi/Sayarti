const User = require('../models/user.model');

async function getUserContact(req, res, next) {
  try {
    const user = await User.findById(req.params.id).lean();
    
    if (!user) {
      return res.status(404).json({ message: 'Utilisateur introuvable.' });
    }

    return res.status(200).json({
      id: user._id.toString(),
      nom: user.nom,
      email: user.email,
      telephone: user.telephone,
    });
    
  } catch (err) {
    return next(err);
  }
}

module.exports = { getUserContact };
