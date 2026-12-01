
const express = require('express');
const cors = require('cors');
const axios = require('axios');
require('dotenv').config();

const app = express();

app.use(cors());
app.use(express.json());

app.get('/', (req, res) => {
  res.send('SMS Backend is running');
});

// Send Doctor Invitation SMS
app.post('/send-invitation-sms', async (req, res) => {
  try {
    const { phoneNumber, doctorName, invitedByDoctorName } = req.body;

    if (!phoneNumber || !doctorName) {
      return res.status(400).json({
        success: false,
        message: 'Phone number and doctor name are required'
      });
    }

    if (!process.env.FAST2SMS_API_KEY) {
      return res.status(500).json({
        success: false,
        message: 'Fast2SMS API key is missing'
      });
    }

    const message = `Hello Dr. ${doctorName}, Dr. ${invitedByDoctorName || 'Doctor'} has invited you to join a consultation. Please contact the consultation team.`;

    const response = await axios.post(
      'https://www.fast2sms.com/dev/bulkV2',
      {
        route: 'q',
        message: message,
        numbers: String(phoneNumber)
      },
      {
        headers: {
          authorization: process.env.FAST2SMS_API_KEY,
          'Content-Type': 'application/json'
        }
      }
    );

    return res.status(200).json({
      success: true,
      message: 'SMS request processed',
      data: response.data
    });

  } catch (error) {
    console.error('SMS Error:', error.response?.data || error.message);

    return res.status(500).json({
      success: false,
      message: 'Unable to send SMS'
    });
  }
});

const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
  console.log(`SMS Backend running on port ${PORT}`);
});
