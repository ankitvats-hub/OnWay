const { Server } = require("socket.io");
const Ride = require("./schema/rideSchema");
const Delivery = require("./schema/deliverySchema");
const Rider = require("./schema/riderSchema");

let io;
let onlinePilots = {};
let onlineUsers = {};

function generateDeliveryOtp() {
  return Math.floor(100000 + Math.random() * 900000).toString();
}

function initSocket(server) {
  const allowedOrigins = [
    "http://localhost:5173",
    "http://localhost:5174",
  ];

  io = new Server(server, {
    cors: {
      origin: allowedOrigins,
      methods: ["GET", "POST"],
    },
  });

  console.log("Socket.IO Initialized");

  io.on("connection", (socket) => {
    console.log("Client Connected:", socket.id);

    /* ================= USER JOIN ================= */
    socket.on("user_join", (userId) => {
      if (!userId) return;

      // keep a quick lookup map and also add the socket to a room
      const idStr = userId.toString();
      onlineUsers[idStr] = socket.id;
      socket.join(`user_${idStr}`);
      console.log(`[socket] user_join -> userId=${idStr} socketId=${socket.id}`);
      // show rooms for quick debugging
      try {
        const rooms = Array.from(socket.rooms || []);
        console.log(`[socket] user_join rooms:`, rooms);
      } catch (e) {
        console.log('[socket] user_join: unable to list rooms');
      }
    });

    /* ================= PILOT ONLINE ================= */
    socket.on("pilot_online", async (pilotId) => {
      if (!pilotId) return;

      onlinePilots[pilotId.toString()] = socket.id;

      await Rider.findByIdAndUpdate(pilotId, {
        isAvailable: true,
        socketId: socket.id,
      });

      console.log("Pilot Online:", pilotId);
    });

    /* ================= PILOT INITIAL LOCATION ================= */
    socket.on("pilot_location_init", async ({ pilotId, lat, lng }) => {
      try {
        if (!pilotId || lat == null || lng == null) return;

        await Rider.findByIdAndUpdate(pilotId, {
          currentLocation: { lat, lng },
          socketId: socket.id,
        });
      } catch (err) {
        console.error("Pilot init location error:", err);
      }
    });

    /* ================= PILOT ACCEPT RIDE ================= */
    socket.on("pilot_accept", async ({ rideId, pilotId, userId, lat, lng }) => {
      try {
        if (!rideId || !pilotId) return;

        // optionally update pilot location if supplied
        if (lat != null && lng != null) {
          await Rider.findByIdAndUpdate(pilotId, {
            currentLocation: { lat, lng },
            socketId: socket.id,
          });
        }

        const ride = await Ride.findOneAndUpdate(
          {
            _id: rideId,
            status: { $in: ["created", "assigned"] },
          },
          {
            status: "accepted",
            driverId: pilotId,
            updatedAt: new Date(),
          },
          { new: true }
        );

        if (!ride) return;

        const pilot = await Rider.findById(pilotId);

        const riderPayload = {
          id: pilot?._id || pilotId,
          name: pilot?.fullName || "Pilot",
          phone: pilot?.phoneNumber || "",
          vehicleType: pilot?.vehicleType || "bike",
          location: {
            lat: pilot?.currentLocation?.lat ?? 0,
            lng: pilot?.currentLocation?.lng ?? 0,
          },
        };

        const finalUserId = (userId || ride.userId || "").toString();
        const userSocket = onlineUsers[finalUserId];
        const payload = { rideId: ride._id, pilot: riderPayload };

        console.log(`[socket] pilot_accept -> rideId=${rideId} pilotId=${pilotId} targetUser=${finalUserId} userSocket=${userSocket || 'N/A'}`);

        if (userSocket) {
          io.to(userSocket).emit("ride_accepted", payload);
          console.log(`[socket] emitted ride_accepted to socket ${userSocket}`);
        } else if (finalUserId) {
          // fallback to room-based emit and log for debugging
          io.to(`user_${finalUserId}`).emit("ride_accepted", payload);
          console.warn(`ride_accepted: userSocket not found for userId=${finalUserId}, used room emit`);
        } else {
          console.warn(`[socket] pilot_accept: no finalUserId available for ride ${rideId}`);
        }

        for (let pid in onlinePilots) {
          if (pid !== pilotId.toString()) {
            io.to(onlinePilots[pid]).emit("ride_taken", {
              rideId: ride._id,
            });
          }
        }
      } catch (err) {
        console.error("Pilot accept ride error:", err);
      }
    });

    /* ================= PILOT REJECT RIDE ================= */
    socket.on("pilot_reject", async ({ rideId, pilotId }) => {
      try {
        if (!rideId || !pilotId) return;
        socket.emit("ride_rejected_ack", { rideId });
      } catch (err) {
        console.error("Pilot reject ride error:", err);
      }
    });

    /* ================= PILOT LIVE LOCATION FOR RIDE ================= */
    socket.on(
      "pilot_location_update",
      async ({ rideId, pilotId, lat, lng }) => {
        try {
          if (!pilotId || lat == null || lng == null) return;

          await Rider.findByIdAndUpdate(pilotId, {
            currentLocation: { lat, lng },
          });

          const activeRide = rideId
            ? await Ride.findOne({
                _id: rideId,
                driverId: pilotId,
                status: { $in: ["accepted", "on_trip"] },
              })
            : await Ride.findOne({
                driverId: pilotId,
                status: { $in: ["accepted", "on_trip"] },
              });

          if (!activeRide) return;

          const userSocket = onlineUsers[activeRide.userId.toString()];
          if (userSocket) {
            io.to(userSocket).emit("pilot_live_location", { lat, lng });
          }
        } catch (err) {
          console.error("Pilot ride live location error:", err);
        }
      }
    );

    /* ================= PILOT COMPLETE RIDE ================= */
    socket.on("pilot_complete_ride", async ({ rideId, pilotId }) => {
      try {
        if (!rideId || !pilotId) {
          socket.emit("ride_complete_failed", {
            rideId,
            message: "Ride id and pilot id are required",
          });
          return;
        }

        const ride = await Ride.findOneAndUpdate(
          {
            _id: rideId,
            driverId: pilotId,
            status: { $in: ["accepted", "on_trip"] },
          },
          {
            status: "completed",
            updatedAt: new Date(),
          },
          { new: true }
        );

        if (!ride) {
          socket.emit("ride_complete_failed", {
            rideId,
            message: "Active ride not found or already completed",
          });
          return;
        }

        await Rider.findByIdAndUpdate(pilotId, {
          $inc: {
            totalRides: 1,
            walletBalance: ride.fare || 0,
          },
        });

        const userSocket = onlineUsers[ride.userId.toString()];
        if (userSocket) {
          io.to(userSocket).emit("ride_completed", {
            rideId: ride._id,
          });
        }

        socket.emit("ride_completed_ack", {
          rideId: ride._id,
          earningAdded: Number(ride.fare || 0),
        });
      } catch (err) {
        console.error("Pilot complete ride error:", err);
        socket.emit("ride_complete_failed", {
          rideId,
          message: "Unable to complete ride right now",
        });
      }
    });

    /* ================= USER CREATE DELIVERY ================= */
    socket.on("user_create_delivery", async (deliveryData) => {
      try {
        const delivery = await Delivery.create(deliveryData);

        // Send to all online pilots
        for (let pilotId in onlinePilots) {
          io.to(onlinePilots[pilotId]).emit(
            "new_delivery_request",
            delivery
          );
        }

        // Confirm back to user
        socket.emit("delivery_created", delivery);

        console.log("New Delivery Broadcasted");
      } catch (err) {
        console.error("Delivery creation error:", err);
      }
    });

    /* ================= PILOT ACCEPT DELIVERY ================= */
    socket.on("pilot_accept_delivery", async ({ deliveryId, pilotId }) => {
      try {
        const generatedOtp = generateDeliveryOtp();

        const delivery = await Delivery.findOneAndUpdate(
          { _id: deliveryId, status: "created" },
          {
            status: "on_delivery",
            pilotId,
            completionOtp: generatedOtp,
            otpVerified: false,
            completedAt: null,
            updatedAt: new Date(),
          },
          { new: true }
        );

        if (!delivery) return;

        const pilot = await Rider.findById(pilotId);

        const pilotPayload = {
          id: pilot?._id || pilotId,
          name: pilot?.fullName || "Pilot",
          phone: pilot?.phoneNumber || "",
          vehicleType: pilot?.vehicleType || "bike",
          location: {
            lat: pilot?.currentLocation?.lat ?? 0,
            lng: pilot?.currentLocation?.lng ?? 0,
          },
        };

        const finalUserId = delivery.userId?.toString();
        const userSocket = finalUserId ? onlineUsers[finalUserId] : null;
        const assignedPayload = {
          deliveryId: delivery._id,
          pilotId,
          pilot: pilotPayload,
          status: delivery.status,
          deliveryOtp: delivery.completionOtp,
        };

        if (userSocket) {
          io.to(userSocket).emit("delivery_assigned", assignedPayload);
        } else if (finalUserId) {
          io.to(`user_${finalUserId}`).emit(
            "delivery_assigned",
            assignedPayload
          );
        }

        // Notify other pilots that delivery is taken
        for (let pid in onlinePilots) {
          if (pid !== pilotId.toString()) {
            io.to(onlinePilots[pid]).emit(
              "delivery_taken",
              delivery._id
            );
          }
        }

        console.log("Delivery Assigned:", delivery._id);
      } catch (err) {
        console.error("Delivery accept error:", err);
      }
    });

    /* ================= PILOT LIVE LOCATION ================= */
    socket.on(
      "pilot_delivery_location_update",
      async ({ deliveryId, pilotId, lat, lng }) => {
        try {
          await Rider.findByIdAndUpdate(pilotId, {
            currentLocation: { lat, lng },
          });

          const activeDelivery = deliveryId
            ? await Delivery.findOne({
                _id: deliveryId,
                pilotId,
                status: { $in: ["assigned", "on_delivery"] },
              })
            : await Delivery.findOne({
                pilotId,
                status: { $in: ["assigned", "on_delivery"] },
              });

          if (!activeDelivery) return;

          const userSocket =
            onlineUsers[activeDelivery.userId.toString()];

          if (userSocket) {
            io.to(userSocket).emit("delivery_live_location", {
              lat,
              lng,
            });
          }
        } catch (err) {
          console.error("Location update error:", err);
        }
      }
    );

    /* ================= PILOT VERIFY DELIVERY OTP ================= */
    socket.on(
      "pilot_verify_delivery_otp",
      async ({ deliveryId, pilotId, otp }) => {
        try {
          if (!deliveryId || !pilotId || !otp) {
            socket.emit("delivery_otp_verification_failed", {
              deliveryId,
              message: "Delivery OTP is required",
            });
            return;
          }

          const delivery = await Delivery.findOne({
            _id: deliveryId,
            pilotId,
            status: { $in: ["assigned", "on_delivery"] },
          });

          if (!delivery) {
            socket.emit("delivery_otp_verification_failed", {
              deliveryId,
              message: "Active delivery not found",
            });
            return;
          }

          const expectedOtp = (delivery.completionOtp || "").toString().trim();
          const incomingOtp = otp.toString().trim();

          if (!expectedOtp || incomingOtp !== expectedOtp) {
            socket.emit("delivery_otp_verification_failed", {
              deliveryId,
              message: "Invalid OTP",
            });
            return;
          }

          const completedDelivery = await Delivery.findOneAndUpdate(
            {
              _id: deliveryId,
              pilotId,
              status: { $in: ["assigned", "on_delivery"] },
              completionOtp: expectedOtp,
            },
            {
              status: "completed",
              otpVerified: true,
              completedAt: new Date(),
              completionOtp: null,
              updatedAt: new Date(),
            },
            { new: true }
          );

          if (!completedDelivery) {
            socket.emit("delivery_otp_verification_failed", {
              deliveryId,
              message: "Delivery already completed or unavailable",
            });
            return;
          }

          const earningAdded = Number(completedDelivery.pilotEarning || 0);

          await Rider.findByIdAndUpdate(pilotId, {
            $inc: {
              totalRides: 1,
              walletBalance: earningAdded,
            },
          });

          const finalUserId = completedDelivery.userId?.toString();
          const userSocket = finalUserId ? onlineUsers[finalUserId] : null;

          const completedPayload = {
            deliveryId: completedDelivery._id,
            pilotId,
            status: completedDelivery.status,
            earningAdded,
          };

          if (userSocket) {
            io.to(userSocket).emit("delivery_completed", completedPayload);
          } else if (finalUserId) {
            io.to(`user_${finalUserId}`).emit(
              "delivery_completed",
              completedPayload
            );
          }

          socket.emit("delivery_otp_verified", completedPayload);
        } catch (err) {
          console.error("Delivery OTP verify error:", err);
          socket.emit("delivery_otp_verification_failed", {
            deliveryId,
            message: "Unable to verify OTP right now",
          });
        }
      }
    );

    /* ================= DISCONNECT ================= */
    socket.on("disconnect", async () => {
      console.log("Client Disconnected:", socket.id);

      // Remove user if exists
      for (let userId in onlineUsers) {
        if (onlineUsers[userId] === socket.id) {
          delete onlineUsers[userId];
        }
      }

      // Remove pilot if exists
      for (let pilotId in onlinePilots) {
        if (onlinePilots[pilotId] === socket.id) {
          delete onlinePilots[pilotId];

          await Rider.findByIdAndUpdate(pilotId, {
            isAvailable: false,
            socketId: null,
          });
        }
      }
    });
  });
}

function getIO() {
  return io;
}

function getOnlineUsers() {
  return onlineUsers;
}

module.exports = { initSocket, getIO, getOnlineUsers };
