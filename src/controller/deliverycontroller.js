const { createDeliveryRequest } = require("../services/deliveryService");

async function createDelivery(req, res) {
  try {
    const userId = req.user.id;

    const delivery = await createDeliveryRequest({
      userId,
      ...req.body,
    });

    return res.status(201).json({
      message: "Delivery request created successfully",
      delivery,
    });
  } catch (error) {
    console.error("Delivery creation error:", error.message);
    return res.status(400).json({
      message: error.message,
    });
  }
}

module.exports = {
  createDelivery,
};