const {registerNewRider,
    getRiderDetails,
    getRiderStats} = require('../controller/riderController');
const { isLogIn } = require("../validations/userValidator");

const express = require('express');
const riderRouter = express.Router();

riderRouter.post('/register', registerNewRider);
riderRouter.get('/:id/stats', isLogIn, getRiderStats);
riderRouter.get('/:id', getRiderDetails);

module.exports = riderRouter;
