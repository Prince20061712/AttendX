const config = require('../config');
const User = require('../models/User');

async function purgeExpiredFaceDescriptors(now = new Date()) {
  const expiresBefore = new Date(
    now.getTime() - config.faceRecognition.descriptorRetentionDays * 24 * 60 * 60 * 1000
  );
  const result = await User.updateMany(
    {
      role: 'student',
      faceRegistered: true,
      faceRegistrationDate: { $lt: expiresBefore }
    },
    {
      $set: {
        faceDescriptor: [],
        faceRegistered: false,
        faceRegistrationDate: null,
        'faceData.isRegistered': false,
        'faceData.registeredAt': null,
        'faceData.descriptor': [],
        'faceData.lastUpdated': now,
        'faceConsent.given': false,
        'faceConsent.withdrawnAt': now
      }
    }
  );

  return result.modifiedCount ?? result.nModified ?? 0;
}

module.exports = { purgeExpiredFaceDescriptors };
