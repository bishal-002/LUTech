
import { Link, useLocation } from "react-router-dom";

import Navbar from "../../components/Navbar";
import Footer from "../../components/Footer";

function formatPrice(value) {
  return `৳${Number(value || 0).toLocaleString("en-BD", {
    maximumFractionDigits: 2,
  })}`;
}

function OrderConfirmation() {
  const location = useLocation();

  const checkoutResult = location.state?.checkoutResult;
  const orders = checkoutResult?.orders || [];

  const totalAmount = orders.reduce(
    (total, order) => total + Number(order.totalAmount || 0),
    0
  );

  const totalItems = orders.reduce(
    (total, order) =>
      total +
      (order.items || []).reduce(
        (itemTotal, item) =>
          itemTotal + Number(item.quantity || 0),
        0
      ),
    0
  );

  return (
    <div className="flex min-h-screen w-full flex-col bg-[#F4F6F4]">
      <Navbar />

      <main className="mx-auto flex w-full max-w-[1000px] flex-1 flex-col justify-center px-4 py-10 sm:px-6 lg:px-10">
        {orders.length === 0 ? (
          <div className="rounded-2xl border border-[#E5E9E5] bg-white p-7 text-center shadow-sm sm:p-10">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-[#FBECE7] text-[#B9533B]">
              <span className="text-2xl font-bold">!</span>
            </div>

            <h1 className="mt-5 text-2xl font-extrabold text-[#20332B]">
              Confirmation details unavailable
            </h1>

            <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-[#68766F]">
              We cannot display the checkout confirmation details
              in this session. If your order was placed, you can
              find it in your order history.
            </p>

            <Link
              to="/my-orders"
              className="mt-7 inline-flex rounded-lg bg-[#1A2E26] px-6 py-3 text-sm font-semibold text-white hover:bg-[#294438]"
            >
              View My Orders
            </Link>
          </div>
        ) : (
          <div className="overflow-hidden rounded-2xl border border-[#E5E9E5] bg-white shadow-sm">
            <div className="bg-[#1A2E26] px-5 py-9 text-center text-white sm:px-10 sm:py-12">
              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-white/10">
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  className="h-9 w-9 text-[#A8E1C3]"
                  aria-hidden="true"
                >
                  <path d="m5 12 4 4L19 6" />
                </svg>
              </div>

              <p className="mt-5 text-xs font-bold uppercase tracking-[0.2em] text-[#A8E1C3]">
                Order confirmed
              </p>

              <h1 className="mt-2 text-3xl font-extrabold sm:text-4xl">
                Thank you for your purchase!
              </h1>

              <p className="mx-auto mt-3 max-w-lg text-sm leading-6 text-[#D0DCD4]">
                Your Cash on Delivery order has been placed
                successfully. You can follow its progress from
                your customer account.
              </p>
            </div>

            <div className="p-5 sm:p-8">
              {/* Checkout Summary */}
              <div className="grid grid-cols-2 gap-4 rounded-xl bg-[#F4F6F4] p-4 sm:grid-cols-3 sm:p-5">
                <div>
                  <p className="text-xs text-[#89958D]">
                    Orders Created
                  </p>
                  <p className="mt-1 text-2xl font-extrabold text-[#20332B]">
                    {orders.length}
                  </p>
                </div>

                <div>
                  <p className="text-xs text-[#89958D]">
                    Total Items
                  </p>
                  <p className="mt-1 text-2xl font-extrabold text-[#20332B]">
                    {totalItems}
                  </p>
                </div>

                <div className="col-span-2 sm:col-span-1">
                  <p className="text-xs text-[#89958D]">
                    Total Amount
                  </p>
                  <p className="mt-1 text-2xl font-extrabold text-[#1A2E26]">
                    {formatPrice(totalAmount)}
                  </p>
                </div>
              </div>

              {/* Individual Seller Orders */}
              <div className="mt-7">
                <h2 className="text-lg font-bold text-[#20332B]">
                  Your Order References
                </h2>

                <p className="mt-1 text-xs leading-5 text-[#89958D]">
                  Each seller shipment has its own order reference.
                </p>

                <div className="mt-4 space-y-3">
                  {orders.map((order, index) => (
                    <div
                      key={order._id}
                      className="rounded-xl border border-[#E5E9E5] p-4"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-[10px] font-bold uppercase tracking-wider text-[#89958D]">
                            Order {index + 1}
                          </p>

                          <p className="mt-1 break-all text-sm font-bold text-[#20332B]">
                            {order._id}
                          </p>
                        </div>

                        <span className="rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-xs font-bold capitalize text-amber-800">
                          {order.status || "pending"}
                        </span>
                      </div>

                      <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-[#E5E9E5] pt-3">
                        <div>
                          <p className="text-xs text-[#89958D]">
                            Order Total
                          </p>
                          <p className="mt-1 text-base font-extrabold text-[#1A2E26]">
                            {formatPrice(order.totalAmount)}
                          </p>
                        </div>

                        <Link
                          to={`/account/orders/${order._id}`}
                          className="inline-flex items-center justify-center rounded-lg border border-[#C7D5CA] px-4 py-2.5 text-xs font-bold text-[#1A2E26] transition hover:bg-[#EBF0EB]"
                        >
                          View Order Details
                        </Link>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Payment Information */}
              <div className="mt-6 rounded-xl border border-[#E5E9E5] bg-[#F9FAF9] p-4">
                <p className="text-sm font-bold text-[#20332B]">
                  Payment Method: Cash on Delivery
                </p>

                <p className="mt-1 text-xs leading-5 text-[#68766F]">
                  Please pay the applicable order amount when
                  your parcel is delivered.
                </p>
              </div>

              {/* Actions */}
              <div className="mt-7 flex flex-col gap-3 sm:flex-row">
                <Link
                  to="/my-orders"
                  className="inline-flex flex-1 items-center justify-center rounded-lg bg-[#1A2E26] px-5 py-3 text-sm font-bold text-white transition hover:bg-[#294438]"
                >
                  View All My Orders
                </Link>

                <Link
                  to="/products"
                  className="inline-flex flex-1 items-center justify-center rounded-lg border border-[#C7D5CA] px-5 py-3 text-sm font-bold text-[#1A2E26] transition hover:bg-[#EBF0EB]"
                >
                  Continue Shopping
                </Link>
              </div>
            </div>
          </div>
        )}
      </main>

      <Footer />
    </div>
  );
}

export default OrderConfirmation;
