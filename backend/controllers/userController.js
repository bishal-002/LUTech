
const User = require("../models/User");
const Product = require("../models/Product");
const AdminProfile = require("../models/AdminProfile");
const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const nodemailer = require("nodemailer");
const crypto = require("crypto");

// ======================================================
// SAFE RESPONSE FIELDS
// ======================================================

const PUBLIC_SELLER_FIELDS = [
  "_id",
  "name",
  "email",
  "storeName",
  "storeSlug",
  "logoUrl",
  "bannerUrl",
  "tagline",
  "about",
  "sellerType",
  "specialties",
  "publicAddress",
  "supportHours",
  "supportPhone",
  "supportEmail",
  "defaults",
  "metrics",
  "createdAt",
].join(" ");

const SAFE_USER_FIELDS = [
  "_id",
  "name",
  "email",
  "role",
  "isVerified",
  "status",
  "phone",
  "isPhoneVerified",
  "avatarUrl",
  "address",
  "addresses",
  "wishlist",
  "priceAlerts",
  "ownedDevices",
  "recentlyViewed",
  "billingProfile",
  "preferences",
  "customerMetrics",
  "lastLoginAt",
  "sellerStatus",
  "verificationStatus",
  "createdAt",
  "updatedAt",
].join(" ");

const normalizeEmail = (email) =>
  typeof email === "string" ? email.trim().toLowerCase() : "";

const isValidEmail = (email) =>
  /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

const sendServerError = (res, message = "Server Error") =>
  res.status(500).json({ message });

const isPlainObject = (value) =>
  value !== null &&
  typeof value === "object" &&
  !Array.isArray(value);

const generateOTP = () =>
  crypto.randomInt(0, 1000000).toString().padStart(6, "0");

const OTP_EXPIRY_MS = 5 * 60 * 1000;
const OTP_MAX_ATTEMPTS = 5;
const OTP_RESEND_COOLDOWN_MS = 60 * 1000;
const OTP_SEND_WINDOW_MS = 60 * 60 * 1000;
const OTP_MAX_SENDS_PER_WINDOW = 5;

const createEmailTransporter = () =>
  nodemailer.createTransport({
    service: "gmail",
    auth: {
      user: process.env.EMAIL_USER,
      pass: process.env.EMAIL_PASS,
    },
  });

// ======================================================
// REGISTER USER
// ======================================================

const registerUser = async (req, res) => {
  try {
    const { name, password } = req.body;
    const email = normalizeEmail(req.body.email);
    const accountType = req.body.accountType || "customer";

    if (email.length > 254) {
      return res.status(400).json({
        message: "Email address must not exceed 254 characters.",
      });
    }

    if (
      typeof name !== "string" ||
      !name.trim() ||
      !email ||
      !password
    ) {
      return res.status(400).json({
        message: "Name, email, and password are required.",
      });
    }

    const maximumNameLength =
      accountType === "customer" ? 80 : 100;

    if (
      name.trim().length < 2 ||
      name.trim().length > maximumNameLength
    ) {
      return res.status(400).json({
        message: `Name must be between 2 and ${maximumNameLength} characters.`,
      });
    }

    if (!isValidEmail(email)) {
      return res.status(400).json({
        message: "Please provide a valid email.",
      });
    }

    if (typeof password !== "string" || password.length < 8) {
      return res.status(400).json({
        message: "Password must contain at least 8 characters.",
      });
    }

    if (!["customer", "seller"].includes(accountType)) {
      return res.status(400).json({
        message: "Invalid account type.",
      });
    }

    if (!process.env.EMAIL_USER || !process.env.EMAIL_PASS) {
      console.error("Email credentials are not configured.");

      return sendServerError(
        res,
        "Email service is not configured."
      );
    }

    const existingUser = await User.findOne({ email });

    if (existingUser) {
      return res.status(409).json({
        message: "User already exists.",
      });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const otp = generateOTP();
    const hashedOTP = await bcrypt.hash(otp, 10);
    const now = new Date();
    const otpExpires = new Date(now.getTime() + OTP_EXPIRY_MS);

    await User.create({
      name: name.trim(),
      email,
      password: hashedPassword,
      role: accountType,

      sellerStatus:
        accountType === "seller" ? "pending" : "not_applicable",

      // Registration does not mean that KYC has been submitted.
      verificationStatus: "not_submitted",

      otp: hashedOTP,
      otpExpires,
      otpAttempts: 0,
      otpLastSentAt: now,
      otpSendCount: 1,
      otpSendWindowStart: now,
      isVerified: false,
    });

    try {
      const transporter = createEmailTransporter();

      await transporter.sendMail({
        from: process.env.EMAIL_USER,
        to: email,
        subject: "LUTech Email Verification",
        text: `Your OTP is ${otp}. It will expire in 5 minutes.`,
      });
    } catch (mailError) {
      console.error("OTP email delivery failed:", mailError);

      return res.status(503).json({
        message:
          "Your account was created, but the verification email could not be sent. Please contact support.",
      });
    }

    return res.status(201).json({
      message: "Registered successfully. OTP sent to your email.",
    });
  } catch (error) {
    console.error("Register user error:", error);

    if (error.code === 11000) {
      return res.status(409).json({
        message: "Email is already registered.",
      });
    }

    if (error.name === "ValidationError") {
      return res.status(400).json({
        message: error.message,
      });
    }

    return sendServerError(res);
  }
};

// ======================================================
// LOGIN USER
// ======================================================

const loginUser = async (req, res) => {
  try {
    const email = normalizeEmail(req.body.email);
    const { password } = req.body;

    if (email.length > 254) {
      return res.status(400).json({
        message: "Email address must not exceed 254 characters.",
      });
    }

    if (!email || !password) {
      return res.status(400).json({
        message: "Email and password are required.",
      });
    }

    if (!isValidEmail(email)) {
      return res.status(400).json({
        message: "Please provide a valid email.",
      });
    }

    // Password is select:false in the User model.
    const user = await User.findOne({ email }).select("+password");

    if (!user) {
      return res.status(401).json({
        message: "Invalid email or password.",
      });
    }

    if (!user.isVerified) {
      return res.status(403).json({
        message: "Please verify your email first.",
      });
    }

    const passwordMatches = await bcrypt.compare(
      password,
      user.password
    );

    if (!passwordMatches) {
      return res.status(401).json({
        message: "Invalid email or password.",
      });
    }

    if (!process.env.JWT_SECRET) {
      console.error("JWT_SECRET is not configured.");

      return sendServerError(
        res,
        "Authentication service is not configured."
      );
    }

    // ==================================================
    // USER ACCOUNT STATUS
    // ==================================================

    if (user.status && user.status !== "active") {
      return res.status(403).json({
        message:
          user.status === "deactivated"
            ? "This account has been deactivated."
            : "Your account has been suspended.",
      });
    }

    if (
      user.sellerStatus === "suspended" ||
      user.verificationStatus === "suspended"
    ) {
      return res.status(403).json({
        message: "Your account has been suspended.",
      });
    }

    // ==================================================
    // ADMIN LOGIN SECURITY
    // ==================================================

    let adminProfile = null;

    if (user.role === "admin") {
      adminProfile = await AdminProfile.findOne({
        userId: user._id,
      })
        .select(
          "_id adminRole permissions department status security.twoFactorEnabled security.twoFactorMethod"
        )
        .lean();

      // Admin accounts must have an associated AdminProfile.
      if (!adminProfile) {
        return res.status(403).json({
          message:
            "Administrator profile is not configured. Please contact the Super Admin.",
          code: "ADMIN_PROFILE_MISSING",
        });
      }

      // Prevent suspended or revoked administrators from logging in.
      if (adminProfile.status !== "active") {
        return res.status(403).json({
          message:
            adminProfile.status === "revoked"
              ? "Your administrator access has been revoked."
              : "Your administrator account is suspended.",
          code:
            adminProfile.status === "revoked"
              ? "ADMIN_ACCESS_REVOKED"
              : "ADMIN_ACCOUNT_SUSPENDED",
        });
      }
    }

    // ==================================================
    // RECORD SUCCESSFUL LOGIN
    // ==================================================

    const lastLoginAt = new Date();

    await User.updateOne(
      { _id: user._id },
      {
        $set: {
          lastLoginAt,
        },
      }
    );

    // Record administrator login metadata separately.
    // Do not trust arbitrary X-Forwarded-For headers here.
    if (user.role === "admin" && adminProfile) {
      const loginIp =
        req.ip || req.socket?.remoteAddress || "";

      const userAgent =
        typeof req.get === "function"
          ? (req.get("user-agent") || "").slice(0, 500)
          : "";

      await AdminProfile.updateOne(
        { userId: user._id },
        {
          $set: {
            "security.lastLoginIp": loginIp,
            "security.lastUserAgent": userAgent,
          },
        }
      );
    }

    // ==================================================
    // GENERATE JWT
    // ==================================================

    const token = jwt.sign(
      { userId: user._id.toString() },
      process.env.JWT_SECRET,
      { expiresIn: "1d" }
    );

    return res.status(200).json({
      message: "Login successful.",
      token,
      user: {
        _id: user._id,
        name: user.name,
        email: user.email,
        role: user.role || "customer",
        sellerStatus: user.sellerStatus || "not_applicable",
        verificationStatus:
          user.verificationStatus || "not_submitted",
        isVerified: user.isVerified,

        ...(adminProfile && {
          adminProfileId: adminProfile._id,
          adminRole: adminProfile.adminRole,
          permissions: adminProfile.permissions || [],
          department: adminProfile.department || null,
          adminStatus: adminProfile.status,
        }),
      },
    });
  } catch (error) {
    console.error("Login user error:", error);
    return sendServerError(res);
  }
};

// ======================================================
// VERIFY OTP
// ======================================================

const verifyOTP = async (req, res) => {
  try {
    const email = normalizeEmail(req.body.email);

    const otp =
      typeof req.body.otp === "string"
        ? req.body.otp.trim()
        : "";

    if (!email || !isValidEmail(email) || !/^\d{6}$/.test(otp)) {
      return res.status(400).json({
        message: "A valid email and six-digit OTP are required.",
      });
    }

    const user = await User.findOne({ email }).select(
      "+otp +otpExpires +otpAttempts"
    );

    if (!user) {
      return res.status(404).json({
        message: "User not found.",
      });
    }

    if (user.isVerified) {
      return res.status(400).json({
        message: "Account already verified.",
      });
    }

    if (!user.otp || !user.otpExpires) {
      return res.status(400).json({
        message: "No active OTP. Please request a new OTP.",
      });
    }

    if (user.otpExpires.getTime() <= Date.now()) {
      user.otp = undefined;
      user.otpExpires = undefined;

      await user.save();

      return res.status(400).json({
        message: "OTP expired. Please request a new OTP.",
      });
    }

    if (user.otpAttempts >= OTP_MAX_ATTEMPTS) {
      return res.status(429).json({
        message: "Too many incorrect attempts. Request a new OTP.",
      });
    }

    // Older accounts may still have a plain-text OTP.
    // They must request a newly hashed OTP.
    if (!/^\$2[aby]\$/.test(user.otp)) {
      return res.status(400).json({
        message: "Please request a new OTP.",
      });
    }

    const otpMatches = await bcrypt.compare(otp, user.otp);

    if (!otpMatches) {
      user.otpAttempts += 1;

      const attemptsRemaining =
        OTP_MAX_ATTEMPTS - user.otpAttempts;

      if (attemptsRemaining === 0) {
        user.otp = undefined;
        user.otpExpires = undefined;
      }

      await user.save();

      if (attemptsRemaining === 0) {
        return res.status(429).json({
          message: "Too many incorrect attempts. Request a new OTP.",
        });
      }

      return res.status(400).json({
        message: `Invalid OTP. ${attemptsRemaining} attempts remaining.`,
      });
    }

    // Successful verification
    user.isVerified = true;
    user.otp = undefined;
    user.otpExpires = undefined;
    user.otpAttempts = 0;

    await user.save();

    return res.status(200).json({
      message: "Email verified successfully.",
    });
  } catch (error) {
    console.error("Verify OTP error:", error);
    return sendServerError(res);
  }
};

// ======================================================
// RESEND OTP
// ======================================================

const resendOTP = async (req, res) => {
  try {
    const email = normalizeEmail(req.body.email);

    if (!email || !isValidEmail(email)) {
      return res.status(400).json({
        message: "Please provide a valid email.",
      });
    }

    if (!process.env.EMAIL_USER || !process.env.EMAIL_PASS) {
      return sendServerError(
        res,
        "Email service is not configured."
      );
    }

    const genericMessage =
      "If an unverified account exists, a new verification OTP will be sent.";

    const user = await User.findOne({ email }).select(
      "+otpLastSentAt +otpSendCount +otpSendWindowStart"
    );

    if (!user || user.isVerified) {
      return res.status(200).json({
        message: genericMessage,
      });
    }

    const now = new Date();

    let windowStart = user.otpSendWindowStart;
    let sendCount = user.otpSendCount || 0;

    // Reset the sending limit after one hour.
    if (
      !windowStart ||
      now.getTime() - windowStart.getTime() >= OTP_SEND_WINDOW_MS
    ) {
      windowStart = now;
      sendCount = 0;
    }

    // Enforce 60-second resend cooldown.
    const cooldownActive =
      user.otpLastSentAt &&
      now.getTime() - user.otpLastSentAt.getTime() <
      OTP_RESEND_COOLDOWN_MS;

    // Maximum 5 OTP emails per hour.
    if (cooldownActive || sendCount >= OTP_MAX_SENDS_PER_WINDOW) {
      return res.status(200).json({
        message: genericMessage,
      });
    }

    const otp = generateOTP();
    const hashedOTP = await bcrypt.hash(otp, 10);

    user.otp = hashedOTP;
    user.otpExpires = new Date(now.getTime() + OTP_EXPIRY_MS);
    user.otpAttempts = 0;
    user.otpLastSentAt = now;
    user.otpSendCount = sendCount + 1;
    user.otpSendWindowStart = windowStart;

    await user.save();

    try {
      const transporter = createEmailTransporter();

      await transporter.sendMail({
        from: process.env.EMAIL_USER,
        to: email,
        subject: "LUTech Email Verification",
        text: `Your new OTP is ${otp}. It will expire in 5 minutes.`,
      });
      console.info("[OTP] Resend email accepted by SMTP transport.");
    } catch (mailError) {
      console.error("Resend OTP email failed:", mailError);

      return res.status(503).json({
        message:
          "Unable to send verification email. Please try again later.",
      });
    }

    return res.status(200).json({
      message: genericMessage,
    });
  } catch (error) {
    console.error("Resend OTP error:", error);
    return sendServerError(res);
  }
};

// ======================================================
// CUSTOMER PROFILE HELPERS
// ======================================================

const isValidBdPhone = (phone) =>
  /^(?:\+8801|01)[3-9]\d{8}$/.test(phone);

const normalizeBdPhone = (phone) => {
  const value = String(phone || "").replace(/[\s-]/g, "");

  if (value.startsWith("01")) {
    return `+880${value.slice(1)}`;
  }

  return value;
};

const isHttpUrlOrEmpty = (value) => {
  if (value === "") return true;

  try {
    const parsed = new URL(value);
    return ["http:", "https:"].includes(parsed.protocol);
  } catch {
    return false;
  }
};

// ======================================================
// GET USER PROFILE
// ======================================================

const getUserProfile = async (req, res) => {
  try {
    const user = await User.findById(req.user._id)
      .select(SAFE_USER_FIELDS);

    if (!user) {
      return res.status(404).json({
        message: "User not found.",
      });
    }

    return res.status(200).json({ user });
  } catch (error) {
    console.error("Get user profile error:", error);
    return sendServerError(res);
  }
};

// ======================================================
// UPDATE USER PROFILE
// ======================================================

const updateUserProfile = async (req, res) => {
  try {
    const user = await User.findById(req.user._id);

    if (!user) {
      return res.status(404).json({
        message: "User not found.",
      });
    }

    const name = req.body.name ?? req.body.fullName;

    const {
      address,
      phone,
      avatarUrl,
      addresses,
      billingProfile,
      preferences,
      ownedDevices,
    } = req.body;

    if (name !== undefined) {
      const maximumNameLength =
        user.role === "customer" ? 80 : 100;

      if (
        typeof name !== "string" ||
        name.trim().length < 2 ||
        name.trim().length > maximumNameLength
      ) {
        return res.status(400).json({
          message: `Full name must be between 2 and ${maximumNameLength} characters.`,
        });
      }

      user.name = name.trim();
    }

    if (address !== undefined) {
      if (
        typeof address !== "string" ||
        address.trim().length > 500
      ) {
        return res.status(400).json({
          message: "Address must be valid text up to 500 characters.",
        });
      }

      user.address = address.trim();
    }

    const hasCustomerFields = [
      phone,
      avatarUrl,
      addresses,
      billingProfile,
      preferences,
      ownedDevices,
    ].some((value) => value !== undefined);

    if (hasCustomerFields && user.role !== "customer") {
      return res.status(403).json({
        message:
          "Customer account fields can only be changed by customer accounts.",
      });
    }

    if (phone !== undefined) {
      if (typeof phone !== "string") {
        return res.status(400).json({
          message: "Phone number must be text.",
        });
      }

      const normalizedPhone = normalizeBdPhone(phone);

      if (normalizedPhone && !isValidBdPhone(normalizedPhone)) {
        return res.status(400).json({
          message:
            "Enter a valid Bangladesh phone number, such as +8801XXXXXXXXX.",
        });
      }

      if (normalizedPhone) {
        const duplicate = await User.findOne({
          phone: normalizedPhone,
          _id: { $ne: user._id },
        }).select("_id");

        if (duplicate) {
          return res.status(409).json({
            message: "This phone number is already registered.",
          });
        }

        if (user.phone !== normalizedPhone) {
          user.isPhoneVerified = false;
        }

        user.phone = normalizedPhone;
      } else {
        user.phone = undefined;
        user.isPhoneVerified = false;
      }
    }

    if (avatarUrl !== undefined) {
      if (
        typeof avatarUrl !== "string" ||
        avatarUrl.trim().length > 2048 ||
        !isHttpUrlOrEmpty(avatarUrl.trim())
      ) {
        return res.status(400).json({
          message: "Avatar must be a valid HTTP or HTTPS URL.",
        });
      }

      user.avatarUrl = avatarUrl.trim();
    }

    if (addresses !== undefined) {
      if (!Array.isArray(addresses) || addresses.length > 5) {
        return res.status(400).json({
          message: "You can save a maximum of 5 addresses.",
        });
      }

      const allowedLabels = [
        "Home",
        "Office",
        "Campus / Hostel",
        "Other",
      ];

      const normalizedAddresses = [];

      for (const item of addresses) {
        if (
          !isPlainObject(item) ||
          !allowedLabels.includes(item.label || "Home")
        ) {
          return res.status(400).json({
            message:
              "Each address must be a valid address object with a supported label.",
          });
        }

        const textFields = [
          "recipientName",
          "recipientPhone",
          "division",
          "district",
          "area",
          "streetAddress",
          "postalCode",
        ];

        if (
          textFields.some(
            (field) =>
              item[field] !== undefined &&
              (
                typeof item[field] !== "string" ||
                item[field].length >
                (field === "streetAddress" ? 200 : 120)
              )
          )
        ) {
          return res.status(400).json({
            message:
              "One or more address fields are invalid or too long.",
          });
        }

        normalizedAddresses.push({
          ...(item._id && mongoose.isValidObjectId(item._id)
            ? { _id: item._id }
            : {}),
          label: item.label || "Home",
          recipientName: (item.recipientName || "").trim(),
          recipientPhone: normalizeBdPhone(
            item.recipientPhone || ""
          ),
          division: (item.division || "").trim(),
          district: (item.district || "").trim(),
          area: (item.area || "").trim(),
          streetAddress: (item.streetAddress || "").trim(),
          postalCode: (item.postalCode || "").trim(),
          isDefaultShipping: Boolean(item.isDefaultShipping),
          isDefaultBilling: Boolean(item.isDefaultBilling),
        });

        const normalized =
          normalizedAddresses[normalizedAddresses.length - 1];

        if (
          normalized.recipientPhone &&
          !isValidBdPhone(normalized.recipientPhone)
        ) {
          return res.status(400).json({
            message:
              "An address contains an invalid Bangladesh phone number.",
          });
        }
      }

      if (
        normalizedAddresses.filter(
          (item) => item.isDefaultShipping
        ).length > 1 ||
        normalizedAddresses.filter(
          (item) => item.isDefaultBilling
        ).length > 1
      ) {
        return res.status(400).json({
          message:
            "Only one default shipping and one default billing address are allowed.",
        });
      }

      user.addresses = normalizedAddresses;

      const defaultAddress =
        normalizedAddresses.find(
          (item) => item.isDefaultShipping
        ) || normalizedAddresses[0];

      if (defaultAddress) {
        user.address = [
          defaultAddress.streetAddress,
          defaultAddress.area,
          defaultAddress.district,
          defaultAddress.division,
          defaultAddress.postalCode,
        ]
          .filter(Boolean)
          .join(", ");
      } else {
        user.address = "";
      }
    }

    if (billingProfile !== undefined) {
      if (!isPlainObject(billingProfile)) {
        return res.status(400).json({
          message: "Billing profile must be an object.",
        });
      }

      const companyName =
        billingProfile.companyName ??
        user.billingProfile?.companyName ??
        "";

      const binNumber =
        billingProfile.binNumber ??
        user.billingProfile?.binNumber ??
        "";

      if (
        typeof companyName !== "string" ||
        companyName.trim().length > 120 ||
        typeof binNumber !== "string" ||
        binNumber.trim().length > 30
      ) {
        return res.status(400).json({
          message: "Billing company name or BIN number is invalid.",
        });
      }

      user.billingProfile = {
        companyName: companyName.trim(),
        binNumber: binNumber.trim(),
      };
    }

    if (preferences !== undefined) {
      if (!isPlainObject(preferences)) {
        return res.status(400).json({
          message: "Preferences must be an object.",
        });
      }

      const allowed = [
        "orderUpdatesSms",
        "priceDropEmails",
        "warrantyExpiryReminders",
      ];

      const nextPreferences =
        user.preferences?.toObject?.() ||
        user.preferences?.toJSON?.() ||
        {};

      for (const key of allowed) {
        if (
          Object.prototype.hasOwnProperty.call(
            preferences,
            key
          )
        ) {
          if (typeof preferences[key] !== "boolean") {
            return res.status(400).json({
              message: `Preference "${key}" must be true or false.`,
            });
          }

          nextPreferences[key] = preferences[key];
        }
      }

      if (
        !allowed.some((key) =>
          Object.prototype.hasOwnProperty.call(
            preferences,
            key
          )
        )
      ) {
        return res.status(400).json({
          message:
            "No supported preference fields were supplied.",
        });
      }

      user.preferences = nextPreferences;
    }

    if (ownedDevices !== undefined) {
      if (
        !Array.isArray(ownedDevices) ||
        ownedDevices.length > 20 ||
        ownedDevices.some(
          (device) =>
            !isPlainObject(device) ||
            ["brand", "model", "category"].some(
              (key) =>
                device[key] !== undefined &&
                (
                  typeof device[key] !== "string" ||
                  device[key].trim().length > 100
                )
            )
        )
      ) {
        return res.status(400).json({
          message: "Provide up to 20 valid owned-device entries.",
        });
      }

      user.ownedDevices = ownedDevices.map((device) => ({
        brand: (device.brand || "").trim(),
        model: (device.model || "").trim(),
        category: (device.category || "").trim(),
      }));
    }

    await user.save();

    const updatedUser = await User.findById(user._id)
      .select(SAFE_USER_FIELDS);

    return res.status(200).json({
      message: "Profile updated successfully.",
      user: updatedUser,
    });
  } catch (error) {
    console.error("Update user profile error:", error);

    if (error.code === 11000) {
      return res.status(409).json({
        message: "This phone number is already registered.",
      });
    }

    if (error.name === "ValidationError") {
      return res.status(400).json({
        message: error.message,
      });
    }

    return sendServerError(res);
  }
};

// ======================================================
// CUSTOMER WISHLIST, PRICE ALERTS AND RECENTLY VIEWED
// ======================================================

const addToWishlist = async (req, res) => {
  try {
    if (req.user.role !== "customer") {
      return res.status(403).json({
        message: "Customer access only.",
      });
    }

    const { productId, variantSku = "" } = req.body;

    if (!mongoose.isValidObjectId(productId)) {
      return res.status(400).json({
        message: "A valid product ID is required.",
      });
    }

    if (
      typeof variantSku !== "string" ||
      variantSku.length > 80
    ) {
      return res.status(400).json({
        message: "Invalid variant SKU.",
      });
    }

    if (!(await Product.exists({ _id: productId }))) {
      return res.status(404).json({
        message: "Product not found.",
      });
    }

    const user = await User.findById(req.user._id);

    const exists = user.wishlist.some(
      (item) =>
        item.productId.toString() === productId &&
        item.variantSku === variantSku.trim().toUpperCase()
    );

    if (!exists) {
      user.wishlist.push({
        productId,
        variantSku: variantSku.trim().toUpperCase(),
      });
    }

    await user.save();

    return res.status(200).json({
      message: "Wishlist updated.",
      wishlist: user.wishlist,
    });
  } catch (error) {
    console.error("Add wishlist item error:", error);
    return sendServerError(res);
  }
};

const removeFromWishlist = async (req, res) => {
  try {
    if (req.user.role !== "customer") {
      return res.status(403).json({
        message: "Customer access only.",
      });
    }

    if (!mongoose.isValidObjectId(req.params.productId)) {
      return res.status(400).json({
        message: "Invalid product ID.",
      });
    }

    const user = await User.findById(req.user._id);

    user.wishlist = user.wishlist.filter(
      (item) =>
        item.productId.toString() !== req.params.productId
    );

    await user.save();

    return res.status(200).json({
      message: "Wishlist item removed.",
      wishlist: user.wishlist,
    });
  } catch (error) {
    console.error("Remove wishlist item error:", error);
    return sendServerError(res);
  }
};

const addPriceAlert = async (req, res) => {
  try {
    if (req.user.role !== "customer") {
      return res.status(403).json({
        message: "Customer access only.",
      });
    }

    const {
      productId,
      variantSku = "",
      targetPrice,
      notifyOnRestock = true,
    } = req.body;

    const price = Number(targetPrice);

    if (
      targetPrice === undefined ||
      targetPrice === null ||
      targetPrice === "" ||
      !mongoose.isValidObjectId(productId) ||
      !Number.isFinite(price) ||
      price < 0 ||
      typeof variantSku !== "string" ||
      variantSku.length > 80 ||
      typeof notifyOnRestock !== "boolean"
    ) {
      return res.status(400).json({
        message:
          "Provide a valid product, variant SKU, target price and restock preference.",
      });
    }

    if (!(await Product.exists({ _id: productId }))) {
      return res.status(404).json({
        message: "Product not found.",
      });
    }

    const user = await User.findById(req.user._id);
    const sku = variantSku.trim().toUpperCase();

    const existing = user.priceAlerts.find(
      (item) =>
        item.productId.toString() === productId &&
        item.variantSku === sku
    );

    if (user.priceAlerts.length >= 20 && !existing) {
      return res.status(400).json({
        message: "You can save a maximum of 20 price alerts.",
      });
    }

    if (existing) {
      existing.targetPrice = price;
      existing.notifyOnRestock = notifyOnRestock;
    } else {
      user.priceAlerts.push({
        productId,
        variantSku: sku,
        targetPrice: price,
        notifyOnRestock,
      });
    }

    await user.save();

    return res.status(200).json({
      message: "Price alert saved.",
      priceAlerts: user.priceAlerts,
    });
  } catch (error) {
    console.error("Save price alert error:", error);
    return sendServerError(res);
  }
};

const removePriceAlert = async (req, res) => {
  try {
    if (req.user.role !== "customer") {
      return res.status(403).json({
        message: "Customer access only.",
      });
    }

    if (!mongoose.isValidObjectId(req.params.productId)) {
      return res.status(400).json({
        message: "Invalid product ID.",
      });
    }

    const user = await User.findById(req.user._id);

    user.priceAlerts = user.priceAlerts.filter(
      (item) =>
        item.productId.toString() !== req.params.productId
    );

    await user.save();

    return res.status(200).json({
      message: "Price alert removed.",
      priceAlerts: user.priceAlerts,
    });
  } catch (error) {
    console.error("Remove price alert error:", error);
    return sendServerError(res);
  }
};

const addRecentlyViewed = async (req, res) => {
  try {
    if (req.user.role !== "customer") {
      return res.status(403).json({
        message: "Customer access only.",
      });
    }

    const { productId } = req.body;

    if (!mongoose.isValidObjectId(productId)) {
      return res.status(400).json({
        message: "A valid product ID is required.",
      });
    }

    if (!(await Product.exists({ _id: productId }))) {
      return res.status(404).json({
        message: "Product not found.",
      });
    }

    const user = await User.findById(req.user._id);

    user.recentlyViewed = user.recentlyViewed.filter(
      (id) => id.toString() !== productId
    );

    user.recentlyViewed.push(productId);
    user.recentlyViewed = user.recentlyViewed.slice(-12);

    await user.save();

    return res.status(200).json({
      message: "Recently viewed list updated.",
      recentlyViewed: user.recentlyViewed,
    });
  } catch (error) {
    console.error("Recently viewed update error:", error);
    return sendServerError(res);
  }
};

// ======================================================
// DELETE USER PROFILE
// ======================================================

const deleteUserProfile = async (req, res) => {
  try {
    const user = await User.findById(req.user._id);

    if (!user) {
      return res.status(404).json({
        message: "User not found.",
      });
    }

    // Deactivate instead of permanently deleting the account.
    user.status = "deactivated";

    await user.save();

    return res.status(200).json({
      message: "Account deactivated successfully.",
    });
  } catch (error) {
    console.error("Delete user profile error:", error);
    return sendServerError(res);
  }
};

// ======================================================
// GET SELLER PROFILE
// ======================================================

const getSellerProfile = async (req, res) => {
  try {
    const seller = await User.findOne({
      _id: req.user._id,
      role: "seller",
      sellerStatus: "approved",
      isVerified: true,
    }).select(PUBLIC_SELLER_FIELDS);

    if (!seller) {
      return res.status(404).json({
        message: "Seller profile not found.",
      });
    }

    return res.status(200).json({
      message: "Seller profile retrieved successfully.",
      seller,
    });
  } catch (error) {
    console.error("Get seller profile error:", error);

    return sendServerError(
      res,
      "Failed to retrieve seller profile."
    );
  }
};

// ======================================================
// UPDATE SELLER PROFILE
// ======================================================

const updateSellerProfile = async (req, res) => {
  try {
    const seller = await User.findOne({
      _id: req.user._id,
      role: "seller",
      sellerStatus: "approved",
      isVerified: true,
    });

    if (!seller) {
      return res.status(404).json({
        message: "Seller profile not found.",
      });
    }

    // Only these fields can be changed by the seller.
    // Admin-controlled and private fields are excluded.
    const allowedFields = [
      "storeName",
      "logoUrl",
      "bannerUrl",
      "tagline",
      "about",
      "specialties",
      "publicAddress",
      "supportHours",
      "supportPhone",
      "supportEmail",
      "defaults",
    ];

    const updates = {};

    for (const field of allowedFields) {
      if (
        Object.prototype.hasOwnProperty.call(req.body, field)
      ) {
        updates[field] = req.body[field];
      }
    }

    if (Object.keys(updates).length === 0) {
      return res.status(400).json({
        message: "No valid profile fields provided.",
      });
    }

    // Store name validation.
    if (updates.storeName !== undefined) {
      if (
        typeof updates.storeName !== "string" ||
        updates.storeName.trim().length < 3 ||
        updates.storeName.trim().length > 50
      ) {
        return res.status(400).json({
          message: "Store name must be between 3 and 50 characters.",
        });
      }

      updates.storeName = updates.storeName.trim();
    }

    // Image URL validation.
    for (const field of ["logoUrl", "bannerUrl"]) {
      if (updates[field] !== undefined) {
        if (
          typeof updates[field] !== "string" ||
          !updates[field].trim()
        ) {
          return res.status(400).json({
            message: `${field} must be a valid URL.`,
          });
        }

        try {
          const parsedUrl = new URL(updates[field].trim());

          if (!["http:", "https:"].includes(parsedUrl.protocol)) {
            throw new Error("Invalid protocol");
          }

          updates[field] = parsedUrl.toString();
        } catch {
          return res.status(400).json({
            message: `${field} must be a valid HTTP or HTTPS URL.`,
          });
        }
      }
    }

    // Tagline validation.
    if (updates.tagline !== undefined) {
      if (
        typeof updates.tagline !== "string" ||
        updates.tagline.trim().length > 100
      ) {
        return res.status(400).json({
          message: "Tagline cannot exceed 100 characters.",
        });
      }

      updates.tagline = updates.tagline.trim();
    }

    // About/description validation.
    if (updates.about !== undefined) {
      if (
        typeof updates.about !== "string" ||
        updates.about.trim().length < 50 ||
        updates.about.trim().length > 1000
      ) {
        return res.status(400).json({
          message:
            "Store description must be between 50 and 1000 characters.",
        });
      }

      updates.about = updates.about.trim();
    }

    // Specialties validation.
    if (updates.specialties !== undefined) {
      if (
        !Array.isArray(updates.specialties) ||
        updates.specialties.length < 1 ||
        updates.specialties.length > 5 ||
        updates.specialties.some(
          (item) =>
            typeof item !== "string" ||
            !item.trim() ||
            item.trim().length > 50
        )
      ) {
        return res.status(400).json({
          message: "Provide between 1 and 5 valid specialties.",
        });
      }

      updates.specialties = [
        ...new Set(
          updates.specialties.map((item) => item.trim())
        ),
      ];

      if (updates.specialties.length < 1) {
        return res.status(400).json({
          message: "At least one specialty is required.",
        });
      }
    }

    // Support phone validation.
    if (updates.supportPhone !== undefined) {
      if (
        typeof updates.supportPhone !== "string" ||
        !updates.supportPhone.trim() ||
        updates.supportPhone.trim().length > 30
      ) {
        return res.status(400).json({
          message: "A valid support phone number is required.",
        });
      }

      updates.supportPhone = updates.supportPhone.trim();
    }

    // Support email validation.
    if (updates.supportEmail !== undefined) {
      if (
        typeof updates.supportEmail !== "string" ||
        (
          updates.supportEmail.trim() &&
          !isValidEmail(updates.supportEmail.trim())
        )
      ) {
        return res.status(400).json({
          message: "Please provide a valid support email.",
        });
      }

      updates.supportEmail =
        updates.supportEmail.trim().toLowerCase();
    }

    // Public address validation.
    if (updates.publicAddress !== undefined) {
      if (
        typeof updates.publicAddress !== "string" &&
        !isPlainObject(updates.publicAddress)
      ) {
        return res.status(400).json({
          message: "Public address must be text or an address object.",
        });
      }
    }

    // Support hours validation.
    if (updates.supportHours !== undefined) {
      if (
        typeof updates.supportHours !== "string" &&
        !isPlainObject(updates.supportHours)
      ) {
        return res.status(400).json({
          message: "Support hours must be text or an object.",
        });
      }
    }

    // Store defaults validation.
    if (updates.defaults !== undefined) {
      if (!isPlainObject(updates.defaults)) {
        return res.status(400).json({
          message: "Store defaults must be an object.",
        });
      }

      const allowedDefaults = [
        "dispatchTime",
        "returnPolicy",
        "warrantyPolicy",
        "vacationMode",
      ];

      const safeDefaults = {};

      for (const field of allowedDefaults) {
        if (
          Object.prototype.hasOwnProperty.call(
            updates.defaults,
            field
          )
        ) {
          safeDefaults[field] = updates.defaults[field];
        }
      }

      if (Object.keys(safeDefaults).length === 0) {
        return res.status(400).json({
          message: "No valid store default fields provided.",
        });
      }

      updates.defaults = {
        ...(seller.defaults?.toObject?.() || seller.defaults || {}),
        ...safeDefaults,
      };
    }

    // Apply the validated updates.
    Object.assign(seller, updates);

    // Maintain compatibility with older frontend fields.
    if (updates.about !== undefined) {
      seller.storeDescription = updates.about;
    }

    if (updates.supportPhone !== undefined) {
      seller.storePhone = updates.supportPhone;
    }

    if (updates.publicAddress !== undefined) {
      seller.storeAddress =
        typeof updates.publicAddress === "string"
          ? updates.publicAddress
          : JSON.stringify(updates.publicAddress);
    }

    await seller.save();

    const updatedSeller = await User.findById(seller._id)
      .select(PUBLIC_SELLER_FIELDS);

    return res.status(200).json({
      message: "Store profile updated successfully.",
      seller: updatedSeller,
    });
  } catch (error) {
    console.error("Update seller profile error:", error);

    if (error.code === 11000) {
      return res.status(409).json({
        message: "This store name or slug is already in use.",
      });
    }

    if (error.name === "ValidationError") {
      return res.status(400).json({
        message: error.message,
      });
    }

    return sendServerError(
      res,
      "Failed to update seller profile."
    );
  }
};

// ======================================================
// APPLY TO BECOME A SELLER
// ======================================================

const applyToBecomeSeller = async (req, res) => {
  try {
    const {
      storeName,
      storeDescription,
      storePhone,
      storeAddress,
      reason,
    } = req.body;

    if (
      typeof storeName !== "string" ||
      !storeName.trim() ||
      typeof storePhone !== "string" ||
      !storePhone.trim() ||
      typeof storeAddress !== "string" ||
      !storeAddress.trim() ||
      typeof reason !== "string" ||
      !reason.trim()
    ) {
      return res.status(400).json({
        message:
          "Store name, phone, address, and application reason are required.",
      });
    }

    if (
      storeName.trim().length < 3 ||
      storeName.trim().length > 50
    ) {
      return res.status(400).json({
        message: "Store name must be between 3 and 50 characters.",
      });
    }

    if (storePhone.trim().length > 25) {
      return res.status(400).json({
        message: "Store phone must not exceed 25 characters.",
      });
    }

    if (storeAddress.trim().length > 500) {
      return res.status(400).json({
        message: "Store address must not exceed 500 characters.",
      });
    }

    if (
      storeDescription !== undefined &&
      (
        typeof storeDescription !== "string" ||
        storeDescription.trim().length > 1000
      )
    ) {
      return res.status(400).json({
        message: "Store description must be valid text.",
      });
    }

    const user = await User.findById(req.user._id);

    if (!user) {
      return res.status(404).json({
        message: "User not found.",
      });
    }

    if (user.role !== "customer") {
      return res.status(403).json({
        message: "Only customer accounts can apply to become sellers.",
      });
    }

    if (!user.isVerified) {
      return res.status(403).json({
        message: "Please verify your email before applying.",
      });
    }

    if (user.sellerStatus === "pending") {
      return res.status(409).json({
        message: "You already have a pending seller application.",
      });
    }

    if (user.sellerStatus === "approved") {
      return res.status(409).json({
        message: "Your account is already approved as a seller.",
      });
    }

    if (user.sellerStatus === "suspended") {
      return res.status(403).json({
        message: "Your seller account is suspended.",
      });
    }

    user.storeName = storeName.trim();
    user.storeDescription = storeDescription
      ? storeDescription.trim()
      : "";
    user.storePhone = storePhone.trim();
    user.storeAddress = storeAddress.trim();

    // The seller application is recorded, but KYC review
    // must not begin until the applicant submits their KYC.
    user.sellerStatus = "pending";
    user.verificationStatus = "not_submitted";

    // Clear the previous decision when a rejected applicant
    // submits a new seller application.
    user.adminReviewNote = "";

    user.sellerApplication = {
      reason: reason.trim(),
      submittedAt: new Date(),
      reviewedAt: null,
      reviewNote: "",
    };

    await user.save();

    return res.status(201).json({
      message:
        "Seller application received. Complete your KYC submission before admin review can begin.",
      sellerStatus: user.sellerStatus,
      verificationStatus: user.verificationStatus,
    });
  } catch (error) {
    console.error("Seller application error:", error);

    if (error.code === 11000) {
      return res.status(409).json({
        message: "This store name or slug is already in use.",
      });
    }

    if (error.name === "ValidationError") {
      return res.status(400).json({
        message: error.message,
      });
    }

    return sendServerError(
      res,
      "Failed to submit seller application."
    );
  }
};

// ======================================================
// GET SELLER APPLICATION STATUS

const getSellerApplicationStatus = async (req, res) => {
  try {
    const user = await User.findById(req.user._id)
      .select(
        [
          "role",
          "sellerStatus",
          "verificationStatus",
          "storeName",
          "storeDescription",
          "storePhone",
          "storeAddress",
          "sellerApplication.reason",
          "sellerApplication.submittedAt",
          "sellerApplication.reviewedAt",
        ].join(" ")
      )
      .select("+sellerApplication.reviewNote")
      .lean();

    if (!user) {
      return res.status(404).json({
        message: "User not found.",
      });
    }

    const sellerApplication = user.sellerApplication || null;

    return res.status(200).json({
      role: user.role,
      sellerStatus: user.sellerStatus || "not_applicable",
      verificationStatus:
        user.verificationStatus || "not_submitted",

      application: sellerApplication
        ? {
          reason: sellerApplication.reason || "",
          submittedAt: sellerApplication.submittedAt || null,
          reviewedAt: sellerApplication.reviewedAt || null,
          reviewNote: sellerApplication.reviewNote || "",
        }
        : null,

      store: {
        storeName: user.storeName || "",
        storeDescription: user.storeDescription || "",
        storePhone: user.storePhone || "",
        storeAddress: user.storeAddress || "",
      },
    });
  } catch (error) {
    console.error(
      "Get seller application status error:",
      error
    );

    return sendServerError(
      res,
      "Failed to retrieve application status."
    );
  }
};


// ======================================================
// EXPORT CONTROLLERS
// ======================================================

module.exports = {
  registerUser,
  loginUser,
  getUserProfile,
  updateUserProfile,
  deleteUserProfile,
  addToWishlist,
  removeFromWishlist,
  addPriceAlert,
  removePriceAlert,
  addRecentlyViewed,
  verifyOTP,
  resendOTP,
  getSellerProfile,
  updateSellerProfile,
  applyToBecomeSeller,
  getSellerApplicationStatus,
};
