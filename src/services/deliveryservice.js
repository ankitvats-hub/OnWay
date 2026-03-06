const DeliveryRepository = require("../repository/deliveryrepository");
const { getIO } = require("../socket");

const APP_COMMISSION = 10;

async function createDeliveryRequest({
  userId,
  pickup,
  drop,
  contactNumber,
  itemDescription,
  itemWeightKg,
  totalOrderValue,
  deliveryFee,
  paymentMode,
}) {
  if (!pickup || !drop) {
    throw new Error("Pickup and drop required");
  }

  if (!itemDescription) {
    throw new Error("Item description required");
  }

  const normalizedContactNumber = String(contactNumber || "")
    .replace(/\s+/g, "")
    .trim();

  if (!normalizedContactNumber) {
    throw new Error("Contact number required");
  }

  if (!/^\+?[0-9]{10,15}$/.test(normalizedContactNumber)) {
    throw new Error("Invalid contact number");
  }

  if (deliveryFee <= APP_COMMISSION) {
    throw new Error("Delivery fee too low");
  }

  if (!["CASH", "UPI"].includes(paymentMode)) {
    throw new Error("Invalid payment mode");
  }

  const pilotEarning = deliveryFee - APP_COMMISSION;

  const deliveryObj = {
    userId,
    pickup: { address: pickup },
    drop: { address: drop },
    contactNumber: normalizedContactNumber,
    itemDescription,
    itemWeightKg,
    totalOrderValue,
    deliveryFee,
    appCommission: APP_COMMISSION,
    pilotEarning,
    paymentMode,
    status: "created",
  };

  const savedDelivery =
    await DeliveryRepository.createDelivery(deliveryObj);

  const io = getIO();

  io.emit("new_delivery_request", {
    deliveryId: savedDelivery._id,
    pickup: savedDelivery.pickup,
    drop: savedDelivery.drop,
    contactNumber: savedDelivery.contactNumber,
    deliveryFee: savedDelivery.deliveryFee,
    itemDescription: savedDelivery.itemDescription,
    itemWeightKg: savedDelivery.itemWeightKg,
    totalOrderValue: savedDelivery.totalOrderValue,
    paymentMode: savedDelivery.paymentMode,
  });

  return savedDelivery;
}

module.exports = {
  createDeliveryRequest,
};
