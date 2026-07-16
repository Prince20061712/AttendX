/**
 * Location utility functions for geospatial calculations
 * Uses Haversine formula for distance calculation
 */

// Earth radius in meters (mean radius)
const EARTH_RADIUS = 6371000;

/**
 * Convert degrees to radians
 * @param {number} deg - Degrees
 * @returns {number} Radians
 */
const deg2rad = (deg) => {
  if (typeof deg !== 'number' || isNaN(deg)) {
    throw new Error('Invalid degree value: must be a number');
  }
  return deg * (Math.PI / 180);
};

/**
 * Convert radians to degrees
 * @param {number} rad - Radians
 * @returns {number} Degrees
 */
const rad2deg = (rad) => {
  if (typeof rad !== 'number' || isNaN(rad)) {
    throw new Error('Invalid radian value: must be a number');
  }
  return rad * (180 / Math.PI);
};

/**
 * Validate coordinates
 * @param {number} lat - Latitude
 * @param {number} lon - Longitude
 * @returns {boolean} True if coordinates are valid
 */
const isValidCoordinate = (lat, lon) => {
  return (
    typeof lat === 'number' && !isNaN(lat) &&
    typeof lon === 'number' && !isNaN(lon) &&
    lat >= -90 && lat <= 90 &&
    lon >= -180 && lon <= 180
  );
};

/**
 * Calculate distance between two coordinates using Haversine formula
 * @param {number} lat1 - Latitude of point 1
 * @param {number} lon1 - Longitude of point 1
 * @param {number} lat2 - Latitude of point 2
 * @param {number} lon2 - Longitude of point 2
 * @param {string} unit - Unit of measurement ('m', 'km', 'mi')
 * @returns {number} Distance in specified unit
 */
const calculateDistance = (lat1, lon1, lat2, lon2, unit = 'm') => {
  try {
    // Validate inputs
    if (!isValidCoordinate(lat1, lon1) || !isValidCoordinate(lat2, lon2)) {
      throw new Error('Invalid coordinates provided');
    }

    const dLat = deg2rad(lat2 - lat1);
    const dLon = deg2rad(lon2 - lon1);

    const a = 
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(deg2rad(lat1)) * Math.cos(deg2rad(lat2)) * 
      Math.sin(dLon / 2) * Math.sin(dLon / 2);
    
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    let distance = EARTH_RADIUS * c;

    // Convert to requested unit
    switch (unit.toLowerCase()) {
      case 'km':
        distance /= 1000;
        break;
      case 'mi':
        distance /= 1609.34; // meters to miles
        break;
      case 'm':
      default:
        // Already in meters
        break;
    }

    return Math.round(distance * 100) / 100; // Round to 2 decimal places

  } catch (error) {
    console.error('❌ Distance calculation error:', error.message);
    throw error;
  }
};

/**
 * Check if user location is within allowed distance from target location
 * @param {Array<number>} userLocation - [latitude, longitude]
 * @param {Array<number>} targetLocation - [latitude, longitude]
 * @param {number} maxDistance - Maximum allowed distance in meters
 * @param {Object} options - Additional options
 * @returns {Object} Result with status and details
 */
const checkLocation = async (userLocation, targetLocation, maxDistance, options = {}) => {
  const {
    requireBothLocations = true,
    unit = 'm',
    enableLogging = true
  } = options;

  try {
    // Validate inputs
    if (!userLocation || !targetLocation) {
      if (requireBothLocations) {
        return {
          isValid: false,
          reason: 'Missing location data',
          distance: null,
          userLocation,
          targetLocation
        };
      }
      
      // If not required, return true when locations are missing
      return {
        isValid: true,
        reason: 'Location check skipped - data not available',
        distance: null,
        userLocation,
        targetLocation
      };
    }

    // Validate coordinate arrays
    if (!Array.isArray(userLocation) || userLocation.length !== 2 ||
        !Array.isArray(targetLocation) || targetLocation.length !== 2) {
      return {
        isValid: false,
        reason: 'Invalid location format - expected [lat, lng] arrays',
        distance: null,
        userLocation,
        targetLocation
      };
    }

    const [userLat, userLon] = userLocation;
    const [targetLat, targetLon] = targetLocation;

    if (!isValidCoordinate(userLat, userLon) || !isValidCoordinate(targetLat, targetLon)) {
      return {
        isValid: false,
        reason: 'Invalid coordinate values',
        distance: null,
        userLocation,
        targetLocation
      };
    }

    // Calculate distance
    const distance = calculateDistance(userLat, userLon, targetLat, targetLon, unit);
    const isValid = distance <= maxDistance;

    if (enableLogging) {
      console.log('📍 Location Check:', {
        userLocation: [userLat, userLon],
        targetLocation: [targetLat, targetLon],
        distance: `${distance}${unit}`,
        maxDistance: `${maxDistance}${unit}`,
        isValid,
        withinRange: isValid
      });
    }

    return {
      isValid,
      distance,
      unit,
      maxDistance,
      userLocation: [userLat, userLon],
      targetLocation: [targetLat, targetLon],
      reason: isValid 
        ? `Within allowed range (${distance}${unit} <= ${maxDistance}${unit})`
        : `Outside allowed range (${distance}${unit} > ${maxDistance}${unit})`
    };

  } catch (error) {
    console.error('❌ Location check error:', error);
    return {
      isValid: false,
      reason: `Location validation failed: ${error.message}`,
      distance: null,
      userLocation,
      targetLocation,
      error: error.message
    };
  }
};

/**
 * Calculate bounding box around a point
 * @param {number} lat - Center latitude
 * @param {number} lon - Center longitude
 * @param {number} radius - Radius in meters
 * @returns {Object} Bounding box coordinates
 */
const calculateBoundingBox = (lat, lon, radius) => {
  if (!isValidCoordinate(lat, lon)) {
    throw new Error('Invalid center coordinates');
  }

  // Convert radius to degrees (approximate)
  const latDelta = (radius / EARTH_RADIUS) * (180 / Math.PI);
  const lonDelta = (radius / EARTH_RADIUS) * (180 / Math.PI) / Math.cos(deg2rad(lat));

  return {
    minLat: lat - latDelta,
    maxLat: lat + latDelta,
    minLon: lon - lonDelta,
    maxLon: lon + lonDelta
  };
};

/**
 * Check if location is within bounding box
 * @param {number} lat - Latitude to check
 * @param {number} lon - Longitude to check
 * @param {Object} bbox - Bounding box {minLat, maxLat, minLon, maxLon}
 * @returns {boolean} True if within bounding box
 */
const isInBoundingBox = (lat, lon, bbox) => {
  return (
    lat >= bbox.minLat &&
    lat <= bbox.maxLat &&
    lon >= bbox.minLon &&
    lon <= bbox.maxLon
  );
};

/**
 * Format distance for display
 * @param {number} distance - Distance in meters
 * @param {string} unit - Preferred unit
 * @returns {string} Formatted distance string
 */
const formatDistance = (distance, unit = 'm') => {
  if (typeof distance !== 'number' || isNaN(distance)) {
    return 'Unknown distance';
  }

  switch (unit.toLowerCase()) {
    case 'km':
      return `${(distance / 1000).toFixed(2)} km`;
    case 'mi':
      return `${(distance / 1609.34).toFixed(2)} mi`;
    case 'm':
    default:
      return distance < 1000 
        ? `${Math.round(distance)} m`
        : `${(distance / 1000).toFixed(1)} km`;
  }
};

/**
 * Get accuracy level based on distance
 * @param {number} distance - Distance in meters
 * @returns {string} Accuracy level
 */
const getAccuracyLevel = (distance) => {
  if (distance <= 10) return 'high';
  if (distance <= 50) return 'medium';
  if (distance <= 100) return 'low';
  return 'very_low';
};

module.exports = {
  calculateDistance,
  checkLocation,
  deg2rad,
  rad2deg,
  isValidCoordinate,
  calculateBoundingBox,
  isInBoundingBox,
  formatDistance,
  getAccuracyLevel,
  EARTH_RADIUS
};