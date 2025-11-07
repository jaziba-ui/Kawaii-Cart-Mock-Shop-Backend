import express, { json } from "express";
import cors from "cors";
import morgan from "morgan";
import { nanoid } from "nanoid";

const app = express();
const PORT = process.env.PORT || 4000;

app.use(cors());
app.use(express.json());
app.use(morgan("dev"));

const products = [
  { id: "p001", name: "Pastel Bunny Plush", price: 799, image: "bunny_plusie.jpg" },
  { id: "p002", name: "Kawaii Cat Paw Mug", price: 499, image: "Cat_paw_mug.jpg" },
  { id: "p003", name: "Strawberry Milk Notebook", price: 249, image: "strawberry_notebook.jpg" },
  { id: "p004", name: "Cherry Blossom Gel Pen Set (6 pcs)", price: 199, image: "cherry_blossom.jpg" },
  { id: "p005", name: "Mini Duck Desk Lamp", price: 1299, image: "duck_desk.jpg" },
  { id: "p006", name: "Fluffy Bear Phone Case", price: 399, image: "bear_phonecase.jpg" },
  { id: "p007", name: "Cute Panda Headphones", price: 1699, image: "panda_headphones.jpg" },
  { id: "p008", name: "Sakura Desk Mat (Large)", price: 999, image: "desk_mat.jpg" },
  { id: "p009", name: "Kawaii Cloud Pillow", price: 899, image: "cloud_pillow.jpg" },
  { id: "p010", name: "Little Frog Keychain Plush", price: 149, image: "frog_keychain.jpg" },
];

// cart holds productId, qty:
const cart = new Map();

// Helpers
const isPositiveInt = (n) => Number.isInteger(n) && n >= 0 && n <= 1_000_000;

const findProduct = (id) => products.find((p) => p.id === id);

const cartToArray = () =>
  Array.from(cart.entries()).map(([productId, qty]) => ({ productId, qty }));

const hydrateCart = () => {
  const lineItems = cartToArray()
    .map(({ productId, qty }) => {
      const product = findProduct(productId);
      if (!product) return null;

      const lineTotal = product.price * qty;
      return {
        id: product.id,
        name: product.name,
        price: product.price,
        qty,
        lineTotal,
      };
    })
    .filter(Boolean);

  const total = lineItems.reduce((sum, li) => sum + li.lineTotal, 0);
  return { items: lineItems, total };
};


// Routes
// GET /api/products
app.get("/api/products", (_req, res) => {
  res.json({ products });
});

// POST /api/cart
app.post("/api/cart", (req, res) => {
  const { productId, qty } = req.body || {};
  if (typeof productId !== "string") {
    return res.status(400).json({ error: "productId (string) is required" });
  }

  if (!isPositiveInt(qty)) {
    return res.status(400).json({ error: "qty must be an integer >= 0" });
  }

  const product = findProduct(productId);
  if (!product) {
    return res.status(404).json({ error: "Product not found" });
  }

  if (qty === 0) {
    cart.delete(productId);
  } else {
    cart.set(productId, qty);
  }

  return res.status(200).json(hydrateCart());
});

// DELETE /api/cart/:id
app.delete("/api/cart/:id", (req, res) => {
  const id = req.params.id;
  if (!findProduct(id)) {
    return res.status(404).json({ error: "Product not found" });
  }

  cart.delete(id);
  return res.status(200).json(hydrateCart());
});

// GET /api/cart
app.get("/api/cart", (_req, res) => {
  res.json(hydrateCart());
});

// POST /api/checkout
app.post("/api/checkout", (req, res) => {
  const { cartItems, name: customerName, email } = req.body || {};
  if (!Array.isArray(cartItems)) {
    return res.status(400).json({ error: "cartItems must be an array" });
  }

  // validating cart
  let valid = true;
  const normalized = [];
  for (const item of cartItems) {
    if (
      !item ||
      typeof item.productId !== "string" ||
      !isPositiveInt(item.qty)
    ) {
      valid = false;
      break;
    }

    const p = findProduct(item.productId);
    if (!p) {
      valid = false;
      break;
    }
    normalized.push({ product: p, qty: item.qty });
  }
  if (!valid) {
    return res.status(400).json({ error: "Invalid cartItems format/content" });
  }

  const lineItems = normalized.map(({ product, qty }) => ({
    id: product.id,
    name: product.name,
    price: product.price,
    qty,
    lineTotal: product.price * qty,
  }));
  const total = lineItems.reduce((s, li) => s + li.lineTotal, 0);

  const receipt = {
    receiptId: nanoid(10),
    name: typeof customerName === "string" ? customerName : undefined,
    email: typeof email === "string" ? email : undefined,
    items: lineItems,
    total,
    currency: "INR",
    timestamp: new Date().toISOString(),
  };

  //clear after checkout
  cart.clear()

  return res.status(200).json({receipt})
});

//fallback
app.use((req, res) => {
  res.status(404).json({ error: "Not Found" });
});

//error handler
app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(500).json({ error: "Internal Server Error" });
});

app.listen(PORT, () => {
  console.log(`Mock E-Com backend running on http://localhost:${PORT}`);
});
