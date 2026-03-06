const {
  loginUser,
  loginRider,
  sendOTP,
  verifyUserOTP,
  sendPhoneOTP,
  verifyPhoneUserOTP,
  sendRiderOTP,
  verifyRiderOTP,
} = require("../services/authService");
const { COOKIE_SECURE } = require("../config/serverConfig");

function setAuthCookie(res, token) {
  res.cookie("authToken", token, {
    httpOnly: true,
    secure: COOKIE_SECURE,
    sameSite: COOKIE_SECURE ? "none" : "lax",
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });
}

function clearAuthCookie(res) {
  res.cookie("authToken", "", {
    httpOnly: true,
    secure: COOKIE_SECURE,
    sameSite: COOKIE_SECURE ? "none" : "lax",
    maxAge: 0,
  });
}

async function login(req, res) {
  try {
    const response = await loginUser(req.body);
    setAuthCookie(res, response.token);

    return res.status(200).json({
      success: true,
      message: "Logged in successfully",
      data: response,
    });
  } catch (error) {
    return res.status(error.statusCode || 500).json({
      success: false,
      message: error.message || "Login failed",
      data: {},
    });
  }
}

async function logout(_req, res) {
  clearAuthCookie(res);
  return res.status(200).json({
    success: true,
    message: "Log out successful",
    data: {},
  });
}

async function riderLogin(req, res) {
  try {
    const response = await loginRider(req.body);
    setAuthCookie(res, response.token);

    return res.status(200).json({
      success: true,
      message: "Logged in successfully",
      data: response,
    });
  } catch (error) {
    return res.status(error.statusCode || 500).json({
      success: false,
      message: error.message || "Login failed",
      data: {},
    });
  }
}

async function riderLogout(_req, res) {
  clearAuthCookie(res);
  return res.status(200).json({
    success: true,
    message: "Log out successful",
    data: {},
  });
}

async function sendOtpController(req, res) {
  try {
    const response = await sendOTP(req.body.email);
    return res.status(200).json({
      success: true,
      message: response.message,
    });
  } catch (error) {
    return res.status(error.statusCode || 500).json({
      success: false,
      message: error.message || "Failed to send OTP",
      data: {},
    });
  }
}

async function verifyOtpController(req, res) {
  try {
    const response = await verifyUserOTP(req.body.email, req.body.otp);
    setAuthCookie(res, response.token);

    return res.status(200).json({
      success: true,
      message: "OTP verified successfully",
      data: response,
    });
  } catch (error) {
    return res.status(error.statusCode || 500).json({
      success: false,
      message: error.message || "OTP verification failed",
      data: {},
    });
  }
}

async function sendOtpPhoneController(req, res) {
  try {
    const response = await sendPhoneOTP(req.body.contactNumber);
    return res.status(200).json({
      success: true,
      message: response.message,
    });
  } catch (error) {
    return res.status(error.statusCode || 500).json({
      success: false,
      message: error.message || "Failed to send phone OTP",
      data: {},
    });
  }
}

async function verifyOtpPhoneController(req, res) {
  try {
    const response = await verifyPhoneUserOTP(
      req.body.contactNumber,
      req.body.otp
    );
    setAuthCookie(res, response.token);

    return res.status(200).json({
      success: true,
      message: "OTP verified successfully",
      data: response,
    });
  } catch (error) {
    return res.status(error.statusCode || 500).json({
      success: false,
      message: error.message || "Phone OTP verification failed",
      data: {},
    });
  }
}

async function sendRiderOtpController(req, res) {
  try {
    const response = await sendRiderOTP(req.body.phoneNumber);
    return res.status(200).json({
      success: true,
      message: response.message,
    });
  } catch (error) {
    return res.status(error.statusCode || 500).json({
      success: false,
      message: error.message || "Failed to send rider OTP",
      data: {},
    });
  }
}

async function verifyRiderOtpController(req, res) {
  try {
    const response = await verifyRiderOTP(req.body.phoneNumber, req.body.otp);
    setAuthCookie(res, response.token);

    return res.status(200).json({
      success: true,
      message: "OTP verified successfully",
      data: response,
    });
  } catch (error) {
    return res.status(error.statusCode || 500).json({
      success: false,
      message: error.message || "Rider OTP verification failed",
      data: {},
    });
  }
}

module.exports = {
  login,
  logout,
  riderLogin,
  riderLogout,
  sendOtpController,
  verifyOtpController,
  sendOtpPhoneController,
  verifyOtpPhoneController,
  sendRiderOtpController,
  verifyRiderOtpController,
};
