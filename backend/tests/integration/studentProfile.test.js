const request = require('supertest');
const mongoose = require('mongoose');
const { app } = require('../../server');
const User = require('../../models/User');
const { getMongoUri } = require('../../utils/mongoUri');
const bcrypt = require('bcryptjs');

describe('Student Profile Integration', () => {
  let server;
  let token;
  let studentId;

  beforeAll(async () => {
    const uri = getMongoUri('mongodb://127.0.0.1:27017/smart-attendance-test-student-profile');
    await mongoose.connect(uri, { useNewUrlParser: true, useUnifiedTopology: true });

    await User.deleteMany({});
    
    const student = await User.create({
      email: 'studentprof@example.com',
      password: 'StudentPass@123',
      role: 'student',
      isActive: true,
      isPending: false,
      profile: { fullName: 'Profile Student', phone: '1234567890' }
    });
    studentId = student._id;

    server = app.listen(0);
    const loginRes = await request(server)
      .post('/api/auth/login')
      .send({ email: 'studentprof@example.com', password: 'StudentPass@123', role: 'student' });
    token = loginRes.body.data.token;
  });

  afterAll(async () => {
    if (server) server.close();
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  });

  it('should fetch profile', async () => {
    const res = await request(server)
      .get('/api/v1/student/profile')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    expect(res.body.success).toBe(true);
    expect(res.body.data.name).toBe('Profile Student');
    expect(res.body.data.phone).toBe('1234567890');
  });

  it('should update profile', async () => {
    const res = await request(server)
      .put('/api/v1/student/profile')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'New Student Name', phone: '9876543210' })
      .expect(200);

    expect(res.body.success).toBe(true);
    const updated = await User.findById(studentId);
    expect(updated.profile.fullName).toBe('New Student Name');
    expect(updated.profile.phone).toBe('9876543210');
  });

  it('should update password', async () => {
    const res = await request(server)
      .put('/api/v1/student/password')
      .set('Authorization', `Bearer ${token}`)
      .send({ currentPassword: 'StudentPass@123', newPassword: 'NewPass@123', confirmPassword: 'NewPass@123' })
      .expect(200);

    expect(res.body.success).toBe(true);
    
    const updated = await User.findById(studentId).select('+password');
    const isMatch = await bcrypt.compare('NewPass@123', updated.password);
    expect(isMatch).toBe(true);
  });
});
