const { body, validationResult } = require('express-validator');

function check(req, res, next) {
  const result = validationResult(req);
  if (result.isEmpty()) return next();
  // Whitelist feedback. Validation errors otherwise include submitted passwords.
  const errors = result.array({ onlyFirstError: true }).map(({ path, msg }) => ({ path, msg }));
  res.status(400).json({ message: errors[0].msg, errors });
}

const email = () =>
  body('username')
    .isString()
    .bail()
    .trim()
    .isLength({ max: 254 })
    .isEmail()
    .withMessage('Enter a valid email address');

function validateCreateUser() {
  return [
    ...['firstname', 'lastname', 'alias'].map((field) =>
      body(field)
        .isString()
        .bail()
        .trim()
        .isLength({ min: 1, max: 24 })
        .withMessage('Names and username must be 1–24 characters'),
    ),
    email(),
    body('password', 'Use at least 10 characters with uppercase, lowercase, a number and a symbol')
      .isString()
      .bail()
      .isLength({ min: 10 })
      .custom((p) => Buffer.byteLength(p) <= 72)
      .withMessage('Use at most 72 bytes for your password')
      .matches(/[a-z]/)
      .matches(/[A-Z]/)
      .matches(/[0-9]/)
      .matches(/[^a-zA-Z0-9]/)
      .withMessage('Include a special character'),
    body('passwordconfirm')
      .custom((value, { req }) => value === req.body.password)
      .withMessage('Passwords do not match'),
    check,
  ];
}

function validateUser() {
  return [email(), body('password').isString().bail().notEmpty(), check];
}

module.exports = { validateCreateUser, validateUser };
