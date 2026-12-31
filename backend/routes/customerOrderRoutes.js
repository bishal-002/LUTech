const express = require("express");

const {
  createCustomerOrder,
} = require("../controllers/checkoutController");

const {
  getCustomerOrders,
  getCustomerOrderById,
  cancelCustomerOrder,
} = require("../controllers/orderController");

const {
  protect,
} = require("../middleware/authMiddleware");

const router = express.Router();

router.use(protect);

router.post(
  "/checkout",
  createCustomerOrder
);

router.get(
  "/",
  getCustomerOrders
);

router.get(
  "/:id",
  getCustomerOrderById
);

router.patch(
  "/:id/cancel",
  cancelCustomerOrder
);

module.exports = router;