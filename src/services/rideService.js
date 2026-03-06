
const axios = require('axios');
const GOOGLE_API_KEY ='AIzaSyCf8JjzO7KQDALgoIc60VGs0iuoNstW7wU';

const { createRide, updateRide } = require('../repository/rideRepository');
const { getIO } = require('../socket');
const { v4: uuidv4 } = require('uuid');

const FARE_RATES = {
  bike: 8,
  auto: 12,
  car: 18,
};


async function getRideEstimate(pickup, drop) {
  try {
    const url = `https://maps.googleapis.com/maps/api/distancematrix/json?origins=${encodeURIComponent(
      pickup
    )}&destinations=${encodeURIComponent(drop)}&key=${GOOGLE_API_KEY}`;

    const { data } = await axios.get(url);

    if (data.status !== "OK" || !data.rows[0].elements[0].distance)
      throw new Error("Invalid location or unable to calculate distance");

    const distanceText = data.rows[0].elements[0].distance.text;
    const durationText = data.rows[0].elements[0].duration.text;
    const distanceValue = data.rows[0].elements[0].distance.value / 1000;

    const baseFare = 5;

    const bikefare = Math.round(baseFare + distanceValue * 3);
    const carfare = Math.round(baseFare + distanceValue * 9);
    const autofare = Math.round(baseFare + distanceValue * 2);

    return {
      pickup,
      drop,
      distance: distanceText,
      duration: durationText,
      bikefare,
      carfare,
      autofare,
      distance_km: distanceValue
    };
  } catch (error) {
    console.error("Distance API error:", error.message);
    throw error;
  }
}


async function createRideAndGenerateSlip({
  userId,
  userContactNumber = null,
  pickup,
  drop,
  vehicleType = "bike",
  assignedDriverId = null
}) {
  
  const estimate = await getRideEstimate(pickup, drop);

  let fare;
  if (vehicleType === "car") fare = estimate.carfare;
  else if (vehicleType === "auto") fare = estimate.autofare;
  else fare = estimate.bikefare;

  
  const rideObj = {
    userId: userId || null,
    userContactNumber: userContactNumber || null,
    driverId: assignedDriverId || null,

    pickup: { address: pickup },
    drop: { address: drop },

    distance_km: estimate.distance_km,
    distance_text: estimate.distance,
    duration_text: estimate.duration,

    fare,
    vehicleType,

    status: "created",

    slip: {
      slipId: uuidv4(),
      generatedAt: new Date(),
      items: [
        { key: "pickup", value: pickup },
        { key: "drop", value: drop },
        { key: "distance", value: estimate.distance },
        { key: "duration", value: estimate.duration },
        { key: "fare", value: fare },
        { key: "vehicle", value: vehicleType }
      ]
    }
  };

  const savedRide = await createRide(rideObj);

  const slipPayload = {
    rideId: savedRide._id,
    slipId: savedRide.slip.slipId,
    pickup,
    drop,
    distance: estimate.distance,
    duration: estimate.duration,
    fare,
    vehicleType,
    createdAt: savedRide.createdAt,
    userId: userId || null,
    userContactNumber: userContactNumber || null,
  };

  
  const io = getIO();

  if (assignedDriverId) {
   
    io.to(`driver_${assignedDriverId}`).emit("new_ride_request", slipPayload);
  } else {
 
    io.emit("new_ride_request", slipPayload);
  }

  return savedRide;
}

module.exports = {
  getRideEstimate,
  createRideAndGenerateSlip
};
