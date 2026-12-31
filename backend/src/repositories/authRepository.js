const { sql, getPool } = require("../config/database");

async function getUserForAuthentication(loginId) {
    const pool = getPool();

    const result = await pool
        .request()
        .input("LoginID", sql.NVarChar(150), loginId)
        .execute("dbo.usp_AppUser_GetForAuthentication");

    return result.recordset[0] || null;
}

async function recordSuccessfulLogin(userId) {
    const pool = getPool();

    await pool
        .request()
        .input("UserID", sql.BigInt, userId)
        .execute("dbo.usp_AppUser_RecordSuccessfulLogin");
}

async function recordFailedLogin(userId) {
    const pool = getPool();

    await pool
        .request()
        .input("UserID", sql.BigInt, userId)
        .execute("dbo.usp_AppUser_RecordFailedLogin");
}

async function clearExpiredLockout(userId) {
    const pool = getPool();

    await pool
        .request()
        .input("UserID", sql.BigInt, userId)
        .execute("dbo.usp_AppUser_ClearExpiredLockout");
}

async function getAuthorizationContext(userId, customerId) {
    const pool = getPool();

    const request = pool
        .request()
        .input("UserID", sql.BigInt, userId)
        .input(
            "CustomerID",
            sql.BigInt,
            customerId ?? null
        );

    const result = await request.execute(
        "dbo.usp_AppUser_GetAuthorizationContext"
    );

    return {
        roles: result.recordsets[0] || [],
        permissions: result.recordsets[1] || [],
    };
}

async function hasPermission(userId, permissionCode) {
    const pool = getPool();

    const result = await pool
        .request()
        .input("UserID", sql.BigInt, userId)
        .input("PermissionCode", sql.NVarChar(100), permissionCode)
        .execute("dbo.usp_AppUser_HasPermission");

    return result.recordset[0]?.HasPermission === true;
}

module.exports = {
    getUserForAuthentication,
    recordSuccessfulLogin,
    recordFailedLogin,
    clearExpiredLockout,
    getAuthorizationContext,
    hasPermission,
};