// validate(zodSchema) -> checks req.body and replaces it with the cleaned data
module.exports = (schema) => (req, res, next) => {
  const result = schema.safeParse(req.body);
  if (!result.success) {
    const message = result.error.issues.map((i) => (i.path.length ? `${i.path.join('.')}: ${i.message}` : i.message)).join(', ');
    return res.status(400).json({ message });
  }
  req.body = result.data;
  next();
};
