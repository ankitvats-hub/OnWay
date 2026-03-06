const {riderfind,
  registerRider,
  fetchRiderById,
  fetchRiderByPhoneNumber,
  modifyRiderById,
  removeRiderById} = require('../services/riderService');
const mongoose = require("mongoose");
const Ride = require("../schema/rideSchema");
const Delivery = require("../schema/deliverySchema");
const Rider = require("../schema/riderSchema");

const registerNewRider = async (req, res) => {
    try {
        const riderDetails = req.body;
        const newRider = await registerRider(riderDetails);
        res.status(201).json(newRider);
    } catch (error) {
        res.status(500).json({ error: 'Failed to register rider' });
    }
};

const getRiderDetails = async (req, res) => {
    try {
        const riderId = req.params.id;
        const rider = await fetchRiderById(riderId);
        if (!rider) {
            return res.status(404).json({ error: 'Rider not found' });
        }
        res.status(200).json(rider);
    } catch (error) {
        res.status(500).json({ error: 'Failed to fetch rider details' });
    }
};

const getRiderStats = async (req, res) => {
    try {
        const riderId = req.params.id;

        if (!mongoose.Types.ObjectId.isValid(riderId)) {
            return res.status(400).json({ success: false, message: "Invalid rider id" });
        }

        if (!req.user || req.user.id !== riderId) {
            return res.status(403).json({ success: false, message: "Forbidden" });
        }

        const rider = await Rider.findById(riderId).select("walletBalance totalRides");
        if (!rider) {
            return res.status(404).json({ success: false, message: "Rider not found" });
        }

        const totalEarnings = Number(rider.walletBalance || 0);
        const totalRides = Number(rider.totalRides || 0);

        // Keep today's earnings for backward compatibility in frontend.
        const startOfDay = new Date();
        startOfDay.setHours(0, 0, 0, 0);
        const todayRideEarningsAgg = await Ride.aggregate([
            {
                $match: {
                    driverId: new mongoose.Types.ObjectId(riderId),
                    status: "completed",
                    updatedAt: { $gte: startOfDay },
                },
            },
            {
                $group: {
                    _id: null,
                    total: { $sum: "$fare" },
                },
            },
        ]);

        const todayDeliveryEarningsAgg = await Delivery.aggregate([
            {
                $match: {
                    pilotId: new mongoose.Types.ObjectId(riderId),
                    status: "completed",
                    updatedAt: { $gte: startOfDay },
                },
            },
            {
                $group: {
                    _id: null,
                    total: { $sum: "$pilotEarning" },
                },
            },
        ]);

        const todayRideEarnings = todayRideEarningsAgg[0]?.total || 0;
        const todayDeliveryEarnings = todayDeliveryEarningsAgg[0]?.total || 0;
        const todayEarnings = todayRideEarnings + todayDeliveryEarnings;

        return res.status(200).json({
            success: true,
            data: {
                totalEarnings,
                todayEarnings,
                totalRides,
            },
        });
    } catch (error) {
        console.error("Failed to fetch rider stats:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to fetch rider stats",
        });
    }
};


module.exports = {
    registerNewRider,
    getRiderDetails,
    getRiderStats,
};  
