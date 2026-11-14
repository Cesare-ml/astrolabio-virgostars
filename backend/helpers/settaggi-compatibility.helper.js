'use strict';

/**
 * Keep `transaturnini_se_congiunti` canonical in Astrolabio persistence.
 * Accept the historical renderer camelCase alias as input for compatibility,
 * but never persist both property names.
 */
function normalizeSettaggiForPersistence(settaggi) {
  if (!settaggi || typeof settaggi !== 'object' || Array.isArray(settaggi)) {
    return settaggi;
  }

  const normalized = { ...settaggi };
  if (typeof normalized.transaturnini_se_congiunti !== 'boolean'
    && typeof normalized.transaturniniSeCongiunti === 'boolean') {
    normalized.transaturnini_se_congiunti = normalized.transaturniniSeCongiunti;
  }
  delete normalized.transaturniniSeCongiunti;
  return normalized;
}

module.exports = {
  normalizeSettaggiForPersistence,
};
