const { body, validationResult } = require('express-validator');

// Validation middleware for common requests
exports.validate = (validations) => {
  return async (req, res, next) => {
    await Promise.all(validations.map(validation => validation.run(req)));

    const errors = validationResult(req);
    if (errors.isEmpty()) {
      return next();
    }

    res.status(400).json({
      success: false,
      message: 'Validation failed',
      errors: errors.array()
    });
  };
};

// Common validation rules
exports.authValidation = [
  body('email').isEmail().normalizeEmail(),
  body('password').isLength({ min: 6 }).optional(),
  body('role').isIn(['admin', 'faculty', 'student'])
];

exports.userValidation = [
  body('email').isEmail().normalizeEmail(),
  body('name').trim().isLength({ min: 2 }),
  body('role').isIn(['admin', 'faculty', 'student'])
];

exports.subjectValidation = [
  body('name').trim().isLength({ min: 2 }),
  body('code').trim().isLength({ min: 2 }),
  body('year').isInt({ min: 1, max: 4 }),
  body('semester').isInt({ min: 1, max: 8 }),
  body('branch').trim().isLength({ min: 2 })
];