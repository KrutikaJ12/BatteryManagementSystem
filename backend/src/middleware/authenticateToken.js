
const jwt = require("jsonwebtoken");

function authenticateToken(req, res, next) {
  const authorization = req.headers.authorization;

  if (
    !authorization ||
    !authorization.startsWith("Bearer ")
  ) {
    return res.status(401).json({
      success: false,
      message: "Authentication is required.",
    });
  }

  const token = authorization.substring(7);

  try {
    const payload = jwt.verify(
      token,
      process.env.JWT_ACCESS_SECRET,
      {
        issuer: "battery-operations-api",
        audience: "battery-operations-web",
      }
    );

    req.auth = {
      userId: Number(payload.sub),
      customerId:
        payload.customerId !== null &&
        payload.customerId !== undefined
          ? Number(payload.customerId)
          : null,
      userName: payload.userName,
      roles: payload.roles || [],
    };
    
    req.user = {
    UserID: req.auth.userId,
    CustomerID: req.auth.customerId,
    UserName: req.auth.userName,
};
    if (
      !Number.isSafeInteger(req.auth.userId) ||
      req.auth.userId <= 0
    ) {
      return res.status(401).json({
        success: false,
        message: "Invalid authentication identity.",
      });
    }

    next();
  } catch (error) {
    return res.status(401).json({
      success: false,
      message: "The session is invalid or expired.",
    });
  }
}

module.exports = authenticateToken;
