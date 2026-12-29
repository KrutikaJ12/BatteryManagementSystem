function intParam(value, fallback, min = 1, max = Number.MAX_SAFE_INTEGER) {
  if (value == null || value === '') return fallback;
  const n = Number(value);
  if (!Number.isInteger(n) || n < min || n > max) {
    const err = new Error(`Invalid numeric parameter: ${value}`);
    err.statusCode = 400;
    throw err;
  }
  return n;
}

function bigintParam(value, name) {
  const n = Number(value);
  if (!Number.isSafeInteger(n) || n <= 0) {
    const err = new Error(`Invalid ${name}.`);
    err.statusCode = 400;
    throw err;
  }
  return n;
}

function optionalBigint(value, name) {
  return value == null || value === '' ? null : bigintParam(value, name);
}

function cleanStatus(value) {
  if (value == null || value === '') return null;
  const v = String(value).trim().toUpperCase();
  const allowed = new Set([
    'IN_USE','READY','AVAILABLE','CHARGING','LOW_SOC','SWAP_REQUIRED',
    'WAITING_FOR_CHARGE','FAULTED','MAINTENANCE','QUARANTINED','OFFLINE'
  ]);
  if (!allowed.has(v)) {
    const err = new Error('Invalid battery status filter.');
    err.statusCode = 400;
    throw err;
  }
  return v;
}

function optionalDate(value, name) {
  if (!value) return null;
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) {
    const err = new Error(`Invalid ${name}.`);
    err.statusCode = 400;
    throw err;
  }
  return d;
}

module.exports = { intParam, bigintParam, optionalBigint, cleanStatus, optionalDate };
