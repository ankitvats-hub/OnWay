const jwt = require("jsonwebtoken");
const { JWT_SECRET: CONFIG_JWT_SECRET } = require("../config/serverConfig");

const JWT_SECRET = CONFIG_JWT_SECRET || "ankt";
const LEGACY_SECRETS = ["ankt", "ankit"];

function verifyWithKnownSecrets(token) {
  const secrets = [...new Set([JWT_SECRET, ...LEGACY_SECRETS].filter(Boolean))];
  let lastError = null;

  for (const secret of secrets) {
    try {
      return jwt.verify(token, secret);
    } catch (error) {
      lastError = error;
    }
  }

  throw lastError || new Error("Invalid token");
}

function getAuthToken(req) {
  const authHeader =
    req.headers?.authorization || req.headers?.Authorization;

  if (authHeader && authHeader.startsWith("Bearer ")) {
    return authHeader.slice(7).trim();
  }

  // Prefer explicit Authorization header to avoid cross-app cookie collisions
  // when user and pilot sessions run in the same browser.
  const cookieToken = req.cookies?.authToken;
  if (cookieToken) return cookieToken;

  return null;
}

async function isLogIn(req, res, next) {
  try {
    const token = getAuthToken(req);

    console.log("token :", token);

    if (!token) {
      return res.status(401).json({
        success: false,
        message: "No Auth Token provided",
      });
    }

    const decoded = verifyWithKnownSecrets(token);

    req.user = {
      id: decoded.id,
      email: decoded.email,
    };

    next();
  } catch (error) {
    console.log("Auth error:", error.message);
    return res.status(401).json({
      success: false,
      message: "Invalid or expired token",
    });
  }
}

module.exports = {
  isLogIn,
};
