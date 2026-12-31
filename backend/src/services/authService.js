const jwt = require("jsonwebtoken");

const authRepository = require("../repositories/authRepository");
const { verifyPassword } = require("../utils/passwordUtils");

function createAccessToken(user, roles) {
    return jwt.sign(
        {
            sub: String(user.UserID),
            customerId:
                user.CustomerID !== null
                    ? String(user.CustomerID)
                    : null,
            userName: user.UserName,
            roles,
        },
        process.env.JWT_ACCESS_SECRET,
        {
            expiresIn: "2h",
            issuer: "battery-operations-api",
            audience: "battery-operations-web",
        }
    );
}

function createModuleList(permissions) {
    const moduleMap = new Map();

    for (const permission of permissions) {
        if (!moduleMap.has(permission.ModuleCode)) {
            moduleMap.set(permission.ModuleCode, {
                moduleId: permission.ModuleID,
                moduleCode: permission.ModuleCode,
                moduleName: permission.ModuleName,
            });
        }
    }

    return Array.from(moduleMap.values());
}

async function authenticate(loginId, password) {
    const genericFailure = {
        success: false,
        statusCode: 401,
        message: "Invalid login ID or password.",
    };

    const user = await authRepository.getUserForAuthentication(loginId);

    if (!user) {
        return genericFailure;
    }

    if (!user.IsActive) {
        return {
            success: false,
            statusCode: 403,
            message: "Your account is inactive. Contact the administrator.",
        };
    }

    if (user.IsLocked) {
        return {
            success: false,
            statusCode: 423,
            message: "The account is temporarily locked. Try again later.",
        };
    }

    let passwordIsValid = false;

    try {
        passwordIsValid = await verifyPassword(
            password,
            user.PasswordHash
        );
    } catch (error) {
        console.error("Password verification error:", error.message);
    }

    if (!passwordIsValid) {
        await authRepository.recordFailedLogin(user.UserID);
        return genericFailure;
    }

    await authRepository.recordSuccessfulLogin(user.UserID);

    const authorizationContext =
        await authRepository.getAuthorizationContext(
            user.UserID,
            user.CustomerID
        );

    if (authorizationContext.roles.length === 0) {
        return {
            success: false,
            statusCode: 403,
            message: "No active role assigned to this account.",
        };
    }

    const roleCodes = authorizationContext.roles.map(
        (role) => role.RoleCode
    );

    const permissionCodes = authorizationContext.permissions.map(
        (permission) => permission.PermissionCode
    );

    const modules = createModuleList(
        authorizationContext.permissions
    );

    const accessToken = createAccessToken(user, roleCodes);

    return {
        success: true,
        statusCode: 200,
        message: "Login successful.",

        user: {
            userId: user.UserID,
            customerId: user.CustomerID,
            userName: user.UserName,
            fullName: user.FullName,
            emailId: user.EmailID,
            customerName: user.CustomerName,
            fleetType: user.FleetType,
        },

        roles: authorizationContext.roles,
        permissions: authorizationContext.permissions,
        permissionCodes,
        modules,
        accessToken,
    };
}

module.exports = {
    authenticate,
};