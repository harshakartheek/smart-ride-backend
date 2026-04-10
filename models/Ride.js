const mongoose = require("mongoose");

const rideSchema = new mongoose.Schema({

  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    required: true
  },

  driverId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Driver",
    default: null
  },

  pickupLocation: {
    type: String,
    required: true
  },

  dropLocation: {
    type: String,
    required: true
  },

  price: {
    type: Number,
    required: true
  },

  status: {
    type: String,
    default: "Booked"
  }

});

module.exports = mongoose.model("Ride", rideSchema);
