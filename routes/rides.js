const express = require('express');
const router = express.Router();
const Ride = require('../models/Ride');
const auth = require('../middleware/auth');

// BOOK RIDE
router.post('/book', auth, async (req, res) => {
  const { pickup, drop } = req.body;

  const ride = new Ride({
    userId: req.user.id,
    pickup,
    drop
  });

  await ride.save();
  res.json({ message: "Ride booked successfully" });
});

// RIDE HISTORY
router.get('/history', auth, async (req, res) => {
  const rides = await Ride.find({ userId: req.user.id });
  res.json(rides);
});

module.exports = router;