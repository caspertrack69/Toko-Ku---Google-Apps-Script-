/**
 * TokoKu backend for Google Apps Script + Google Sheets.
 *
 * Quick start:
 * 1) Bind this script to a spreadsheet (or call setSpreadsheetId).
 * 2) Run setupDatabase() once from Apps Script editor.
 * 3) Deploy as Web App.
 * 4) Frontend can call:
 *    GET  ?action=getCatalog
 *    POST { action: "createOrder", ...payload }
 */

// Optional: isi jika ingin selalu mengarah ke spreadsheet tertentu.
// Jika kosong, script akan pakai Script Property TOKOKU_SPREADSHEET_ID lalu fallback ke active spreadsheet.
const SPREADSHEET_ID = "";

const APP = {
  SETTINGS_KEYS: {
    WA_PHONE: "WA_PHONE",
    QRIS_STATIC_URL: "QRIS_STATIC_URL",
    QRIS_MERCHANT_NAME: "QRIS_MERCHANT_NAME",
    QRIS_NOTE: "QRIS_NOTE",
    QRIS_ENABLED: "QRIS_ENABLED",
  },
  DEFAULTS: {
    WA_PHONE: "6281234567890",
    QRIS_STATIC_URL: "https://placehold.co/200x200/FFFFFF/000000?text=QRIS+CODE",
    QRIS_MERCHANT_NAME: "TOKOKU OFFICIAL",
    QRIS_NOTE: "Pastikan nominal sesuai total checkout.",
    QRIS_ENABLED: "TRUE",
    IMAGE_PLACEHOLDER: "https://placehold.co/400/1A1A1A/FFFFFF?text=ITEM",
  },
  SHEETS: {
    categories: {
      headers: ["id", "name", "icon", "is_active", "sort_order", "created_at", "updated_at"],
    },
    products: {
      headers: [
        "id",
        "category_id",
        "name",
        "price",
        "sold_count",
        "rating",
        "image",
        "description",
        "is_active",
        "created_at",
        "updated_at",
      ],
    },
    customers: {
      headers: ["id", "name", "phone", "address", "created_at", "updated_at"],
    },
    orders: {
      headers: [
        "id",
        "order_no",
        "customer_id",
        "customer_name",
        "customer_phone",
        "customer_address",
        "total",
        "status",
        "payment_method",
        "notes",
        "wa_link",
        "created_at",
        "updated_at",
      ],
    },
    order_items: {
      headers: ["id", "order_id", "product_id", "product_name", "price", "qty", "subtotal", "created_at"],
    },
    settings: {
      headers: ["key", "value", "updated_at"],
    },
  },
};

const SEED = {
  categories: [
    { name: "Apparel", icon: "ph-t-shirt", is_active: true, sort_order: 1 },
    { name: "Footwear", icon: "ph-sneaker", is_active: true, sort_order: 2 },
    { name: "Devices", icon: "ph-device-mobile", is_active: true, sort_order: 3 },
    { name: "Accessories", icon: "ph-watch", is_active: true, sort_order: 4 },
    { name: "Carriers", icon: "ph-backpack", is_active: true, sort_order: 5 },
  ],
  products: [
    {
      name: "Minimalist Core Sneakers",
      category_name: "Footwear",
      price: 299000,
      sold_count: 1200,
      rating: 4.8,
      image: "https://placehold.co/400/1A1A1A/FFFFFF?text=SNKR",
      description:
        "Minimalist core sneakers optimized for urban traversal. High-durability canvas with breathable micro-pores.",
      is_active: true,
    },
    {
      name: "Tactical Flannel Over-shirt",
      category_name: "Apparel",
      price: 145000,
      sold_count: 800,
      rating: 4.5,
      image: "https://placehold.co/400/1A1A1A/FFFFFF?text=FLNL",
      description: "Heavyweight flannel fabric engineered for core warmth and high structural integrity.",
      is_active: true,
    },
    {
      name: "Rugged Digital Timepiece",
      category_name: "Accessories",
      price: 350000,
      sold_count: 2100,
      rating: 4.9,
      image: "https://placehold.co/400/1A1A1A/FFFFFF?text=WTCH",
      description: "50-meter water resistant tactical timepiece featuring robust sensory inputs and alarms.",
      is_active: true,
    },
    {
      name: "Commuter Tech Backpack",
      category_name: "Carriers",
      price: 185000,
      sold_count: 450,
      rating: 4.7,
      image: "https://placehold.co/400/1A1A1A/FFFFFF?text=PACK",
      description: "15-inch optimized compartment array with water-resistant shell casing.",
      is_active: true,
    },
    {
      name: "Null-Logo Cap",
      category_name: "Accessories",
      price: 45000,
      sold_count: 3500,
      rating: 4.6,
      image: "https://placehold.co/400/1A1A1A/FFFFFF?text=CAP",
      description: "Unbranded headwear with adjustable structural strap. Perfect for low-profile operations.",
      is_active: true,
    },
    {
      name: "UV400 Polarized Optics",
      category_name: "Accessories",
      price: 85000,
      sold_count: 950,
      rating: 4.4,
      image: "https://placehold.co/400/1A1A1A/FFFFFF?text=GLAS",
      description: "High-contrast polarized lenses filtering 100% of UV rays. Lightweight carbon-blend frame.",
      is_active: true,
    },
    {
      name: "Fleece Insulation Hoodie",
      category_name: "Apparel",
      price: 120000,
      sold_count: 1500,
      rating: 4.7,
      image: "https://placehold.co/400/1A1A1A/FFFFFF?text=HOOD",
      description: "Heavy-gauge cotton fleece pullover for maximum thermal retention in diverse environments.",
      is_active: true,
    },
    {
      name: "TWS Audio Node 5.0",
      category_name: "Devices",
      price: 175000,
      sold_count: 2800,
      rating: 4.8,
      image: "https://placehold.co/400/1A1A1A/FFFFFF?text=AUDI",
      description: "True Wireless low-latency nodes. 20-hour power cycle. Superior acoustic tuning.",
      is_active: true,
    },
  ],
};

function doGet(e) {
  try {
    var action = (e && e.parameter && e.parameter.action) || "";
    if (action) {
      return jsonOutput_(routeAction_("GET", action, e.parameter || {}));
    }

    return renderApp_();
  } catch (error) {
    return jsonOutput_(errorPayload_(error));
  }
}

function doPost(e) {
  try {
    var body = parsePostBody_(e);
    var action = body.action || "";
    if (!action) {
      throw new Error("Missing action in POST body.");
    }
    return jsonOutput_(routeAction_("POST", action, body));
  } catch (error) {
    return jsonOutput_(errorPayload_(error));
  }
}

function renderApp_() {
  return HtmlService.createHtmlOutputFromFile("index").setTitle("Toko Ku");
}

function routeAction_(method, action, payload) {
  if (action !== "setupDatabase") {
    ensureDatabaseReady_();
  }

  var handlers = {
    setupDatabase: setupDatabase,
    ping: ping,
    getCatalog: getCatalog,
    getCategories: getCategories,
    getProducts: getProducts,
    getProductDetail: getProductDetail,
    getOrders: getOrders,
    getSettings: getSettings,
    saveSettings: saveSettings,
    saveCategory: saveCategory,
    saveProduct: saveProduct,
    createOrder: createOrder,
  };

  if (!handlers[action]) {
    throw new Error("Unknown action: " + action + " (" + method + ")");
  }

  var result = handlers[action](payload || {});
  return successPayload_(result);
}

function ping() {
  return {
    status: "ok",
    time: nowIso_(),
  };
}

function setupDatabase() {
  var lock = LockService.getScriptLock();
  lock.waitLock(30000);

  try {
    var ss = getSpreadsheet_();
    var report = [];

    var sheetNames = Object.keys(APP.SHEETS);
    for (var i = 0; i < sheetNames.length; i++) {
      var sheetName = sheetNames[i];
      var sheetDef = APP.SHEETS[sheetName];
      var result = ensureSheet_(ss, sheetName, sheetDef.headers);
      report.push({
        sheet: sheetName,
        status: result,
      });
    }

    var seedResult = seedMasterData_();
    ensureDefaultSettings_();

    return {
      message: "Database is ready.",
      spreadsheetId: ss.getId(),
      spreadsheetUrl: ss.getUrl(),
      sheets: report,
      seed: seedResult,
    };
  } finally {
    lock.releaseLock();
  }
}

function setSpreadsheetId(spreadsheetId) {
  if (!spreadsheetId) {
    throw new Error("spreadsheetId is required.");
  }
  PropertiesService.getScriptProperties().setProperty("TOKOKU_SPREADSHEET_ID", spreadsheetId);
  return {
    message: "Spreadsheet ID saved.",
    spreadsheetId: spreadsheetId,
  };
}

function clearSpreadsheetId() {
  PropertiesService.getScriptProperties().deleteProperty("TOKOKU_SPREADSHEET_ID");
  return { message: "Spreadsheet ID config removed." };
}

function getCatalog(params) {
  var categoryId = params && params.categoryId ? String(params.categoryId) : "";
  var search = params && params.search ? String(params.search).toLowerCase() : "";

  var categories = getCategoriesInternal_();
  var products = getProductsInternal_();
  var settings = getSettingsInternal_();

  var filtered = products.filter(function (p) {
    if (!p.isActive) return false;
    if (categoryId && categoryId !== "all" && p.categoryId !== categoryId) return false;
    if (search && p.name.toLowerCase().indexOf(search) === -1) return false;
    return true;
  });

  return {
    categories: categories,
    products: filtered,
    settings: settings,
    generatedAt: nowIso_(),
  };
}

function getCategories() {
  return {
    categories: getCategoriesInternal_(),
  };
}

function getProducts(params) {
  var includeInactive = params && truthy_(params.includeInactive);
  var products = getProductsInternal_().filter(function (p) {
    return includeInactive ? true : p.isActive;
  });

  return {
    products: products,
  };
}

function getProductDetail(params) {
  var productId = String((params && (params.productId || params.id)) || "").trim();
  if (!productId) throw new Error("productId is required.");

  var products = getProductsInternal_();
  var product = null;
  for (var i = 0; i < products.length; i++) {
    if (products[i].id === productId) {
      product = products[i];
      break;
    }
  }
  if (!product) throw new Error("Product not found: " + productId);

  var relatedProducts = products
    .filter(function (p) {
      return p.isActive && p.id !== product.id && p.categoryId && p.categoryId === product.categoryId;
    })
    .slice(0, 4);

  return {
    product: product,
    relatedProducts: relatedProducts,
  };
}

function getOrders(params) {
  var limit = clampInt_(params && params.limit, 1, 300, 50);
  var ordersRows = readObjects_("orders");
  var itemsRows = readObjects_("order_items");

  var itemsByOrderId = {};
  for (var i = 0; i < itemsRows.length; i++) {
    var item = itemsRows[i];
    if (!itemsByOrderId[item.order_id]) itemsByOrderId[item.order_id] = [];
    itemsByOrderId[item.order_id].push({
      id: item.id,
      orderId: item.order_id,
      productId: item.product_id,
      productName: item.product_name,
      price: toNumber_(item.price),
      qty: toNumber_(item.qty),
      subtotal: toNumber_(item.subtotal),
    });
  }

  var normalizedOrders = ordersRows
    .map(function (row) {
      return {
        id: row.id,
        orderNo: row.order_no,
        customerId: row.customer_id,
        customerName: row.customer_name,
        customerPhone: row.customer_phone,
        customerAddress: row.customer_address,
        total: toNumber_(row.total),
        status: row.status,
        paymentMethod: row.payment_method,
        notes: row.notes,
        waLink: row.wa_link,
        createdAt: row.created_at,
        updatedAt: row.updated_at,
        items: itemsByOrderId[row.id] || [],
      };
    })
    .sort(function (a, b) {
      return String(b.createdAt).localeCompare(String(a.createdAt));
    })
    .slice(0, limit);

  return {
    orders: normalizedOrders,
  };
}

function getSettings() {
  return getSettingsInternal_();
}

function saveSettings(payload) {
  if (!payload || typeof payload !== "object") {
    throw new Error("Payload settings tidak valid.");
  }

  var now = nowIso_();

  if (payload.hasOwnProperty("waPhone")) {
    upsertSetting_(APP.SETTINGS_KEYS.WA_PHONE, normalizePhone_(payload.waPhone), now);
  }
  if (payload.hasOwnProperty("qrisStaticUrl")) {
    upsertSetting_(APP.SETTINGS_KEYS.QRIS_STATIC_URL, String(payload.qrisStaticUrl || "").trim(), now);
  }
  if (payload.hasOwnProperty("qrisMerchantName")) {
    upsertSetting_(APP.SETTINGS_KEYS.QRIS_MERCHANT_NAME, String(payload.qrisMerchantName || "").trim(), now);
  }
  if (payload.hasOwnProperty("qrisNote")) {
    upsertSetting_(APP.SETTINGS_KEYS.QRIS_NOTE, String(payload.qrisNote || "").trim(), now);
  }
  if (payload.hasOwnProperty("qrisEnabled")) {
    upsertSetting_(APP.SETTINGS_KEYS.QRIS_ENABLED, truthy_(payload.qrisEnabled) ? "TRUE" : "FALSE", now);
  }

  return getSettingsInternal_();
}

function saveCategory(payload) {
  var now = nowIso_();
  var isUpdate = Boolean(payload.id);
  var category = {
    id: isUpdate ? String(payload.id) : generateId_("CAT"),
    updated_at: now,
  };

  if (payload.hasOwnProperty("name")) {
    var name = String(payload.name || "").trim();
    if (!name) throw new Error("Category name is required.");
    category.name = name;
  } else if (!isUpdate) {
    throw new Error("Category name is required.");
  }

  if (payload.hasOwnProperty("icon")) {
    category.icon = String(payload.icon || "ph-tag");
  } else if (!isUpdate) {
    category.icon = "ph-tag";
  }

  if (payload.hasOwnProperty("isActive")) {
    category.is_active = truthy_(payload.isActive);
  } else if (!isUpdate) {
    category.is_active = true;
  }

  if (payload.hasOwnProperty("sortOrder")) {
    category.sort_order = clampInt_(payload.sortOrder, 0, 9999, 999);
  } else if (!isUpdate) {
    category.sort_order = 999;
  }

  if (!isUpdate) category.created_at = now;

  var result = upsertById_("categories", category);
  return {
    category: mapCategory_(result),
  };
}

function saveProduct(payload) {
  var now = nowIso_();
  var isUpdate = Boolean(payload.id);
  var product = {
    id: isUpdate ? String(payload.id) : generateId_("PRD"),
    updated_at: now,
  };

  if (payload.hasOwnProperty("name")) {
    var name = String(payload.name || "").trim();
    if (!name) throw new Error("Product name is required.");
    product.name = name;
  } else if (!isUpdate) {
    throw new Error("Product name is required.");
  }

  if (payload.hasOwnProperty("categoryId")) {
    product.category_id = String(payload.categoryId || "");
  } else if (!isUpdate) {
    product.category_id = "";
  }

  if (payload.hasOwnProperty("price")) {
    var price = toNumber_(payload.price);
    if (price < 0) throw new Error("Product price must be >= 0.");
    product.price = price;
  } else if (!isUpdate) {
    product.price = 0;
  }

  if (payload.hasOwnProperty("soldCount") || payload.hasOwnProperty("sold_count")) {
    var soldValue = payload.hasOwnProperty("soldCount") ? payload.soldCount : payload.sold_count;
    product.sold_count = Math.max(0, toNumber_(soldValue));
  } else if (!isUpdate) {
    product.sold_count = 0;
  }

  if (payload.hasOwnProperty("rating")) {
    product.rating = clampFloat_(payload.rating, 0, 5, 4.5);
  } else if (!isUpdate) {
    product.rating = 4.5;
  }

  if (payload.hasOwnProperty("image")) {
    product.image = String(payload.image || APP.DEFAULTS.IMAGE_PLACEHOLDER);
  } else if (!isUpdate) {
    product.image = APP.DEFAULTS.IMAGE_PLACEHOLDER;
  }

  if (payload.hasOwnProperty("description")) {
    product.description = String(payload.description || "");
  } else if (!isUpdate) {
    product.description = "";
  }

  if (payload.hasOwnProperty("isActive")) {
    product.is_active = truthy_(payload.isActive);
  } else if (!isUpdate) {
    product.is_active = true;
  }

  if (!isUpdate) product.created_at = now;

  var result = upsertById_("products", product);
  return {
    product: mapProduct_(result, categoryNameMap_()),
  };
}

function createOrder(payload) {
  var lock = LockService.getScriptLock();
  lock.waitLock(30000);

  try {
    var customer = payload.customer || {};
    var items = payload.items || [];
    if (!items.length) throw new Error("Order items are required.");

    var customerName = String(customer.name || "").trim();
    var customerPhone = normalizePhone_(customer.phone || "");
    var customerAddress = String(customer.address || "").trim();
    if (!customerName) throw new Error("Customer name is required.");
    if (!customerPhone) throw new Error("Customer phone is required.");
    if (!customerAddress) throw new Error("Customer address is required.");

    var products = getProductsInternal_();
    var productsById = {};
    for (var p = 0; p < products.length; p++) {
      productsById[products[p].id] = products[p];
    }

    var preparedItems = [];
    var orderTotal = 0;

    for (var i = 0; i < items.length; i++) {
      var raw = items[i];
      var productId = String(raw.productId || raw.id || "");
      var qty = clampInt_(raw.qty, 1, 999, 1);
      var product = productsById[productId];

      if (!product || !product.isActive) {
        throw new Error("Product not found or inactive: " + productId);
      }

      var subtotal = qty * product.price;
      orderTotal += subtotal;

      preparedItems.push({
        productId: product.id,
        productName: product.name,
        price: product.price,
        qty: qty,
        subtotal: subtotal,
      });
    }

    var now = nowIso_();
    var customerId = upsertCustomer_(customerName, customerPhone, customerAddress, now);
    var orderId = generateId_("ORD");
    var orderNo = generateOrderNo_();
    var settings = getSettingsInternal_();
    var waPhone = normalizePhone_(settings.waPhone || APP.DEFAULTS.WA_PHONE);

    var waText = buildWaOrderMessage_({
      orderNo: orderNo,
      customerName: customerName,
      customerPhone: customerPhone,
      customerAddress: customerAddress,
      items: preparedItems,
      total: orderTotal,
    });
    var waLink = "https://wa.me/" + waPhone + "?text=" + encodeURIComponent(waText);

    appendObject_("orders", {
      id: orderId,
      order_no: orderNo,
      customer_id: customerId,
      customer_name: customerName,
      customer_phone: customerPhone,
      customer_address: customerAddress,
      total: orderTotal,
      status: String(payload.status || "pending"),
      payment_method: String(payload.paymentMethod || "QRIS"),
      notes: String(payload.notes || ""),
      wa_link: waLink,
      created_at: now,
      updated_at: now,
    });

    for (var j = 0; j < preparedItems.length; j++) {
      var line = preparedItems[j];
      appendObject_("order_items", {
        id: generateId_("ITM"),
        order_id: orderId,
        product_id: line.productId,
        product_name: line.productName,
        price: line.price,
        qty: line.qty,
        subtotal: line.subtotal,
        created_at: now,
      });

      increaseProductSoldCount_(line.productId, line.qty, now);
    }

    return {
      order: {
        id: orderId,
        orderNo: orderNo,
        total: orderTotal,
        status: String(payload.status || "pending"),
        paymentMethod: String(payload.paymentMethod || "QRIS"),
        waLink: waLink,
        createdAt: now,
      },
      customer: {
        id: customerId,
        name: customerName,
        phone: customerPhone,
        address: customerAddress,
      },
      items: preparedItems,
    };
  } finally {
    lock.releaseLock();
  }
}

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu("Tokoku Backend")
    .addItem("Setup Database", "setupDatabase")
    .addItem("Bootstrap (One Run)", "bootstrap")
    .addItem("Ping", "ping")
    .addToUi();
}

function ensureDatabaseReady_() {
  var ss = getSpreadsheet_();
  var props = PropertiesService.getScriptProperties();
  var readyKey = "TOKOKU_DB_READY_" + ss.getId();
  var ready = props.getProperty(readyKey);
  if (ready === "1" && hasRequiredSheetsAndHeaders_(ss)) return;

  setupDatabase();
  props.setProperty(readyKey, "1");
}

function bootstrap() {
  return setupDatabase();
}

function seedMasterData_() {
  var categoriesSheet = getSheet_("categories");
  var productsSheet = getSheet_("products");

  var categoryRows = readObjects_("categories");
  var productRows = readObjects_("products");

  var createdCategories = 0;
  var createdProducts = 0;

  if (!categoryRows.length) {
    var now = nowIso_();
    for (var i = 0; i < SEED.categories.length; i++) {
      var category = SEED.categories[i];
      appendObject_("categories", {
        id: generateId_("CAT"),
        name: category.name,
        icon: category.icon,
        is_active: category.is_active,
        sort_order: category.sort_order,
        created_at: now,
        updated_at: now,
      });
      createdCategories += 1;
    }
  }

  if (!productRows.length) {
    var categories = readObjects_("categories");
    var categoryIdByName = {};
    for (var c = 0; c < categories.length; c++) {
      categoryIdByName[categories[c].name] = categories[c].id;
    }

    var nowProduct = nowIso_();
    for (var j = 0; j < SEED.products.length; j++) {
      var product = SEED.products[j];
      appendObject_("products", {
        id: generateId_("PRD"),
        category_id: categoryIdByName[product.category_name] || "",
        name: product.name,
        price: product.price,
        sold_count: product.sold_count,
        rating: product.rating,
        image: product.image,
        description: product.description,
        is_active: product.is_active,
        created_at: nowProduct,
        updated_at: nowProduct,
      });
      createdProducts += 1;
    }
  }

  return {
    createdCategories: createdCategories,
    createdProducts: createdProducts,
    categoriesSheetName: categoriesSheet.getName(),
    productsSheetName: productsSheet.getName(),
  };
}

function ensureDefaultSettings_() {
  var settings = readObjects_("settings");
  var keys = {};
  for (var i = 0; i < settings.length; i++) {
    keys[String(settings[i].key)] = true;
  }

  if (!keys[APP.SETTINGS_KEYS.WA_PHONE]) {
    upsertSetting_(APP.SETTINGS_KEYS.WA_PHONE, APP.DEFAULTS.WA_PHONE, nowIso_());
  }
  if (!keys[APP.SETTINGS_KEYS.QRIS_STATIC_URL]) {
    upsertSetting_(APP.SETTINGS_KEYS.QRIS_STATIC_URL, APP.DEFAULTS.QRIS_STATIC_URL, nowIso_());
  }
  if (!keys[APP.SETTINGS_KEYS.QRIS_MERCHANT_NAME]) {
    upsertSetting_(APP.SETTINGS_KEYS.QRIS_MERCHANT_NAME, APP.DEFAULTS.QRIS_MERCHANT_NAME, nowIso_());
  }
  if (!keys[APP.SETTINGS_KEYS.QRIS_NOTE]) {
    upsertSetting_(APP.SETTINGS_KEYS.QRIS_NOTE, APP.DEFAULTS.QRIS_NOTE, nowIso_());
  }
  if (!keys[APP.SETTINGS_KEYS.QRIS_ENABLED]) {
    upsertSetting_(APP.SETTINGS_KEYS.QRIS_ENABLED, APP.DEFAULTS.QRIS_ENABLED, nowIso_());
  }
}

function getSettingsInternal_() {
  var settingsRows = readObjects_("settings");
  var byKey = {};
  for (var i = 0; i < settingsRows.length; i++) {
    var row = settingsRows[i];
    byKey[String(row.key)] = row.value;
  }

  return {
    waPhone: String(byKey[APP.SETTINGS_KEYS.WA_PHONE] || APP.DEFAULTS.WA_PHONE),
    qrisStaticUrl: String(byKey[APP.SETTINGS_KEYS.QRIS_STATIC_URL] || APP.DEFAULTS.QRIS_STATIC_URL),
    qrisMerchantName: String(
      byKey[APP.SETTINGS_KEYS.QRIS_MERCHANT_NAME] || APP.DEFAULTS.QRIS_MERCHANT_NAME
    ),
    qrisNote: String(byKey[APP.SETTINGS_KEYS.QRIS_NOTE] || APP.DEFAULTS.QRIS_NOTE),
    qrisEnabled: truthy_(byKey[APP.SETTINGS_KEYS.QRIS_ENABLED] || APP.DEFAULTS.QRIS_ENABLED),
  };
}

function getCategoriesInternal_() {
  var rows = readObjects_("categories");
  var categories = rows
    .map(mapCategory_)
    .filter(function (item) {
      return item.isActive;
    })
    .sort(function (a, b) {
      return a.sortOrder - b.sortOrder;
    });

  categories.unshift({
    id: "all",
    name: "All Records",
    icon: "ph-squares-four",
    isActive: true,
    sortOrder: -1,
  });

  return categories;
}

function getProductsInternal_() {
  var rows = readObjects_("products");
  var categoryMap = categoryNameMap_();
  return rows.map(function (row) {
    return mapProduct_(row, categoryMap);
  });
}

function categoryNameMap_() {
  var categories = readObjects_("categories");
  var map = {};
  for (var i = 0; i < categories.length; i++) {
    map[categories[i].id] = categories[i].name;
  }
  return map;
}

function mapCategory_(row) {
  return {
    id: String(row.id),
    name: String(row.name),
    icon: String(row.icon || "ph-tag"),
    isActive: truthy_(row.is_active),
    sortOrder: toNumber_(row.sort_order),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapProduct_(row, categoryNameMap) {
  var soldCount = Math.max(0, toNumber_(row.sold_count));
  return {
    id: String(row.id),
    categoryId: String(row.category_id || ""),
    categoryName: String((categoryNameMap && categoryNameMap[row.category_id]) || ""),
    name: String(row.name),
    price: toNumber_(row.price),
    soldCount: soldCount,
    sold: compactNumber_(soldCount),
    rating: clampFloat_(row.rating, 0, 5, 0),
    image: String(row.image || APP.DEFAULTS.IMAGE_PLACEHOLDER),
    description: String(row.description || ""),
    isActive: truthy_(row.is_active),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function upsertCustomer_(name, phone, address, now) {
  var rows = readObjects_("customers");
  for (var i = 0; i < rows.length; i++) {
    if (normalizePhone_(rows[i].phone) === phone) {
      upsertById_("customers", {
        id: rows[i].id,
        name: name,
        phone: phone,
        address: address,
        updated_at: now,
      });
      return rows[i].id;
    }
  }

  var customerId = generateId_("CUS");
  appendObject_("customers", {
    id: customerId,
    name: name,
    phone: phone,
    address: address,
    created_at: now,
    updated_at: now,
  });
  return customerId;
}

function increaseProductSoldCount_(productId, delta, now) {
  var rows = readObjects_("products");
  for (var i = 0; i < rows.length; i++) {
    if (String(rows[i].id) === String(productId)) {
      var next = Math.max(0, toNumber_(rows[i].sold_count) + toNumber_(delta));
      upsertById_("products", {
        id: rows[i].id,
        sold_count: next,
        updated_at: now,
      });
      return;
    }
  }
}

function upsertById_(sheetName, record) {
  var sheet = getSheet_(sheetName);
  var headers = APP.SHEETS[sheetName].headers;
  var idIndex = headers.indexOf("id");
  if (idIndex < 0) throw new Error("Sheet " + sheetName + " must have id header.");

  var data = sheet.getDataRange().getValues();
  if (data.length === 0) throw new Error("Sheet " + sheetName + " has no header.");

  var existingRowIndex = -1;
  var recordId = String(record.id || "");
  for (var i = 1; i < data.length; i++) {
    if (String(data[i][idIndex]) === recordId) {
      existingRowIndex = i + 1;
      break;
    }
  }

  if (existingRowIndex === -1) {
    if (!recordId) record.id = generateId_("ROW");
    if (!record.created_at) record.created_at = nowIso_();
    if (!record.updated_at) record.updated_at = nowIso_();
    appendObject_(sheetName, record);
    return readById_(sheetName, record.id);
  }

  var current = rowToObject_(headers, data[existingRowIndex - 1]);
  var merged = {};
  for (var h = 0; h < headers.length; h++) {
    var header = headers[h];
    merged[header] = record.hasOwnProperty(header) ? record[header] : current[header];
  }
  if (!merged.updated_at) merged.updated_at = nowIso_();

  var rowValues = headers.map(function (headerName) {
    return normalizeCell_(merged[headerName]);
  });
  sheet.getRange(existingRowIndex, 1, 1, headers.length).setValues([rowValues]);

  return merged;
}

function readById_(sheetName, id) {
  var rows = readObjects_(sheetName);
  for (var i = 0; i < rows.length; i++) {
    if (String(rows[i].id) === String(id)) return rows[i];
  }
  return null;
}

function appendObject_(sheetName, obj) {
  var sheet = getSheet_(sheetName);
  var headers = APP.SHEETS[sheetName].headers;
  var row = headers.map(function (h) {
    return normalizeCell_(obj[h]);
  });
  sheet.appendRow(row);
}

function readObjects_(sheetName) {
  var sheet = getSheet_(sheetName);
  var data = sheet.getDataRange().getValues();
  if (data.length <= 1) return [];

  var headers = data[0];
  var rows = [];
  for (var i = 1; i < data.length; i++) {
    var row = data[i];
    if (isEmptyRow_(row)) continue;
    rows.push(rowToObject_(headers, row));
  }
  return rows;
}

function rowToObject_(headers, row) {
  var obj = {};
  for (var i = 0; i < headers.length; i++) {
    obj[String(headers[i])] = row[i];
  }
  return obj;
}

function isEmptyRow_(row) {
  for (var i = 0; i < row.length; i++) {
    if (String(row[i]).trim() !== "") return false;
  }
  return true;
}

function getSpreadsheet_() {
  var props = PropertiesService.getScriptProperties();
  var spreadsheetId = props.getProperty("TOKOKU_SPREADSHEET_ID") || SPREADSHEET_ID;
  if (spreadsheetId && String(spreadsheetId).trim()) {
    return SpreadsheetApp.openById(spreadsheetId);
  }

  var active = SpreadsheetApp.getActiveSpreadsheet();
  if (!active) {
    throw new Error(
      "No active spreadsheet found. Isi SPREADSHEET_ID atau run setSpreadsheetId(spreadsheetId)."
    );
  }
  return active;
}

function upsertSetting_(key, value, updatedAt) {
  var sheet = getSheet_("settings");
  var headers = APP.SHEETS.settings.headers;
  var data = sheet.getDataRange().getValues();
  var now = updatedAt || nowIso_();

  if (data.length <= 1) {
    appendObject_("settings", { key: key, value: value, updated_at: now });
    return;
  }

  for (var i = 1; i < data.length; i++) {
    if (String(data[i][0]) === String(key)) {
      sheet.getRange(i + 1, 1, 1, headers.length).setValues([[key, value, now]]);
      return;
    }
  }

  appendObject_("settings", { key: key, value: value, updated_at: now });
}

function getSheet_(sheetName) {
  var ss = getSpreadsheet_();
  var sheet = ss.getSheetByName(sheetName);
  if (!sheet) {
    throw new Error("Sheet not found: " + sheetName + ". Run setupDatabase() first.");
  }
  return sheet;
}

function ensureSheet_(spreadsheet, sheetName, headers) {
  var sheet = spreadsheet.getSheetByName(sheetName);
  var created = false;
  if (!sheet) {
    sheet = spreadsheet.insertSheet(sheetName);
    created = true;
  }

  var status = created ? "created" : "exists";
  var lastRow = sheet.getLastRow();
  if (lastRow === 0) {
    sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
    sheet.setFrozenRows(1);
    status = created ? "created+header" : "header_written";
  } else {
    var existing = sheet.getRange(1, 1, 1, headers.length).getValues()[0];
    var expected = headers.join("|");
    var actual = existing.map(String).join("|");
    if (expected !== actual) {
      throw new Error("Header mismatch in sheet '" + sheetName + "'. Please align headers then rerun setup.");
    }
    sheet.setFrozenRows(1);
  }

  return status;
}

function hasRequiredSheetsAndHeaders_(spreadsheet) {
  var names = Object.keys(APP.SHEETS);
  for (var i = 0; i < names.length; i++) {
    var sheetName = names[i];
    var sheet = spreadsheet.getSheetByName(sheetName);
    if (!sheet) return false;
    if (sheet.getLastRow() === 0) return false;

    var expected = APP.SHEETS[sheetName].headers;
    var actual = sheet.getRange(1, 1, 1, expected.length).getValues()[0].map(String);
    if (expected.join("|") !== actual.join("|")) return false;
  }
  return true;
}

function parsePostBody_(e) {
  if (!e || !e.postData || !e.postData.contents) return {};
  try {
    return JSON.parse(e.postData.contents);
  } catch (error) {
    throw new Error("Invalid JSON body.");
  }
}

function jsonOutput_(data) {
  return ContentService.createTextOutput(JSON.stringify(data)).setMimeType(ContentService.MimeType.JSON);
}

function successPayload_(data) {
  return {
    ok: true,
    data: data,
    timestamp: nowIso_(),
  };
}

function errorPayload_(error) {
  return {
    ok: false,
    error: String(error && error.message ? error.message : error),
    timestamp: nowIso_(),
  };
}

function buildWaOrderMessage_(order) {
  var lines = [];
  lines.push("[ORDER PROTOCOL - TOKOKU]");
  lines.push("");
  lines.push("*ORDER:* " + order.orderNo);
  lines.push("");
  lines.push("*CLIENT NODE:*");
  lines.push("Name: " + order.customerName);
  lines.push("ID/Contact: " + order.customerPhone);
  lines.push("Location: " + order.customerAddress);
  lines.push("");
  lines.push("*DATA RECORDS:*");

  for (var i = 0; i < order.items.length; i++) {
    var item = order.items[i];
    lines.push(
      String(i + 1) + ". " + item.productName + " (x" + item.qty + ") - " + formatRupiahSimple_(item.subtotal)
    );
  }

  lines.push("");
  lines.push("*TOTAL ALLOCATION: " + formatRupiahSimple_(order.total) + "*");
  lines.push("(Auth: QRIS Static)");
  lines.push("");
  lines.push("Awaiting processing.");

  return lines.join("\n");
}

function compactNumber_(value) {
  var n = Math.max(0, toNumber_(value));
  if (n >= 1000000) return (Math.round((n / 1000000) * 10) / 10).toFixed(1).replace(".0", "") + "m";
  if (n >= 1000) return (Math.round((n / 1000) * 10) / 10).toFixed(1).replace(".0", "") + "k";
  return String(n);
}

function formatRupiahSimple_(num) {
  var n = Math.round(toNumber_(num));
  var s = String(n);
  var out = "";
  while (s.length > 3) {
    out = "." + s.slice(-3) + out;
    s = s.slice(0, -3);
  }
  out = s + out;
  return "Rp " + out;
}

function normalizePhone_(input) {
  var raw = String(input || "").replace(/[^\d]/g, "");
  if (!raw) return "";
  if (raw.indexOf("0") === 0) return "62" + raw.slice(1);
  if (raw.indexOf("62") === 0) return raw;
  return raw;
}

function normalizeCell_(value) {
  if (value === undefined || value === null) return "";
  if (typeof value === "boolean") return value ? "TRUE" : "FALSE";
  return value;
}

function nowIso_() {
  return new Date().toISOString();
}

function generateId_(prefix) {
  return prefix + "-" + Utilities.getUuid();
}

function generateOrderNo_() {
  return (
    "TK-" +
    Utilities.formatDate(new Date(), Session.getScriptTimeZone(), "yyyyMMdd-HHmmss") +
    "-" +
    Math.floor(Math.random() * 900 + 100)
  );
}

function toNumber_(value) {
  var n = Number(value);
  return isNaN(n) ? 0 : n;
}

function clampInt_(value, min, max, fallback) {
  var n = parseInt(value, 10);
  if (isNaN(n)) n = fallback;
  if (n < min) n = min;
  if (n > max) n = max;
  return n;
}

function clampFloat_(value, min, max, fallback) {
  var n = Number(value);
  if (isNaN(n)) n = fallback;
  if (n < min) n = min;
  if (n > max) n = max;
  return n;
}

function truthy_(value) {
  if (typeof value === "boolean") return value;
  var s = String(value || "").toLowerCase().trim();
  return s === "true" || s === "1" || s === "yes" || s === "y";
}
