const jwt = require('jsonwebtoken');
const {
    JWT_SECRET: CONFIG_JWT_SECRET,
    COOKIE_SECURE,
} = require("../config/serverConfig");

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

async function isLoggedIn(req, res, next) {
    
    const token = getAuthToken(req);
    console.log("token :",token);
    if(!token) {
        return res.status(401).json({
            success: false,
            data: {},
            error: "Not authenticated ,this error is from isLoggedin",
            message: "No Auth Token provided"
        });
    }

    try {
        const decoded = verifyWithKnownSecrets(token);
        console.log("decoded token:",token);
        console.log("decoded info:",decoded);
        console.log(decoded, decoded.exp, Date.now() / 1000);

        if(!decoded) {
            throw new UnAuthorisedError();
        }
        

        req.user = {
            email: decoded.email,
            id: decoded.id,
           
        }

        next();
    } catch (error) {
        console.log(error.name);
        if(error.name === "TokenExpiredError") {
            res.cookie("authToken", "", {
                httpOnly: true,
                sameSite: "None",
                secure: COOKIE_SECURE,
                maxAge: 7 * 24 * 60 * 60 * 1000,
               
            });
            return res.status(200).json({
                success: true,
                message: "Log out successfull",
                error: {},
                data: {}
            });
        }
        return res.status(401).json({
            success: false,
            data: {},
            error: error,
            message: "Invalid Token provided"
        });
    }
}


module.exports = {
    isLoggedIn
}
