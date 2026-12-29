function requiredInteger(value, field) {
  const n = Number(value);
  if (!Number.isSafeInteger(n) || n <= 0) {
    const err = new Error(`${field} is missing from authenticated user context.`);
    err.statusCode = 401;
    throw err;
  }
  return n;
}

function getTenantContext(req) {
  const user = req.user || {};
  const customerId = requiredInteger(
    user.CustomerID ?? user.customer_id ?? user.customerId,
    'CustomerID'
  );

  const rawUserId = user.UserID ?? user.user_id ?? user.userId ?? user.sub;
  const userId = rawUserId == null ? null : Number(rawUserId);

  return {
    customerId,
    userId: Number.isSafeInteger(userId) && userId > 0 ? userId : null
  };
}

module.exports = { getTenantContext };
