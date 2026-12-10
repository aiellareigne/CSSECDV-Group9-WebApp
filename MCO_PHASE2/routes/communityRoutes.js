const express = require("express");

const router = express.Router();

const communityController = require(
    "../controllers/communityController"
);

// View a specific community

router.get(
    "/community/:community_name",
    communityController.showCommunity
);

// Explore available communities

router.get(
    "/explore",
    communityController.showExplore
);

module.exports = router;