/**
 * Masks an Indian vehicle registration number for public display.
 * Example: "GJ05AB1234" or "GJ-05-AB-1234" -> { registrationState: "GJ", rtoCode: "GJ05", registrationNumberMasked: "GJ05 ••••" }
 */
const parseAndMaskRegistration = (rawReg = '', fallbackState = 'GJ', fallbackRto = 'GJ05') => {
  const cleaned = String(rawReg || '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '');

  const match = cleaned.match(/^([A-Z]{2})([0-9]{1,2})/);
  if (match) {
    const state = match[1];
    const rtoNum = match[2].padStart(2, '0');
    const rtoCode = `${state}${rtoNum}`;
    return {
      registrationState: state,
      rtoCode,
      registrationNumberMasked: `${rtoCode} ••••`,
      cleanedFull: cleaned,
    };
  }

  const safeRto = String(fallbackRto || `${fallbackState}05`)
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 4) || 'GJ05';
  const safeState = safeRto.slice(0, 2) || 'GJ';

  return {
    registrationState: safeState,
    rtoCode: safeRto,
    registrationNumberMasked: `${safeRto} ••••`,
    cleanedFull: cleaned || '',
  };
};

module.exports = {
  parseAndMaskRegistration,
};
