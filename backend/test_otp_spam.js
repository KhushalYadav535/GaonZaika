async function testSpam() {
  console.log("Starting OTP Spam Test on localhost:5000...");
  
  for (let i = 1; i <= 15; i++) {
    try {
      const res = await fetch('http://localhost:3000/api/auth/customer/send-login-otp', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Forwarded-For': '203.0.113.1'
        },
        body: JSON.stringify({ phone: '9999999999' })
      });
      
      const data = await res.text();
      console.log(`Request ${i}: Status Code ${res.status} - Response: ${data}`);
    } catch (e) {
      console.log(`Request ${i}: Failed - ${e.message}`);
    }
  }
}

testSpam();
