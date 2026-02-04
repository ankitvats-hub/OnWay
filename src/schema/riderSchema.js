const mongoose = require("mongoose");
const bcrypt = require("bcrypt");

const riderSchema = new mongoose.Schema({
  fullName: { type: String, required: true },
  phoneNumber: { type: String, required: true },
  email: { type: String },
  password: { type: String },
  profilePic: { type: String },
  role: { type: String, default: "pilot" },
  otp: { type: String },
  otpExpiry: { type: Date },

  vehicleType: { type: String},
  vehicleModel: { type: String },
  vehicleNumber: { type: String},
  licenseNumber: { type: String },
  rcBookPhoto: { type: String },
  licensePhoto: { type: String },

  address: { type: String },
  city: { type: String },
  currentLocation: {
    lat: { type: Number },
    lng: { type: Number },
  },
  isAvailable: { type: Boolean, default: false },

  walletBalance: { type: Number, default: 0 },
  totalRides: { type: Number, default: 0 },
  rating: { type: Number, default: 0 },
  bankAccount: {
    accountNumber: { type: String },
    ifscCode: { type: String },
    bankName: { type: String },
  },
  pushSubscription: { type: Object ,default: null},


  isVerified: { type: Boolean, default: false },
  documentsVerified: { type: Boolean, default: false },
  joinedAt: { type: Date, default: Date.now },
  status: { type: String, default: "pending" },
  socketId: { type: String }
});
riderSchema.pre("save", async function (next) {
  if (!this.isModified("password")) return next(); 
  try {
    const hashedPassword = await bcrypt.hash(this.password, 10);
    this.password = hashedPassword;
    next();
  } catch (err) {
    next(err);
  }
});



module.exports = mongoose.model("Rider", riderSchema);
