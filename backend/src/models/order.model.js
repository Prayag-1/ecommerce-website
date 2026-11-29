const mongoose = require('mongoose');
const brand = require('../config/brand');

// Sub-order schema to support per-vendor order processing
const SubOrderSchema = new mongoose.Schema(
  {
    vendor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Vendor',
      required: true
    },
    items: [
      {
        product: {
          type: mongoose.Schema.Types.ObjectId,
          ref: 'Product',
          required: true
        },
        quantity: {
          type: Number,
          required: true,
          min: 1
        },
        price: {
          type: Number,
          required: true
        },
        attributes: {
          type: Object,
          default: {}
        }
      }
    ],
    subtotal: {
      type: Number,
      required: true
    },
    shipping: {
      type: Number,
      required: true,
      default: 0
    },
    total: {
      type: Number,
      required: true
    },
    status: {
      type: String,
      enum: ['pending', 'processing', 'shipped', 'delivered', 'cancelled'],
      default: 'pending'
    },
    cancelReason: {
      type: String
    },
    cancelledAt: {
      type: Date
    },
    cancelledBy: {
      type: String,
      enum: ['customer', 'vendor', 'admin', 'system']
    },
    trackingNumber: {
      type: String
    },
    estimatedDeliveryDate: {
      type: Date
    }
  },
  { _id: true, timestamps: true }
);

const OrderSchema = new mongoose.Schema(
  {
    orderNumber: {
      type: String,
      required: true,
      unique: true
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    items: [
      {
        product: {
          type: mongoose.Schema.Types.ObjectId,
          ref: 'Product',
          required: true
        },
        quantity: {
          type: Number,
          required: true,
          min: 1
        },
        price: {
          type: Number,
          required: true
        },
        attributes: {
          type: Object,
          default: {}
        }
      }
    ],
    subtotal: {
      type: Number,
      required: true
    },
    shipping: {
      type: Number,
      required: true,
      default: 0
    },
    total: {
      type: Number,
      required: true
    },
    shippingDetails: {
      fullName: {
        type: String,
        required: true
      },
      email: {
        type: String,
        required: true
      },
      phone: {
        type: String,
        required: true
      },
      address: {
        type: String,
        required: true
      },
      city: {
        type: String,
        required: true
      },
      province: {
        type: String,
        required: true
      },
      clinicName: String,
      panNumber: String,
      orderNote: String
    },
    paymentMethod: {
      type: String,
      enum: ['pay-later', 'pay-now'],
      required: true
    },
    paymentStatus: {
      type: String,
      enum: ['pending', 'processing', 'paid', 'failed', 'refunded'],
      default: 'pending'
    },
    paymentScreenshot: {
      type: String
    },
    // Transaction ID the customer copied from their banking app (pay-now),
    // stored upper-case without spaces so the same payment can't be reused
    paymentReference: {
      type: String,
      trim: true,
      index: true
    },
    // SHA-256 of the uploaded screenshot, to refuse the same proof twice
    paymentProofHash: {
      type: String,
      index: true,
      select: false
    },
    paymentVerifiedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },
    paymentVerifiedAt: {
      type: Date
    },
    // Every payment status change: who, when and why
    paymentHistory: [
      {
        status: { type: String, required: true },
        from: { type: String },
        note: { type: String, maxlength: 500 },
        by: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        byRole: { type: String, enum: ['customer', 'admin', 'system'] },
        at: { type: Date, default: Date.now }
      }
    ],
    // Sent by the checkout so a retried request returns the same order
    clientRequestId: {
      type: String
    },
    orderStatus: {
      type: String,
      enum: ['pending', 'processing', 'shipped', 'delivered', 'cancelled'],
      default: 'pending'
    },
    cancelReason: {
      type: String
    },
    cancelledAt: {
      type: Date
    },
    cancelledBy: {
      type: String,
      enum: ['customer', 'vendor', 'admin', 'system']
    },
    trackingNumber: {
      type: String
    },
    estimatedDeliveryDate: {
      type: Date
    },
    vendors: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
      }
    ],
    // New: Per-vendor sub-orders (backward compatible). If empty, system uses legacy whole-order fields
    subOrders: {
      type: [SubOrderSchema],
      default: []
    }
  },
  { 
    timestamps: true 
  }
);

// Generate a unique order number before saving
OrderSchema.pre('save', async function(next) {
  if (!this.isNew) {
    return next();
  }

  try {
    // Generate a random identifier 
    const randomId = Math.floor(100000 + Math.random() * 900000);
    
    // Create the order number with prefix and date
    const dateStr = new Date().toISOString().split('T')[0].replace(/-/g, '');
    this.orderNumber = `${brand.orderNumberPrefix}${dateStr}${randomId}`;
    
    next();
  } catch (error) {
    next(error);
  }
});

// One order per checkout attempt (retries reuse the same clientRequestId)
OrderSchema.index(
  { user: 1, clientRequestId: 1 },
  { unique: true, partialFilterExpression: { clientRequestId: { $type: 'string' } } }
);

module.exports = mongoose.model('Order', OrderSchema);
