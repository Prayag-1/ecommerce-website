// Removes MongoDB operator keys ($ne, $gt, $where, ...) from request input so
// values such as {"email": {"$ne": null}} cannot be used to match other users.
// Server code that builds its own operator queries is unaffected.
const stripOperators = (value) => {
  if (Array.isArray(value)) {
    value.forEach(stripOperators);
  } else if (value && typeof value === 'object') {
    for (const key of Object.keys(value)) {
      if (key.startsWith('$')) {
        delete value[key];
      } else {
        stripOperators(value[key]);
      }
    }
  }
  return value;
};

const sanitizeInput = (req, res, next) => {
  stripOperators(req.body);
  stripOperators(req.query);
  stripOperators(req.params);
  next();
};

module.exports = { sanitizeInput, stripOperators };
