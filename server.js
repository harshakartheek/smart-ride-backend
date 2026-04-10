/* ================= LOAD ENV ================= */

require("dotenv").config();

/* ================= IMPORT PACKAGES ================= */

const express = require("express");
const mongoose = require("mongoose");
const bcrypt = require("bcrypt");
const cors = require("cors");
const http = require("http");
const socketio = require("socket.io");

/* ================= IMPORT MODELS ================= */

const User = require("./models/User");
const Ride = require("./models/Ride");
const Driver = require("./models/Driver");

/* ================= CREATE APP ================= */

const app = express();

/* ================= CREATE SERVER ================= */

const server = http.createServer(app);

/* ================= SOCKET.IO SETUP ================= */

const io = socketio(server, {
  cors: {
    origin: "*",
    methods: ["GET", "POST"]
  }
});

/* ================= MIDDLEWARE ================= */

app.use(express.json());
app.use(cors());

/* ================= DATABASE CONNECTION ================= */

mongoose.connect(
  "mongodb+srv://smartride_user:Smartride123@smartridecluster.zxpgbn9.mongodb.net/smartride?retryWrites=true&w=majority"
)
.then(() => {
  console.log("✅ MongoDB Connected");
})
.catch((err) => {
  console.log("❌ MongoDB Error:", err);
});

/* ================================================= */
/* ================= SOCKET.IO ===================== */
/* ================================================= */

io.on("connection", (socket) => {

  console.log("✅ User Connected:", socket.id);

  /* DRIVER SENDS LOCATION */

  socket.on("driverLocation", (data) => {

    if (!data || !data.lat || !data.lng) {
      console.log("⚠ Invalid driver location data");
      return;
    }

    const { lat, lng } = data;

    console.log("🚕 Driver Location:", lat, lng);

    io.emit("updateDriverLocation", { lat, lng });

  });

  /* DRIVER ACCEPT RIDE */

  socket.on("acceptRide", async (data) => {

    try {

      const { rideId } = data;

      console.log("🚕 Ride accepted:", rideId);

      await Ride.findByIdAndUpdate(rideId, {
        status: "accepted"
      });

      io.emit("rideAccepted", { rideId });

    } catch (error) {
      console.log("Accept Ride Error:", error);
    }

  });

  socket.on("disconnect", () => {
    console.log("❌ User Disconnected:", socket.id);
  });

});

/* ================================================= */
/* ================= TEST ROUTES =================== */
/* ================================================= */

app.get("/", (req, res) => {
  res.send("🚀 Smart Ride API Running");
});

app.post("/test", (req, res) => {
  res.send("API Working");
});

app.get("/routes", (req, res) => {
  res.send("Routes working");
});

app.post("/check", (req,res)=>{
  res.send("Working");
});

/* ================================================= */
/* ================= USER APIs ===================== */
/* ================================================= */

/* REGISTER */

app.post("/register", async (req, res) => {

  try {

    const { name, email, password } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({
        message: "All fields are required"
      });
    }

    const existingUser = await User.findOne({ email });

    if (existingUser) {
      return res.status(400).json({
        message: "Email already registered"
      });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const newUser = new User({
      name,
      email,
      password: hashedPassword
    });

    await newUser.save();

    res.status(201).json({
      message: "User Registered Successfully"
    });

  } catch (error) {

    console.log("Register Error:", error);

    res.status(500).json({
      message: "Server Error"
    });

  }

});

app.post("/verify-otp", (req, res) => {
  const { phone, otp } = req.body;

  console.log("Phone:", phone);
  console.log("OTP:", otp);

  // Dummy OTP check
  if (otp === "1234") {
    res.status(200).json({ message: "OTP Verified" });
  } else {
    res.status(400).json({ message: "Invalid OTP" });
  }
});

/* LOGIN */

app.post("/login", async (req, res) => {

  try {

    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        message: "Email and Password required"
      });
    }

    const user = await User.findOne({ email });

    if (!user) {
      return res.status(400).json({
        message: "Invalid email"
      });
    }

    const isMatch = await bcrypt.compare(password, user.password);

    if (!isMatch) {
      return res.status(400).json({
        message: "Invalid password"
      });
    }

    res.json({
      message: "Login Successful",
      user: {
        id: user._id,
        name: user.name,
        email: user.email
      }
    });

  } catch (error) {

    console.log("Login Error:", error);

    res.status(500).json({
      message: "Server Error"
    });

  }

});

/* ================================================= */
/* ================= RIDE APIs ===================== */
/* ================================================= */

/* BOOK RIDE + AUTO DRIVER ASSIGN */

app.post("/bookride", async (req, res) => {

  try {

    const { userId, pickupLat, pickupLng, pickupLocation, dropLocation, price } = req.body;

    const drivers = await Driver.find({
      location: {
        $near: {
          $geometry: {
            type: "Point",
            coordinates: [pickupLng, pickupLat]
          },
          $maxDistance: 5000
        }
      }
    }).limit(1);

    if (drivers.length === 0) {
      return res.json({ message: "No drivers available" });
    }

    const driver = drivers[0];

    const ride = new Ride({
      userId,
      driverId: driver._id,
      pickupLocation,
      dropLocation,
      price,
      status: "assigned"
    });

    await ride.save();

    io.emit("rideRequest", {
      rideId: ride._id,
      driverId: driver._id,
      pickupLocation,
      dropLocation,
      price
    });

    res.json({
      message: "Ride assigned",
      driver
    });

  } catch (error) {

    console.log(error);

    res.status(500).json({
      message: "Server Error"
    });

  }

});

/* RIDE HISTORY */

app.get("/rides/:userId", async (req, res) => {

  try {

    const rides = await Ride.find({
      userId: req.params.userId
    });

    res.json(rides);

  } catch (error) {

    console.log("Ride History Error:", error);

    res.status(500).json({
      message: "Server Error"
    });

  }

});

/* CANCEL RIDE */

app.delete("/ride/:rideId", async (req, res) => {

  try {

    await Ride.findByIdAndDelete(req.params.rideId);

    res.json({
      message: "Ride Cancelled"
    });

  } catch (error) {

    console.log("Cancel Ride Error:", error);

    res.status(500).json({
      message: "Server Error"
    });

  }

});

/* ================================================= */
/* ================= DRIVER APIs =================== */
/* ================================================= */

/* ADD DRIVER */

app.post("/addDriver", async (req, res) => {

  try {

    const { name, car, number, lat, lng } = req.body;

    const driver = new Driver({
      name,
      car,
      number,
      location: {
        type: "Point",
        coordinates: [lng, lat]
      }
    });

    await driver.save();

    res.json({
      message: "Driver added successfully",
      driver
    });

  } catch (error) {

    res.status(500).json({
      error: error.message
    });

  }

});

/* GET DRIVERS */

app.get("/drivers", async (req, res) => {

  try {

    const drivers = await Driver.find();

    res.json(drivers);

  } catch (error) {

    res.status(500).json({
      error: error.message
    });

  }

});

/* FIND NEAREST DRIVER */

app.get("/nearestDriver", async (req, res) => {

  try {

    const { lat, lng } = req.query;

    const drivers = await Driver.find({
      location: {
        $near: {
          $geometry: {
            type: "Point",
            coordinates: [parseFloat(lng), parseFloat(lat)]
          },
          $maxDistance: 5000
        }
      }
    });

    res.json(drivers);

  } catch (error) {

    res.status(500).json({
      error: error.message
    });

  }

});

/* ================================================= */
/* ============ DRIVER LOCATION API ================= */
/* ================================================= */

app.post("/driver/location", (req, res) => {

  const { lat, lng } = req.body;

  console.log("Driver Location API:", lat, lng);

  io.emit("updateDriverLocation", { lat, lng });

  res.json({
    message: "Driver location updated"
  });

});

/* ================================================= */
/* ================= SERVER START ================== */
/* ================================================= */

const PORT = process.env.PORT || 5000;

/* IMPORTANT FIX FOR MOBILE ACCESS */

server.listen(5000, "0.0.0.0", () => {

  console.log(`🚀 Server running on port ${PORT}`);
  console.log("🌐 Accessible from mobile using IP");
  console.log("📡 Socket.IO ready");

});