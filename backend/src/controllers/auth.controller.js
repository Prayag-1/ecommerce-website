const User = require('../models/user.model');
const { sendVerificationEmail, sendPasswordResetEmail, sendVerificationOTP } = require('../services/email.service');
const crypto = require('crypto');

// Helper function to send token response
const sendTokenResponse = (user, statusCode, res) => {
  const token = user.getSignedJwtToken();
  res.status(statusCode).json({
    success: true,
    token,
    user: {
      id: user._id,
      name: user.name,
      email: user.email,
      phone: user.phone,
      role: user.role,
      isEmailVerified: user.isEmailVerified
    }
  });
};

// @desc    Register user
// @route   POST /api/auth/register
const register = async (req, res) => {
  try {
    const { name, email, password, phone } = req.body;
    if (typeof email !== 'string' || !email.trim()) {
      return res.status(400).json({ success: false, error: 'Please enter your email address' });
    }

    // Check if user exists
    let user = await User.findOne({ email: email.toLowerCase().trim() });
    if (user && user.isEmailVerified) {
      return res.status(400).json({
        success: false,
        error: 'Email already registered'
      });
    }

    if (user) {
      // Signed up before but never verified (e.g. the code email didn't
      // arrive): update the details and send a new code instead of locking
      // them out
      user.name = name;
      user.password = password;
      user.phone = phone;
    } else {
      user = new User({ name, email, password, phone });
    }

    // Generate OTP
    const verificationOTP = user.generateEmailVerificationOTP();
    await user.save();

    // Send OTP email. The account exists either way; if sending fails the
    // customer can ask for a new code on the next page.
    let emailSent = true;
    try {
      await sendVerificationOTP(user.email, verificationOTP);
    } catch (sendError) {
      emailSent = false;
      console.error('Verification email could not be sent:', sendError.message);
    }

    res.status(201).json({
      success: true,
      emailSent,
      message: emailSent
        ? 'OTP sent to your email'
        : 'Your account was created, but we could not send the verification code. Please press "Resend OTP" on the next page.'
    });
  } catch (error) {
    // Validation problems (missing name, bad phone, short password) are safe
    // to show; anything else gets a general message
    if (error.name === 'ValidationError') {
      return res.status(400).json({
        success: false,
        error: Object.values(error.errors).map(e => e.message).join('. ')
      });
    }
    console.error('Registration error:', error.message);
    res.status(500).json({
      success: false,
      error: 'Something went wrong. Please try again.'
    });
  }
};

// @desc    Login user
// @route   POST /api/auth/login
const login = async (req, res) => {
  try {
    const { email, password } = req.body;

    // Validate email & password
    if (!email || !password) {
      return res.status(400).json({
        success: false,
        error: 'Please provide an email and password'
      });
    }

    // Check for user
    const user = await User.findOne({ email }).select('+password');
    if (!user) {
      return res.status(401).json({
        success: false,
        error: 'Invalid credentials'
      });
    }

    // Check if password matches
    const isMatch = await user.matchPassword(password);
    if (!isMatch) {
      return res.status(401).json({
        success: false,
        error: 'Invalid credentials'
      });
    }

    if (user.status === 'blocked') {
      return res.status(403).json({
        success: false,
        error: 'Your account has been blocked. Please contact support.'
      });
    }

    // Send token to client
    sendTokenResponse(user, 200, res);
  } catch (error) {
    res.status(400).json({
      success: false,
      error: error.message
    });
  }
};

// @desc    Verify email with OTP
// @route   POST /api/auth/verify-email
const verifyEmail = async (req, res) => {
  try {
    const { email, otp } = req.body;
    

    // Check if user is already verified
    const existingUser = await User.findOne({ email });
    if (!existingUser) {
      return res.status(404).json({
        success: false,
        error: 'User not found'
      });
    }
    
    if (existingUser.isEmailVerified) {
      return res.status(400).json({
        success: false,
        error: 'Email already verified'
      });
    }

    // Hash OTP
    const hashedOTP = crypto
      .createHash('sha256')
      .update(otp)
      .digest('hex');
      

    // Find user with matching OTP
    const user = await User.findOne({
      email,
      emailVerificationOTP: hashedOTP,
      emailVerificationOTPExpire: { $gt: Date.now() }
    });

    if (!user) {
      // Find user by email to handle invalid OTP case
      const existingUser = await User.findOne({ email });
      if (existingUser && !existingUser.isEmailVerified) {
        
        // Only clear OTP if it has expired
        if (existingUser.emailVerificationOTPExpire < Date.now()) {
          existingUser.emailVerificationOTP = undefined;
          existingUser.emailVerificationOTPExpire = undefined;
          await existingUser.save();
          
          return res.status(400).json({
            success: false,
            error: 'The verification code has expired. Please request a new one.'
          });
        }
        
        // If OTP hasn't expired but is incorrect
        return res.status(400).json({
          success: false,
          error: 'Incorrect verification code. Please try again.'
        });
      }
      
      return res.status(400).json({
        success: false,
        error: 'Invalid verification attempt. Please try again.'
      });
    }

    
    // Set email as verified and update status to active
    user.isEmailVerified = true;
    user.status = 'active';
    user.emailVerificationOTP = undefined;
    user.emailVerificationOTPExpire = undefined;
    await user.save();


    // Send token response for automatic login
    sendTokenResponse(user, 200, res);
  } catch (error) {
    console.error('Email verification error:', error);
    res.status(400).json({
      success: false,
      error: error.message || 'Verification failed'
    });
  }
};

// @desc    Resend verification OTP
// @route   POST /api/auth/resend-verification
const resendVerification = async (req, res) => {
  try {
    const { email } = req.body;
    if (typeof email !== 'string' || !email.trim()) {
      return res.status(400).json({ success: false, error: 'Please enter your email address' });
    }

    const user = await User.findOne({ email: email.toLowerCase().trim() });

    // Only unverified accounts get a new code, but the answer is the same
    // either way so it doesn't reveal which emails have accounts
    if (user && !user.isEmailVerified) {
      user.emailVerificationOTP = undefined;
      user.emailVerificationOTPExpire = undefined;
      const verificationOTP = user.generateEmailVerificationOTP();
      await user.save();
      try {
        await sendVerificationOTP(user.email, verificationOTP);
      } catch (sendError) {
        console.error('Verification email could not be sent:', sendError.message);
      }
    }

    res.status(200).json({
      success: true,
      message: 'If this email needs verifying, we have sent a new code.'
    });
  } catch (error) {
    console.error('Resend verification error:', error.message);
    res.status(500).json({ success: false, error: 'Something went wrong. Please try again.' });
  }
};

// @desc    Forgot password
// @route   POST /api/auth/forgot-password
// Same answer whether or not an account exists, so this can't be used to
// find out who is a customer
const RESET_SENT_MESSAGE = 'If an account exists for this email, we have sent a password reset link.';

const forgotPassword = async (req, res) => {
  try {
    const { email } = req.body;
    if (typeof email !== 'string' || !email.trim()) {
      return res.status(400).json({ success: false, error: 'Please enter your email address' });
    }

    const user = await User.findOne({ email: email.toLowerCase().trim() });

    if (user) {
      const resetToken = user.generateResetPasswordToken();
      await user.save();
      try {
        await sendPasswordResetEmail(user.email, resetToken);
      } catch (sendError) {
        console.error('Password reset email could not be sent:', sendError.message);
      }
    }

    res.status(200).json({ success: true, message: RESET_SENT_MESSAGE });
  } catch (error) {
    console.error('Forgot password error:', error.message);
    res.status(500).json({ success: false, error: 'Something went wrong. Please try again.' });
  }
};

// @desc    Reset password
// @route   PUT /api/auth/reset-password/:token
const resetPassword = async (req, res) => {
  try {
    const { token } = req.params;
    const { password } = req.body;

    // Hash token
    const resetPasswordToken = crypto
      .createHash('sha256')
      .update(token)
      .digest('hex');

    const user = await User.findOne({
      resetPasswordToken,
      resetPasswordExpire: { $gt: Date.now() }
    });

    if (!user) {
      return res.status(400).json({
        success: false,
        error: 'Invalid or expired reset token'
      });
    }

    // Set new password
    user.password = password;
    user.resetPasswordToken = undefined;
    user.resetPasswordExpire = undefined;
    await user.save();

    res.status(200).json({
      success: true,
      message: 'Password reset successful'
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      error: error.message
    });
  }
};

// @desc    Get current logged in user
// @route   GET /api/auth/me
const getMe = async (req, res) => {
  try {
    const user = await User.findById(req.user.id);
    res.status(200).json({
      success: true,
      data: user
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      error: error.message
    });
  }
};

// @desc    Update user profile
// @route   PUT /api/auth/profile
const updateProfile = async (req, res) => {
  try {
    const { name, phone } = req.body;
    // Address fields may be cleared (sent as ""); name and phone may not
    const optional = {};
    for (const key of ['address', 'city', 'state', 'zipCode']) {
      if (typeof req.body[key] === 'string') optional[key] = req.body[key].trim();
    }

    // Find user and update allowed fields only
    const user = await User.findByIdAndUpdate(
      req.user.id,
      {
        ...(typeof name === 'string' && name.trim() && { name: name.trim() }),
        ...(typeof phone === 'string' && phone.trim() && { phone: phone.trim() }),
        ...optional
      },
      { 
        new: true, 
        runValidators: true 
      }
    );

    if (!user) {
      return res.status(404).json({
        success: false,
        error: 'User not found'
      });
    }

    res.status(200).json({
      success: true,
      data: user,
      message: 'Profile updated successfully'
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      error: error.message
    });
  }
};

// @desc    Log user out / clear cookie
// @route   GET /api/auth/logout
const logout = async (req, res) => {
  res.status(200).json({
    success: true,
    message: 'Logged out successfully'
  });
};

module.exports = {
  register,
  login,
  logout,
  getMe,
  updateProfile,
  verifyEmail,
  resendVerification,
  forgotPassword,
  resetPassword
};