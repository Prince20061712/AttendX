const { body, validationResult } = require('express-validator');

// Main validation middleware with enhanced error handling
exports.validateRequest = (validationType) => {
  const validations = getValidations(validationType);
  return [...validations, handleValidationErrors];
};

// Alternative validation middleware for compatibility
exports.validate = (validations) => {
  return async (req, res, next) => {
    await Promise.all(validations.map(validation => validation.run(req)));
    handleValidationErrors(req, res, next);
  };
};

// Enhanced validation rules with better error messages
const getValidations = (validationType) => {
  switch (validationType) {
    case 'adminRegister':
      return [
        body('email')
          .isEmail()
          .normalizeEmail()
          .withMessage('Please provide a valid email address'),
        body('password')
          .isLength({ min: 6 })
          .withMessage('Password must be at least 6 characters long')
      ];

    case 'login':
      return [
        body('email')
          .isEmail()
          .normalizeEmail()
          .withMessage('Please provide a valid email address'),
        body('password')
          .if(body('role').not().equals('student'))
          .isLength({ min: 6 })
          .withMessage('Password must be at least 6 characters long'),
        body('role')
          .isIn(['student', 'faculty', 'admin'])
          .withMessage('Role must be student, faculty, or admin')
      ];
    
    case 'register':
      return [
        body('email')
          .isEmail()
          .normalizeEmail()
          .withMessage('Please provide a valid email address')
          .isLength({ max: 254 })
          .withMessage('Email cannot exceed 254 characters'),
        
        body('password')
          .isLength({ min: 6 })
          .withMessage('Password must be at least 6 characters long')
          .isLength({ max: 128 })
          .withMessage('Password must be less than 129 characters'),
        
        body('role')
          .isIn(['student', 'faculty', 'admin'])
          .withMessage('Valid role is required'),
        
        body('name')
          .optional()
          .trim()
          .isLength({ min: 2, max: 100 })
          .withMessage('Name must be between 2 and 100 characters'),
        
        body('profile.fullName')
          .trim()
          .isLength({ min: 2, max: 100 })
          .withMessage('Full name must be between 2 and 100 characters'),
        
        body('profile.phoneNumber')
          .optional()
          .matches(/^\+?[\d\s\-()]{10,15}$/)
          .withMessage('Please provide a valid phone number (10-15 digits)'),
        
        body('profile.rollNumber')
          .if(body('role').equals('student'))
          .notEmpty()
          .withMessage('Roll number is required for students')
          .trim()
          .isLength({ min: 3, max: 20 })
          .withMessage('Roll number must be between 3 and 20 characters'),
        
        body('profile.branch')
          .if(body('role').equals('student'))
          .notEmpty()
          .withMessage('Branch is required for students'),
        
        body('profile.semester')
          .if(body('role').equals('student'))
          .isInt({ min: 1, max: 8 })
          .withMessage('Semester must be between 1 and 8'),
        
        body('profile.employeeId')
          .if(body('role').isIn(['faculty', 'admin']))
          .optional()
          .trim()
          .isLength({ min: 3, max: 20 })
          .withMessage('Employee ID must be between 3 and 20 characters'),
        
        body('profile.department')
          .if(body('role').isIn(['faculty', 'admin']))
          .notEmpty()
          .withMessage('Department is required for faculty and admin')
          .trim()
          .isLength({ min: 2, max: 100 })
          .withMessage('Department must be between 2 and 100 characters'),
        
        body('profile.designation')
          .optional()
          .trim()
          .isLength({ min: 2, max: 50 })
          .withMessage('Designation must be between 2 and 50 characters')
      ];
    
    case 'resetPassword':
    case 'reset-password':
      return [
        body('currentPassword')
          .notEmpty()
          .withMessage('Current password is required'),
        body('newPassword')
          .isLength({ min: 6 })
          .withMessage('New password must be at least 6 characters long')
          .isLength({ max: 128 })
          .withMessage('New password must be less than 129 characters')
          .custom((value, { req }) => {
            if (value === req.body.currentPassword) {
              throw new Error('New password must be different from current password');
            }
            return true;
          })
      ];
    
    case 'user':
      return [
        body('email')
          .isEmail()
          .normalizeEmail()
          .withMessage('Please provide a valid email address'),
        body('name')
          .trim()
          .isLength({ min: 2, max: 100 })
          .withMessage('Name must be between 2 and 100 characters'),
        body('role')
          .isIn(['student', 'faculty', 'admin'])
          .withMessage('Role must be student, faculty, or admin')
      ];
    
    case 'subject':
      return [
        body('name')
          .trim()
          .isLength({ min: 2, max: 100 })
          .withMessage('Subject name must be between 2 and 100 characters'),
        body('code')
          .trim()
          .isLength({ min: 2, max: 20 })
          .withMessage('Subject code must be between 2 and 20 characters'),
        body('year')
          .isInt({ min: 1, max: 4 })
          .withMessage('Year must be between 1 and 4'),
        body('semester')
          .isInt({ min: 1, max: 8 })
          .withMessage('Semester must be between 1 and 8'),
        body('branch')
          .trim()
          .isLength({ min: 2, max: 50 })
          .withMessage('Branch must be between 2 and 50 characters')
      ];
    
    case 'faceRegistration':
      return [
        body('faceDescriptor')
          .isArray({ min: 128 })
          .withMessage('Face descriptor must be an array with at least 128 elements'),
        body('userId')
          .optional()
          .isMongoId()
          .withMessage('Valid user ID is required'),
        body('email')
          .optional()
          .isEmail()
          .withMessage('Valid email is required when user ID is not provided')
      ];
    
    default:
      return [];
  }
};

// Enhanced validation error handler
const handleValidationErrors = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({
      success: false,
      message: 'Validation failed',
      errors: errors.array().map(err => ({
        field: err.param,
        message: err.msg,
        value: err.value
      }))
    });
  }
  next();
};

// Pre-defined validation chains for common use cases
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

exports.faceValidation = [
  body('faceDescriptor')
    .isArray({ min: 128 })
    .withMessage('Valid face descriptor is required'),
  body('userId')
    .optional()
    .isMongoId()
    .withMessage('Valid user ID is required')
];

// Custom validation rules
exports.customValidators = {
  isStrongPassword: (value) => {
    const strongRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]/;
    return strongRegex.test(value);
  },
  
  isFutureDate: (value) => {
    return new Date(value) > new Date();
  },
  
  isPastDate: (value) => {
    return new Date(value) < new Date();
  },
  
  matchesField: (fieldName) => {
    return (value, { req }) => {
      if (value !== req.body[fieldName]) {
        throw new Error(`Fields do not match`);
      }
      return true;
    };
  }
};

// Export validation types for external use
exports.VALIDATION_TYPES = {
  LOGIN: 'login',
  REGISTER: 'register',
  RESET_PASSWORD: 'resetPassword',
  USER: 'user',
  SUBJECT: 'subject',
  FACE_REGISTRATION: 'faceRegistration'
};