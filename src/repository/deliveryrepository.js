const Delivery = require("../schema/deliverySchema");

async function createDelivery(deliveryObj) {
  return await Delivery.create(deliveryObj);
}

async function getDeliveryById(deliveryId) {
  return await Delivery.findById(deliveryId);
}

async function updateDelivery(deliveryId, updateData) {
  return await Delivery.findByIdAndUpdate(
    deliveryId,
    updateData,
    { new: true }
  );
}

async function getPendingDeliveries() {
  return await Delivery.find({ status: "created" });
}

module.exports = {
  createDelivery,
  getDeliveryById,
  updateDelivery,
  getPendingDeliveries,
};
