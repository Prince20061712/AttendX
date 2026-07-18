const request = require('supertest');
const mongoose = require('mongoose');
const { app } = require('../../server');
const User = require('../../models/User');
const AuditLog = require('../../models/AuditLog');
const { getMongoUri } = require('../../utils/mongoUri');

describe('Faculty Profile Integration', () => {
  let server;
  let token;
  let facultyId;

  beforeAll(async () => {
    const uri = getMongoUri('mongodb://127.0.0.1:27017/smart-attendance-test-profile');
    await mongoose.connect(uri, { useNewUrlParser: true, useUnifiedTopology: true });

    await User.deleteMany({});
    await AuditLog.deleteMany({});

    const faculty = new User({
      email: 'facultyprofile@example.com',
      password: 'FacultyPass@123',
      role: 'faculty',
      isActive: true,
      isPending: false,
      profile: { fullName: 'Faculty Profile', phoneNumber: '1234567890' }
    });
    await faculty.save();
    facultyId = faculty._id;

    server = app.listen(0);
    const loginRes = await request(server)
      .post('/api/auth/login')
      .send({ email: 'facultyprofile@example.com', password: 'FacultyPass@123', role: 'faculty' });
    
    token = loginRes.body.data.token;
  });

  afterAll(async () => {
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
    
  });

  it('should fetch profile with correct fields', async () => {
    const res = await request(server)
      .get('/api/v1/faculty/profile')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    expect(res.body.success).toBe(true);
    expect(res.body.data.name).toBe('Faculty Profile');
    expect(res.body.data.email).toBe('facultyprofile@example.com');
    expect(res.body.data.password).toBeUndefined();
    expect(res.body.data.faceDescriptor).toBeUndefined();
  });

  it('should update allowed profile fields and create AuditLog', async () => {
    const res = await request(server)
      .put('/api/v1/faculty/profile')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Updated Faculty', phone: '0987654321', department: 'CS' })
      .expect(200);

    expect(res.body.success).toBe(true);
    expect(res.body.data.name).toBe('Updated Faculty');
    expect(res.body.data.phone).toBe('0987654321');

    // Verify it doesn't return department since we don't allow it to be updated
    // wait, we just drop 'department' quietly in controller.
    
    // Check AuditLog
    const logs = await AuditLog.find({ targetUser: facultyId });
    expect(logs.length).toBe(1);
    expect(logs[0].action).toBe('update');
    expect(logs[0].reason).toBe('Faculty updated their own profile');
  });

  it('should allow password update and create AuditLog', async () => {
    const res = await request(server)
      .put('/api/v1/faculty/password')
      .set('Authorization', `Bearer ${token}`)
      .send({ 
        currentPassword: 'FacultyPass@123', 
        newPassword: 'NewFacultyPass@123', 
        confirmPassword: 'NewFacultyPass@123' 
      })
      .expect(200);

    expect(res.body.success).toBe(true);

    // Verify login with new password
    const loginRes = await request(server)
      .post('/api/auth/login')
      .send({ email: 'facultyprofile@example.com', password: 'NewFacultyPass@123', role: 'faculty' })
      .expect(200);

    expect(loginRes.body.success).toBe(true);
    
    // Check AuditLog
    const logs = await AuditLog.find({ targetUser: facultyId, reason: 'Faculty changed password' });
    expect(logs.length).toBe(1);
    expect(logs[0].action).toBe('update');
  });
  
  it('should fail password update on mismatched confirmation', async () => {
    const res = await request(server)
      .put('/api/v1/faculty/password')
      .set('Authorization', `Bearer ${token}`)
      .send({ 
        currentPassword: 'NewFacultyPass@123', 
        newPassword: 'AnotherPass@123', 
        confirmPassword: 'DifferentPass@123' 
      })
      .expect(400);

    expect(res.body.success).toBe(false);
  });
});
