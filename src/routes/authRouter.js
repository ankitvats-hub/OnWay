const express = require("express");
const authController = require("../controller/authController");

const authRouter = express.Router();

authRouter.post("/login", authController.login);
authRouter.post("/logout", authController.logout);

authRouter.post("/rider-login", authController.riderLogin);
authRouter.post("/rider-logout", authController.riderLogout);

authRouter.post("/send-otp", authController.sendOtpController);
authRouter.post("/verify-otp", authController.verifyOtpController);

authRouter.post("/send-phone-otp", authController.sendOtpPhoneController);
authRouter.post("/verify-phone-otp", authController.verifyOtpPhoneController);

authRouter.post("/send-rider-otp", authController.sendRiderOtpController);
authRouter.post("/verify-rider-otp", authController.verifyRiderOtpController);

module.exports = authRouter;
