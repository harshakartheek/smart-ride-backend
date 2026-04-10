const mongoose = require("mongoose");

const driverSchema = new mongoose.Schema({

  name: String,
  car: String,
  number: String,

  location: {
    type: {
      type: String,
      enum: ["Point"],
      default: "Point"
    },
    coordinates: {
      type: [Number],
      index: "2dsphere"
    }
  }

});

module.exports = mongoose.model("Driver", driverSchema);
