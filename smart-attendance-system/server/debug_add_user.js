const axios = require('axios');

const run = async () => {
    try {
        // 1. Login
        console.log('Logging in as admin...');
        const loginRes = await axios.post('http://localhost:5002/api/auth/login', {
            email: 'princegupta09372@gmail.com',
            password: 'Admin123@',
            role: 'admin'
        });

        const token = loginRes.data.token;
        console.log('Logged in. Token received.');

        // 2. Add User (reproducing the failed request)
        console.log('Attempting to add user...');
        const payload = {
            role: 'student',
            email: 'padaku6969@gmail.com', // random email to avoid collision if it partially succeeded before
            name: 'Rahul Gupta',
            password: 'Welcome@123',
            department: 'Information Technology',
            studentId: '1',
            year: '1'
        };

        const addRes = await axios.post('http://localhost:5002/api/admin/users', payload, {
            headers: { Authorization: `Bearer ${token}` }
        });

        console.log('Success:', addRes.data);

    } catch (error) {
        console.log('Error Status:', error.response?.status);
        console.log('Error Data:', JSON.stringify(error.response?.data, null, 2));
    }
};

run();
