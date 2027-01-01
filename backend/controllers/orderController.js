
const mongoose = require("mongoose");

const Order = require("../models/Order");
const User = require("../models/User");
const Product = require("../models/Product");

const {
  createPayoutForDeliveredOrder,
} = require("../services/payoutService");

const {
  notifyRestockEvents,
} = require("../services/productNotificationService");

const {
  initializeWarrantyRemindersForDeliveredOrder,
} = require("../services/warrantyService");

const {
  refreshSellerMetrics,
} = require("../services/sellerMetricsService");

// Keep the existing controller export compatible.
const {
  createCustomerOrder,
} = require("./checkoutController");

// ======================================================
// ORDER STATUS ERRORS
// ======================================================

const createOrderStatusError = (
  message,
  statusCode = 400
) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
};

// ======================================================
// REFUSAL NOTE VALIDATION
// ======================================================

const normalizeRefusalNote = (status, value) => {
  if (status !== "refused") {
    return "";
  }

  if (value === undefined || value === null) {
    return "";
  }

  if (typeof value !== "string") {
    throw createOrderStatusError(
      "Refusal note must be text."
    );
  }

  const note = value.trim();

  if (note.length > 500) {
    throw createOrderStatusError(
      "Refusal note cannot exceed 500 characters."
    );
  }

  return note;
};

// ======================================================
// GET SELLER ORDERS
// ======================================================

const getSellerOrders = async (req, res) => {
  try {
    const orders = await Order.find({
      sellerId: req.user._id,
    })
      .populate("customerId", "name email")
      .sort({ createdAt: -1 });

    return res.status(200).json({
      count: orders.length,
      orders,
    });
  } catch (error) {
    console.error("Get seller orders:", error);

    return res.status(500).json({
      message: "Unable to retrieve orders.",
    });
  }
};

// ======================================================
// GET SINGLE SELLER ORDER
// ======================================================

const getSellerOrderById = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({
        message: "Invalid order ID.",
      });
    }

    const order = await Order.findOne({
      _id: req.params.id,
      sellerId: req.user._id,
    }).populate("customerId", "name email");

    if (!order) {
      return res.status(404).json({
        message: "Order not found.",
      });
    }

    return res.status(200).json({
      order,
    });
  } catch (error) {
    console.error("Get seller order:", error);

    return res.status(500).json({
      message: "Unable to retrieve order.",
    });
  }
};

// ======================================================
// CHANGE ORDER STATUS
// ======================================================

const changeOrderStatus = async (
  order,
  status,
  actor = null,
  refusalNote = "",
  customerCodCancellationOnly = false
) => {
  const transitions = {
    pending: ["confirmed", "cancelled"],
    confirmed: ["processing", "cancelled"],
    processing: ["shipped", "cancelled"],
    shipped: ["delivered", "refused"],
    delivered: [],
    refused: [],
    cancelled: [],
  };

  // --------------------------------------------------
  // CANCELLATION: RESTORE INVENTORY TRANSACTIONALLY
  // --------------------------------------------------

  if (status === "cancelled") {
    const session = await mongoose.startSession();

    let transitionAllowed = false;
    let cancelledOrder = null;
    let restockEvents = [];

    try {
      await session.withTransaction(async () => {
        transitionAllowed = false;
        cancelledOrder = null;
        restockEvents = [];

        // --------------------------------------------------
        // LOAD CURRENT ORDER INSIDE THE TRANSACTION
        // --------------------------------------------------
        const currentOrder = await Order.findById(
          order._id
        ).session(session);

        if (!currentOrder) {
          return;
        }

        // --------------------------------------------------
        // CUSTOMER COD CANCELLATION VALIDATION
        // --------------------------------------------------
        if (customerCodCancellationOnly) {
          // Only pending or confirmed COD orders may be cancelled by a customer
          if (
            currentOrder.paymentMethod !== "COD" ||
            !["pending", "confirmed"].includes(currentOrder.status)
          ) {
            throw createOrderStatusError(
              "Only pending or confirmed COD orders can be cancelled by the customer.",
              400
            );
          }
          // Reject if the actor is not a customer
          if (actor?.role !== "customer") {
            throw createOrderStatusError(
              "Only the customer can cancel a COD order.",
              403
            );
          }
        }

        if (
          !transitions[currentOrder.status]?.includes(status)
        ) {
          return;
        }

        for (const item of currentOrder.items) {
          // Read the current product and variant before
          // restoring the cancelled order quantity.
          const productBeforeRestock = await Product.findOne({
            _id: item.productId,
            "variants._id": item.variantId,
          })
            .select("title variants")
            .session(session);

          const variantBeforeRestock =
            productBeforeRestock?.variants.id(
              item.variantId
            );

          if (!variantBeforeRestock) {
            const itemName =
              item.snapshot?.title ||
              item.name ||
              "an order item";

            throw createOrderStatusError(
              `Unable to restore inventory for ${itemName}. The order was not cancelled.`,
              409
            );
          }

          const previousStock = Number(
            variantBeforeRestock.stockQuantity || 0
          );

          const restoredStock =
            previousStock + Number(item.quantity);

          const stockUpdate = await Product.updateOne(
            {
              _id: item.productId,
              variants: {
                $elemMatch: {
                  _id: item.variantId,
                },
              },
            },
            {
              $inc: {
                "variants.$.stockQuantity": item.quantity,
              },
            },
            { session }
          );

          if (stockUpdate.modifiedCount !== 1) {
            const itemName =
              item.snapshot?.title ||
              item.name ||
              "an order item";

            throw createOrderStatusError(
              `Unable to restore inventory for ${itemName}. The order was not cancelled.`,
              409
            );
          }

          // Queue a notification event only when the
          // variant transitions from unavailable to available.
          if (
            previousStock <= 0 &&
            restoredStock > 0
          ) {
            restockEvents.push({
              productId: String(item.productId),
              productTitle:
                productBeforeRestock.title ||
                item.snapshot?.title ||
                item.name ||
                "Product",
              variantSku:
                variantBeforeRestock.sku,
              availableQuantity: restoredStock,
            });
          }
        }

        // --------------------------------------------
        // RECORD CANCELLATION DETAILS
        // --------------------------------------------

        currentOrder.status = "cancelled";
        currentOrder.cancelledAt =
          currentOrder.cancelledAt || new Date();

        currentOrder.cancelledBy =
          actor?.role === "seller"
            ? "seller"
            : actor?.role === "customer"
              ? "customer"
              : actor?.role === "admin"
                ? "admin"
                : "system";

        await currentOrder.save({ session });

        // Recalculate metrics from the seller's orders
        // inside the same transaction as the cancellation.
        await refreshSellerMetrics({
          sellerId: currentOrder.sellerId,
          session,
        });

        cancelledOrder = currentOrder;
        transitionAllowed = true;
      });

      if (!transitionAllowed || !cancelledOrder) {
        return false;
      }

      // The inventory and metrics transaction committed.
      order.status = cancelledOrder.status;
      order.cancelledAt = cancelledOrder.cancelledAt;
      order.cancelledBy = cancelledOrder.cancelledBy;
      order.paymentStatus = cancelledOrder.paymentStatus;
      order.updatedAt = cancelledOrder.updatedAt;

      // Send restock emails only after transaction commit.
      // Email failures must not roll back cancellation,
      // restored inventory, or seller metrics.
      try {
        await notifyRestockEvents(restockEvents);
      } catch (notificationError) {
        console.error(
          "Restock notification error after cancellation:",
          notificationError
        );
      }

      return true;
    } finally {
      await session.endSession();
    }
  }

  // --------------------------------------------------
  // OTHER STATUS TRANSITIONS
  // --------------------------------------------------

  const session = await mongoose.startSession();

  let transitionAllowed = false;
  let updatedOrder = null;

  try {
    await session.withTransaction(async () => {
      transitionAllowed = false;
      updatedOrder = null;

      // Always load the latest order state inside
      // the transaction to prevent duplicate updates.
      const currentOrder = await Order.findById(
        order._id
      )
        .select(
          [
            "+commissionRateSnapshot",
            "+payoutHoldDaysSnapshot",
            "+commissionBaseAmount",
            "+platformCommissionAmount",
            "+sellerNetAmount",
          ].join(" ")
        )
        .session(session);

      if (
        !currentOrder ||
        !transitions[currentOrder.status]?.includes(status)
      ) {
        return;
      }

      // ------------------------------------------------
      // REFUSED COD VALIDATION
      // ------------------------------------------------

      if (status === "refused") {
        if (currentOrder.paymentMethod !== "COD") {
          throw createOrderStatusError(
            "Only Cash on Delivery orders can be marked as refused."
          );
        }

        if (currentOrder.paymentStatus !== "pending") {
          throw createOrderStatusError(
            "Only unpaid COD orders can be marked as refused."
          );
        }

        if (!currentOrder.customerId) {
          throw createOrderStatusError(
            "The order has no associated customer.",
            409
          );
        }
      }

      // ------------------------------------------------
      // UPDATE ORDER LIFECYCLE
      // ------------------------------------------------

      currentOrder.status = status;

      if (status === "confirmed") {
        currentOrder.confirmedAt =
          currentOrder.confirmedAt || new Date();
      }

      if (status === "shipped") {
        currentOrder.shippedAt =
          currentOrder.shippedAt || new Date();
      }

      if (status === "delivered") {
        currentOrder.deliveredAt = new Date();

        // Create warranty expiry reminders and snapshot
        // warranty dates inside the delivery transaction.
        await initializeWarrantyRemindersForDeliveredOrder({
          order: currentOrder,
          deliveredAt: currentOrder.deliveredAt,
          session,
        });

        if (currentOrder.paymentMethod === "COD") {
          currentOrder.paymentStatus = "paid";
        }
      }

      if (status === "refused") {
        currentOrder.refusedAt = new Date();

        currentOrder.refusalRecordedBy =
          actor?._id || null;

        currentOrder.refusalNote = refusalNote;

        // IMPORTANT:
        // Do not restore inventory here. The parcel may
        // still be with the delivery/courier service.
        // Inventory should only be restored after the
        // returned parcel is physically received and
        // inspected through a separate return process.
      }

      await currentOrder.save({ session });

      // ------------------------------------------------
      // REFRESH SELLER METRICS
      // ------------------------------------------------

      // Recalculate from source orders rather than using
      // $inc. This keeps the metrics idempotent and avoids
      // duplicate increments when a request is retried.
      await refreshSellerMetrics({
        sellerId: currentOrder.sellerId,
        session,
      });

      // ------------------------------------------------
      // CREATE SELLER PAYOUT WHEN A PAID ORDER IS DELIVERED
      // COD orders become paid at delivery above; WALLET
      // orders were already paid at checkout.
      // ------------------------------------------------

      if (
        status === "delivered" &&
        currentOrder.paymentStatus === "paid"
      ) {
        await createPayoutForDeliveredOrder({
          order: currentOrder,
          session,
        });
      }

      // ------------------------------------------------
      // UPDATE CUSTOMER METRICS: DELIVERED
      // ------------------------------------------------

      if (status === "delivered") {
        const customerUpdate = await User.updateOne(
          {
            _id: currentOrder.customerId,
          },
          {
            $inc: {
              "customerMetrics.deliveredOrders": 1,
              "customerMetrics.totalSpent":
                currentOrder.totalAmount,
            },
          },
          { session }
        );

        if (customerUpdate.matchedCount !== 1) {
          throw createOrderStatusError(
            "Customer account not found. Customer metrics could not be updated.",
            409
          );
        }
      }

      // ------------------------------------------------
      // UPDATE CUSTOMER METRIC: REFUSED COD
      // ------------------------------------------------

      if (status === "refused") {
        const refusalMetricUpdate = await User.updateOne(
          {
            _id: currentOrder.customerId,
            role: "customer",
          },
          {
            $inc: {
              "customerMetrics.refusedCodOrders": 1,
            },
          },
          { session }
        );

        if (refusalMetricUpdate.matchedCount !== 1) {
          throw createOrderStatusError(
            "Customer account not found. Refused COD metric could not be updated.",
            409
          );
        }
      }

      // The order status, seller metrics, and customer
      // metrics are committed together by this transaction.
      transitionAllowed = true;
      updatedOrder = currentOrder;
    });

    if (!transitionAllowed || !updatedOrder) {
      return false;
    }

    // Synchronize the original order for the response.
    order.status = updatedOrder.status;
    order.paymentStatus = updatedOrder.paymentStatus;
    order.confirmedAt = updatedOrder.confirmedAt;
    order.shippedAt = updatedOrder.shippedAt;
    order.deliveredAt = updatedOrder.deliveredAt;
    order.refusedAt = updatedOrder.refusedAt;
    order.refusalRecordedBy =
      updatedOrder.refusalRecordedBy;
    order.refusalNote = updatedOrder.refusalNote;
    order.updatedAt = updatedOrder.updatedAt;

    // Include the warranty dates in the response after
    // a successful delivery transition.
    if (status === "delivered") {
      order.items = updatedOrder.items;
    }

    return true;
  } finally {
    await session.endSession();
  }
};

// ======================================================
// UPDATE SELLER ORDER STATUS
// ======================================================

const updateSellerOrderStatus = async (req, res) => {
  try {
    const { status } = req.body;

    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({
        message: "Invalid order ID.",
      });
    }

    const allowed = [
      "confirmed",
      "processing",
      "shipped",
      "delivered",
      "refused",
      "cancelled",
    ];

    if (!allowed.includes(status)) {
      return res.status(400).json({
        message: "Invalid order status.",
      });
    }

    const refusalNote = normalizeRefusalNote(
      status,
      req.body.refusalNote
    );

    const order = await Order.findOne({
      _id: req.params.id,
      sellerId: req.user._id,
    });

    if (!order) {
      return res.status(404).json({
        message: "Order not found.",
      });
    }

    const updated = await changeOrderStatus(
      order,
      status,
      req.user,
      refusalNote
    );

    if (!updated) {
      return res.status(400).json({
        message:
          `Cannot change order from ${order.status} to ${status}.`,
      });
    }

    return res.status(200).json({
      message:
        status === "refused"
          ? "COD order marked as refused. Customer metric updated."
          : "Order status updated.",
      order,
    });
  } catch (error) {
    console.error("Update seller order:", error);

    return res.status(error.statusCode || 500).json({
      message:
        error.message || "Unable to update order.",
    });
  }
};

// ======================================================
// GET CUSTOMER ORDERS
// ======================================================

const getCustomerOrders = async (req, res) => {
  try {
    if (req.user.role !== "customer") {
      return res.status(403).json({
        message: "Customer access only.",
      });
    }

    const orders = await Order.find({
      customerId: req.user._id,
    })
      .populate(
        "sellerId",
        "name email storeName storeSlug"
      )
      .sort({ createdAt: -1 });

    return res.status(200).json({
      count: orders.length,
      orders,
    });
  } catch (error) {
    console.error("Get customer orders:", error);

    return res.status(500).json({
      message: "Unable to retrieve orders.",
    });
  }
};

// ======================================================
// GET SINGLE CUSTOMER ORDER
// ======================================================

const getCustomerOrderById = async (req, res) => {
  try {
    if (req.user.role !== "customer") {
      return res.status(403).json({
        message: "Customer access only.",
      });
    }

    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({
        message: "Invalid order ID.",
      });
    }

    const order = await Order.findOne({
      _id: req.params.id,
      customerId: req.user._id,
    }).populate(
      "sellerId",
      "name email storeName storeSlug"
    );

    if (!order) {
      return res.status(404).json({
        message: "Order not found.",
      });
    }

    return res.status(200).json({
      order,
    });
  } catch (error) {
    console.error("Get customer order:", error);

    return res.status(500).json({
      message: "Unable to retrieve order.",
    });
  }
};

// ======================================================
// CANCEL CUSTOMER ORDER
// ======================================================

exports.cancelCustomerOrder = async (req, res) => {
  try {
    const { orderId } = req.params;

    // Validate orderId format
    if (!orderId || !/^[0-9a-fA-F]{24}$/.test(orderId)) {
      return res.status(400).json({ message: "Invalid order identifier." });
    }

    // Verify that the caller is a customer (has a user document)
    const customerId = req.user?._id;
    if (!customerId) {
      return res.status(401).json({ message: "Authentication required." });
    }

    // Find the order – it must belong to the requesting customer
    const order = await Order.findOne({
      _id: orderId,
      customerId,
    }).lean();

    if (!order) {
      return res.status(404).json({ message: "Order not found or does not belong to you." });
    }

    // Allow cancellation only for pending or confirmed COD orders
    if (order.paymentMethod !== "COD") {
      return res.status(400).json({ message: "Only COD orders can be cancelled." });
    }

    if (!["pending", "confirmed"].includes(order.status)) {
      return res.status(400).json({
        message: `Order status "${order.status}" cannot be cancelled. Only pending or confirmed orders are eligible.`,
      });
    }

    // Reuse the existing transactional changeOrderStatus logic
    const updated = await changeOrderStatus(
      order,
      "cancelled",
      req.user,
      "",
      true,
    );

    if (!updated) {
      return res.status(400).json({ message: "Cancellation failed." });
    }

    return res.status(200).json({
      message: "Order cancelled successfully.",
      order,
    });
  } catch (err) {
    console.error("[cancelCustomerOrder] error:", err);
    if (err.statusCode) {
      return res.status(err.statusCode).json({ message: err.message });
    }
    return res.status(500).json({ message: "Internal server error." });
  }
};

// ======================================================
// GET ALL ADMIN ORDERS
// ======================================================

const getAllOrders = async (req, res) => {
  try {
    const filter = {};

    if (req.query.status && req.query.status !== "all") {
      filter.status = req.query.status;
    }

    const orders = await Order.find(filter)
      .populate("customerId", "name email")
      .populate(
        "sellerId",
        "name email storeName storeSlug"
      )
      .sort({ createdAt: -1 });

    return res.status(200).json({
      count: orders.length,
      orders,
    });
  } catch (error) {
    console.error("Get all orders:", error);

    return res.status(500).json({
      message: "Unable to retrieve orders.",
    });
  }
};

// ======================================================
// GET SINGLE ADMIN ORDER
// ======================================================

const getAdminOrderById = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({
        message: "Invalid order ID.",
      });
    }

    const order = await Order.findById(
      req.params.id
    )
      .populate("customerId", "name email")
      .populate(
        "sellerId",
        "name email storeName storeSlug"
      );

    if (!order) {
      return res.status(404).json({
        message: "Order not found.",
      });
    }

    return res.status(200).json({
      order,
    });
  } catch (error) {
    console.error("Get admin order:", error);

    return res.status(500).json({
      message: "Unable to retrieve order.",
    });
  }
};

// ======================================================
// UPDATE ADMIN ORDER STATUS
// ======================================================

const updateAdminOrderStatus = async (req, res) => {
  try {
    const { status } = req.body;

    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({
        message: "Invalid order ID.",
      });
    }

    const allowed = [
      "pending",
      "confirmed",
      "processing",
      "shipped",
      "delivered",
      "refused",
      "cancelled",
    ];

    if (!allowed.includes(status)) {
      return res.status(400).json({
        message: "Invalid order status.",
      });
    }

    const refusalNote = normalizeRefusalNote(
      status,
      req.body.refusalNote
    );

    const order = await Order.findById(
      req.params.id
    );

    if (!order) {
      return res.status(404).json({
        message: "Order not found.",
      });
    }

    const updated = await changeOrderStatus(
      order,
      status,
      req.user,
      refusalNote
    );

    if (!updated) {
      return res.status(400).json({
        message:
          `Cannot change order from ${order.status} to ${status}.`,
      });
    }

    return res.status(200).json({
      message:
        status === "refused"
          ? "COD order marked as refused. Customer metric updated."
          : "Order status updated.",
      order,
    });
  } catch (error) {
    console.error("Update admin order:", error);

    return res.status(error.statusCode || 500).json({
      message:
        error.message || "Unable to update order.",
    });
  }
};

// ======================================================
// EXPORTS
// ======================================================

module.exports = {
  getSellerOrders,
  getSellerOrderById,
  updateSellerOrderStatus,

  createCustomerOrder,

  getAllOrders,
  getAdminOrderById,
  updateAdminOrderStatus,

  getCustomerOrders,
  getCustomerOrderById,
  cancelCustomerOrder,
};
