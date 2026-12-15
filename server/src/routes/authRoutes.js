const express = require('express');
const authController = require('../controllers/authController');
const { authenticate } = require('../middleware/auth');
const { authLimiter, refreshLimiter } = require('../middleware/rateLimiter');
const validate = require('../middleware/validate');
const {
  loginSchema,
  changePasswordSchema,
  updateProfileSchema,
} = require('../validators/authValidator');

const router = express.Router();

router.post('/login', authLimiter, validate({ body: loginSchema }), authController.login);
router.post('/refresh', refreshLimiter, authController.refresh);
router.post('/logout', authController.logout);
router.post(
  '/change-password',
  authenticate,
  validate({ body: changePasswordSchema }),
  authController.changePassword
);
router.get('/me', authenticate, authController.me);
router.patch(
  '/profile',
  authenticate,
  validate({ body: updateProfileSchema }),
  authController.updateProfile
);

module.exports = router;
