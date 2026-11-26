const Cart = require('../models/cart.model');
const Product = require('../models/product.model');
const FlashDeal = require('../models/flashDeal.model');
const mongoose = require('mongoose');
const ApiError = require('../utils/ApiError');
const ApiResponse = require('../utils/ApiResponse');
const asyncHandler = require('../utils/asyncHandler');

// Parse a requested quantity: a whole number from 1 to 1000, else null
const toQuantity = (value) => {
  const n = Number(value);
  return Number.isInteger(n) && n >= 1 && n <= 1000 ? n : null;
};

// @desc    Get user's cart
// @route   GET /api/cart
// @access  Private
exports.getUserCart = asyncHandler(async (req, res) => {
  const userId = req.user._id;

  let cart = await Cart.findOne({ user: userId })
    .populate({
      path: 'items.product',
      select: 'name slug images regularPrice specialOfferPrice discountType discountValue stock status'
    });

  if (!cart) {
    cart = await Cart.create({ user: userId, items: [] });
  }

  // Keep only items whose product still exists and is active. Items without
  // a product (deleted products, flash deals with no linked product) cannot
  // be checked out, so they are removed.
  const cartObj = cart.toObject();
  const isValid = (item) => item.product && item.product._id && item.product.status === 'active';
  const validIds = new Set(cartObj.items.filter(isValid).map(item => item._id.toString()));

  if (validIds.size !== cartObj.items.length) {
    const removed = cartObj.items.length - validIds.size;
    cartObj.items = cartObj.items.filter(item => validIds.has(item._id.toString()));
    cart.items = cart.items.filter(item => validIds.has(item._id.toString()));
    await cart.save();
    console.log(`Removed ${removed} unavailable item(s) from a cart`);
  }

  res.status(200).json(
    new ApiResponse(200, cartObj, 'Cart retrieved successfully')
  );
});

// @desc    Add item to cart
// @route   POST /api/cart
// @access  Private
exports.addToCart = asyncHandler(async (req, res) => {
  const { productId, attributes = {} } = req.body;
  const quantity = toQuantity(req.body.quantity ?? 1);
  const userId = req.user._id;

  if (!quantity) {
    throw new ApiError(400, 'Quantity must be a whole number between 1 and 1000');
  }

  // Validate product exists
  const product = await Product.findById(productId);
  if (!product) {
    throw new ApiError(404, 'Product not found');
  }

  // Check if product is active
  if (product.status !== 'active') {
    throw new ApiError(400, 'Product is not available for purchase');
  }

  // Check stock (if product has stock control)
  if (product.stock !== undefined && product.stock !== null && product.stock < quantity) {
    throw new ApiError(400, 'Not enough stock available');
  }

  // Find user cart or create if it doesn't exist
  let cart = await Cart.findOne({ user: userId });
  if (!cart) {
    cart = await Cart.create({
      user: userId,
      items: []
    });
  }

  // Check if product is already in cart
  const itemIndex = cart.items.findIndex(
    item => item.product.toString() === productId
  );

  // If product exists, update quantity
  if (itemIndex > -1) {
    cart.items[itemIndex].quantity += quantity;
    
    // Check if updated quantity exceeds stock
    if (product.stock !== undefined && product.stock !== null && cart.items[itemIndex].quantity > product.stock) {
      cart.items[itemIndex].quantity = product.stock;
    }
    
    // Update attributes if provided
    if (Object.keys(attributes).length > 0) {
      cart.items[itemIndex].attributes = attributes;
    }
  } else {
    // Add new product to cart
    cart.items.push({
      product: productId,
      quantity,
      attributes
    });
  }

  await cart.save();
  
  // Populate product details
  await cart.populate({
    path: 'items.product',
    select: 'name slug images regularPrice specialOfferPrice discountType discountValue stock status'
  });

  res.status(200).json(
    new ApiResponse(200, cart, 'Product added to cart successfully')
  );
});

// @desc    Update cart item quantity
// @route   PUT /api/cart/:itemId
// @access  Private
exports.updateCartItem = asyncHandler(async (req, res) => {
  const { itemId } = req.params;
  const quantity = toQuantity(req.body.quantity);
  const userId = req.user._id;

  // Validate quantity
  if (!quantity) {
    throw new ApiError(400, 'Quantity must be a whole number between 1 and 1000');
  }

  let cart = await Cart.findOne({ user: userId });
  
  if (!cart) {
    throw new ApiError(404, 'Cart not found');
  }

  // Find the item
  const itemIndex = cart.items.findIndex(item => item._id.toString() === itemId);
  
  if (itemIndex === -1) {
    throw new ApiError(404, 'Cart item not found');
  }

  // Get product to check stock
  const productId = cart.items[itemIndex].product;
  const product = await Product.findById(productId);
  
  if (!product) {
    throw new ApiError(404, 'Associated product not found');
  }

  // Check stock
  if (product.stock !== undefined && product.stock !== null && quantity > product.stock) {
    throw new ApiError(400, `Only ${product.stock} items available in stock`);
  }

  // Update quantity
  cart.items[itemIndex].quantity = quantity;
  await cart.save();
  
  // Populate product details
  await cart.populate({
    path: 'items.product',
    select: 'name slug images regularPrice specialOfferPrice discountType discountValue stock status'
  });

  res.status(200).json(
    new ApiResponse(200, cart, 'Cart item updated successfully')
  );
});

// @desc    Remove item from cart
// @route   DELETE /api/cart/:itemId
// @access  Private
exports.removeCartItem = asyncHandler(async (req, res) => {
  const { itemId } = req.params;
  const userId = req.user._id;

  let cart = await Cart.findOne({ user: userId });
  
  if (!cart) {
    throw new ApiError(404, 'Cart not found');
  }

  // Remove the item
  cart.items = cart.items.filter(item => item._id.toString() !== itemId);
  await cart.save();
  
  // Populate product details
  await cart.populate({
    path: 'items.product',
    select: 'name slug images regularPrice specialOfferPrice discountType discountValue stock status'
  });

  res.status(200).json(
    new ApiResponse(200, cart, 'Item removed from cart successfully')
  );
});

// @desc    Clear cart
// @route   DELETE /api/cart
// @access  Private
exports.clearCart = asyncHandler(async (req, res) => {
  const userId = req.user._id;

  let cart = await Cart.findOne({ user: userId });
  
  if (!cart) {
    throw new ApiError(404, 'Cart not found');
  }

  // Clear cart items
  cart.items = [];
  await cart.save();

  res.status(200).json(
    new ApiResponse(200, cart, 'Cart cleared successfully')
  );
});

// @desc    Get all user carts (admin)
// @route   GET /api/cart/admin/all
// @access  Private/Admin
exports.getAllCarts = asyncHandler(async (req, res) => {
  // Pagination parameters
  const page = parseInt(req.query.page, 10) || 1;
  const limit = parseInt(req.query.limit, 10) || 10;
  const skip = (page - 1) * limit;

  // Get carts with populated user and product info
  const carts = await Cart.find({ 'items.0': { $exists: true } }) // Only non-empty carts
    .populate('user', 'name email')
    .populate({
      path: 'items.product',
      select: 'name slug images regularPrice specialOfferPrice'
    })
    .sort({ updatedAt: -1 })
    .skip(skip)
    .limit(limit);

  // Get total count for pagination
  const totalCount = await Cart.countDocuments({ 'items.0': { $exists: true } });

  // Calculate pagination info
  const paginationInfo = {
    totalItems: totalCount,
    totalPages: Math.ceil(totalCount / limit),
    currentPage: page,
    hasNextPage: page < Math.ceil(totalCount / limit),
    hasPrevPage: page > 1
  };

  res.status(200).json(
    new ApiResponse(
      200, 
      { carts, pagination: paginationInfo }, 
      'User carts retrieved successfully'
    )
  );
});

// @desc    Get specific user's cart (admin)
// @route   GET /api/cart/admin/:userId
// @access  Private/Admin
exports.getUserCartByAdmin = asyncHandler(async (req, res) => {
  const { userId } = req.params;

  // Validate userId is a valid ObjectId
  if (!mongoose.Types.ObjectId.isValid(userId)) {
    throw new ApiError(400, 'Invalid user ID');
  }

  const cart = await Cart.findOne({ user: userId })
    .populate('user', 'name email')
    .populate({
      path: 'items.product',
      select: 'name slug images regularPrice specialOfferPrice discountType discountValue stock status'
    });

  if (!cart) {
    throw new ApiError(404, 'Cart not found for this user');
  }

  res.status(200).json(
    new ApiResponse(200, cart, 'User cart retrieved successfully')
  );
});

// @desc    Clean up cart by removing items with deleted/invalid products
// @route   PUT /api/cart/cleanup
// @access  Private
exports.cleanupCart = asyncHandler(async (req, res) => {
  const userId = req.user._id;
  const { items = [] } = req.body;

  let cart = await Cart.findOne({ user: userId });
  
  if (!cart) {
    cart = await Cart.create({ user: userId, items: [] });
  }

  // If items array is provided, validate each product still exists
  if (items.length > 0) {
    const validatedItems = [];
    
    for (const item of items) {
      try {
        const product = await Product.findById(item.productId);
        if (product && product.status === 'active') {
          validatedItems.push({
            product: item.productId,
            quantity: item.quantity || 1,
            attributes: item.attributes || {}
          });
        }
      } catch (error) {
        // Skip invalid product IDs
        console.log(`Skipping invalid product ID: ${item.productId}`);
      }
    }
    
    cart.items = validatedItems;
  } else {
    // If no items provided, remove all items with invalid/deleted products
    const validItems = [];
    
    for (const item of cart.items) {
      try {
        const product = await Product.findById(item.product);
        if (product && product.status === 'active') {
          validItems.push(item);
        }
      } catch (error) {
        // Skip items with invalid product references
        console.log(`Removing item with invalid product reference: ${item.product}`);
      }
    }
    
    cart.items = validItems;
  }

  await cart.save();

  // Populate the cart before sending response
  cart = await Cart.findById(cart._id)
    .populate({
      path: 'items.product',
      select: 'name slug images regularPrice specialOfferPrice discountType discountValue stock status'
    });

  res.status(200).json(
    new ApiResponse(200, cart, 'Cart cleaned up successfully')
  );
});

// @desc    Add Flash Deal to cart
// @route   POST /api/cart/flash-deal/add
// @access  Private
exports.addFlashDealToCart = asyncHandler(async (req, res) => {
  const { flashDealId } = req.body;
  const quantity = toQuantity(req.body.quantity ?? 1);
  const userId = req.user._id;

  if (!quantity) {
    throw new ApiError(400, 'Quantity must be a whole number between 1 and 1000');
  }

  // Validate flash deal exists
  const flashDeal = await FlashDeal.findById(flashDealId);
  if (!flashDeal) {
    throw new ApiError(404, 'Flash deal not found');
  }

  // Check if active/valid and linked to a product
  if (!flashDeal.isActive) {
    throw new ApiError(400, 'Flash deal is not available');
  }

  const now = new Date();
  if ((flashDeal.startDate && flashDeal.startDate > now) || (flashDeal.endDate && flashDeal.endDate < now)) {
    throw new ApiError(400, 'Flash deal is not available');
  }

  // Orders are made of products, so a deal must be linked to one to be bought
  const hasLinkedProduct = Boolean(flashDeal.productId);
  if (!hasLinkedProduct) {
    throw new ApiError(400, 'This flash deal is not linked to a product and cannot be ordered online');
  }
  const product = await Product.findById(flashDeal.productId);
  if (!product || product.status !== 'active') {
    throw new ApiError(400, 'Linked product is not available');
  }

  // Stock check using flash deal stock if provided, else product stock
  const stockAvailable = flashDeal.stock || (product ? product.stock : 0) || 0;
  if (stockAvailable > 0 && quantity > stockAvailable) {
    throw new ApiError(400, `Only ${stockAvailable} items available in stock`);
  }

  // Find user cart or create if it doesn't exist
  let cart = await Cart.findOne({ user: userId });
  if (!cart) {
    cart = await Cart.create({
      user: userId,
      items: []
    });
  }

  const flashAttributes = {
    isFlashDeal: true,
    flashDealId,
    productName: flashDeal.productName,
    brand: flashDeal.brand,
    price: flashDeal.flashPrice,
    originalPrice: flashDeal.originalPrice,
    image: flashDeal.productImage
  };

  // Check if item already exists
  const existingIndex = hasLinkedProduct
    ? cart.items.findIndex(item => item.product.toString() === flashDeal.productId.toString())
    : cart.items.findIndex(item => item.attributes?.isFlashDeal && (item.attributes.flashDealId || '').toString() === flashDealId.toString());

  if (existingIndex > -1) {
    cart.items[existingIndex].quantity += quantity;
    // enforce stock
    if (stockAvailable > 0 && cart.items[existingIndex].quantity > stockAvailable) {
      cart.items[existingIndex].quantity = stockAvailable;
    }
    cart.items[existingIndex].attributes = flashAttributes;
  } else {
    cart.items.push({
      product: hasLinkedProduct ? flashDeal.productId : flashDealId, // fallback to flashDeal id
      quantity,
      attributes: flashAttributes
    });
  }

  await cart.save();
  
  // Populate product details
  await cart.populate({
    path: 'items.product',
    select: 'name slug images regularPrice specialOfferPrice discountType discountValue stock status'
  });

  res.status(200).json(
    new ApiResponse(200, cart, 'Flash deal added to cart successfully')
  );
});
