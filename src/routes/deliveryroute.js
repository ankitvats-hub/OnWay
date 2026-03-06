const express = require("express");
const { createDelivery } = require("../controller/deliverycontroller");
const { isLogIn } = require("../validations/userValidator");

const deliveryRouter = express.Router();

deliveryRouter.post("/create", isLogIn, createDelivery);

module.exports = deliveryRouter;
