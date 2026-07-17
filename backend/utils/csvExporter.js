/**
 * Utility to export an array of JSON objects to a standard CSV string.
 * It maps values using the specified headers configuration, handles null/undefined values,
 * and escapes double quotes to ensure valid CSV format.
 * 
 * @param {Array<Object>} data The data rows to export
 * @param {Array<{label: string, key: string}>} headers The column headers list
 * @returns {string} The CSV formatted string
 */
function convertToCSV(data, headers) {
  if (!Array.isArray(data) || !Array.isArray(headers)) {
    return '';
  }

  // Create header line
  const headerLine = headers.map(h => `"${h.label.replace(/"/g, '""')}"`).join(',');

  // Create data lines
  const dataLines = data.map(row => {
    return headers.map(h => {
      // Resolve dotted notation keys (e.g. 'profile.fullName')
      const val = getNestedValue(row, h.key);
      const stringVal = val !== undefined && val !== null ? String(val) : '';
      // Escape inner double quotes by doubling them
      const escapedVal = stringVal.replace(/"/g, '""');
      return `"${escapedVal}"`;
    }).join(',');
  });

  return [headerLine, ...dataLines].join('\n');
}

/**
 * Helper to retrieve nested property value from an object using a dotted string path.
 * 
 * @param {Object} obj The target object
 * @param {string} path The property path, e.g. 'profile.fullName'
 * @returns {*} The value or undefined
 */
function getNestedValue(obj, path) {
  if (!obj || !path) return undefined;
  return path.split('.').reduce((current, key) => {
    return current && current[key] !== undefined ? current[key] : undefined;
  }, obj);
}

module.exports = {
  convertToCSV
};
