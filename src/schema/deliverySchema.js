const mongoose = require("mongoose");

const LocationSchema = new mongoose.Schema({
  address: { type: String, required: true },
  lat: { type: Number },
  lng: { type: Number },
});

const DeliverySchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    pilotId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Rider",
      default: null,
    },

    pickup: { type: LocationSchema, required: true },
    drop: { type: LocationSchema, required: true },
    contactNumber: { type: String, default: null },

    itemDescription: {
      type: String,
      required: true,
    },

    itemWeightKg: Number,

    totalOrderValue: Number,

    deliveryFee: {
      type: Number,
      required: true,
    },

    appCommission: {
      type: Number,
      default: 10,
    },

    pilotEarning: {
      type: Number,
      required: true,
    },

    paymentMode: {
      type: String,
      enum: ["CASH", "UPI"],
      required: true,
    },

    completionOtp: {
      type: String,
      default: null,
    },

    otpVerified: {
      type: Boolean,
      default: false,
    },

    status: {
      type: String,
      enum: [
        "created",
        "assigned",
        "on_delivery",
        "completed",
        "cancelled",
      ],
      default: "created",
    },

    completedAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Delivery", DeliverySchema);
