const calculateDistance = (lat1, lon1, lat2, lon2) => {
  const R = 6371000; // Earth radius in meters
  const dLat = deg2rad(lat2 - lat1);
  const dLon = deg2rad(lon2 - lon1);
  
  const a = 
    Math.sin(dLat/2) * Math.sin(dLat/2) +
    Math.cos(deg2rad(lat1)) * Math.cos(deg2rad(lat2)) * 
    Math.sin(dLon/2) * Math.sin(dLon/2);
  
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
  const distance = R * c;
  
  return distance;
};

const deg2rad = (deg) => {
  return deg * (Math.PI/180);
};

const checkLocation = async (userLocation, targetLocation, maxDistance) => {
  try {
    if (!userLocation || !targetLocation) {
      return true; // Skip location check if data not available
    }
    
    const distance = calculateDistance(
      userLocation[0], userLocation[1],
      targetLocation[0], targetLocation[1]
    );
    
    return distance <= maxDistance;
  } catch (error) {
    console.error('Location check error:', error);
    return false;
  }
};

module.exports = { checkLocation, calculateDistance };