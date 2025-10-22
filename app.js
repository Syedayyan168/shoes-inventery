// app.js (ES module) — Vanilla JS + Firebase v9 modular
import { initializeApp } from "https://www.gstatic.com/firebasejs/9.22.1/firebase-app.js";
import {
  getFirestore, doc, setDoc, getDoc, collection, addDoc, getDocs, updateDoc, serverTimestamp
} from "https://www.gstatic.com/firebasejs/9.22.1/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyCGBfmNZ6358oK-8SUJB9ERQ76n7zpPNSc",
  authDomain: "shoes-shop-inventory.firebaseapp.com",
  databaseURL: "https://shoes-shop-inventory-default-rtdb.firebaseio.com",
  projectId: "shoes-shop-inventory",
  storageBucket: "shoes-shop-inventory.firebasestorage.app",
  messagingSenderId: "447408773928",
  appId: "1:447408773928:web:7018a5aabc6225d9894e1d"
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

// --- Simple router ---
const main = document.getElementById('main');
const nav = document.getElementById('nav');
nav.addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if(!b) return;
  const view = b.dataset.view;
  if(view) renderView(view);
});

// Directly open product list by default
renderView('productList');

// ---------------- VIEWS ----------------
function renderView(name){
  if(name==='addProduct') return renderAddProduct();
  if(name==='productList') return renderProducts();
  if(name==='billing') return renderBilling();
  if(name==='sales') return renderSales();
  if(name==='lowStock') return renderLowStock();
}

// -------- Add Product --------
function renderAddProduct(){
  main.innerHTML = `
    <div class="card">
      <h3>Add Product (Article + Variants)</h3>
      <label>Article / Code</label><input id="p_article" />
      <label>Product Name</label><input id="p_name" />
      <div id="colors"></div>
      <div style="margin-top:8px">
        <button id="addColor" class="btn">+ Add Color</button>
        <button id="saveProd" class="btn" style="background:#22bb33">Save Product</button>
      </div>
      <p class="muted">Add colors, then sizes & qty. Article will be used as product id. (Price input removed — set price at billing time.)</p>
    </div>
  `;
  document.getElementById('addColor').onclick = ()=> addColorBlock();
  document.getElementById('saveProd').onclick = saveProductFirebase;
  addColorBlock(); // one by default
}

function addColorBlock(color='', sizes=[]){
  const wrap = document.getElementById('colors');
  const card = document.createElement('div'); card.className='card';
  card.innerHTML = `<label>Color</label><input class="c_color" value="${color}" />
    <div class="sizes"></div>
    <div style="margin-top:6px"><button class="addSize btn">+ Add Size</button> <button class="removeColor btn" style="background:#e74c3c">Remove Color</button></div>`;
  wrap.appendChild(card);
  card.querySelector('.addSize').onclick = ()=> addSizeRow(card.querySelector('.sizes'));
  card.querySelector('.removeColor').onclick = ()=> card.remove();
  addSizeRow(card.querySelector('.sizes'));
}

function addSizeRow(container, size='', qty=''){
  const row = document.createElement('div'); row.style='display:flex;gap:8px;margin-top:6px';
  // NOTE: price input removed here per request
  row.innerHTML = `<input class="c_size" placeholder="size e.g. 41" value="${size}" style="flex:1"/><input class="c_qty" placeholder="qty" value="${qty}" style="width:80px"/><button class="btn remove">Remove</button>`;
  row.querySelector('.remove').onclick = ()=> row.remove();
  container.appendChild(row);
}

async function saveProductFirebase(){
  const article = document.getElementById('p_article').value.trim();
  const name = document.getElementById('p_name').value.trim();
  if(!article || !name){ alert('Article & name required'); return; }
  const colorCards = Array.from(document.querySelectorAll('#colors > .card'));
  const variants = [];
  for(const c of colorCards){
    const color = c.querySelector('.c_color').value.trim();
    const rows = c.querySelectorAll('.sizes > div');
    for(const r of rows){
      const size = r.querySelector('.c_size').value.trim();
      const qty = Number(r.querySelector('.c_qty').value||0);
      if(!size) continue;
      const id = `${color}|${size}`;
      // price intentionally not saved — selling price will be entered at billing time
      variants.push({ id, color, size, qty });
    }
  }
  if(variants.length===0){ alert('Add at least one variant'); return; }
  await setDoc(doc(db,'products',article), { article, name, createdAt: serverTimestamp() });
  for(const v of variants){
    await setDoc(doc(db, `products/${article}/variants`, v.id), v);
  }
  alert('Saved product with '+variants.length+' variants');
  renderProducts();
}

// -------- Products list (with search) --------
async function renderProducts(){
  main.innerHTML = `<div class="card"><h3>Products</h3>
    <input id="prodSearch" placeholder="Search by article..." style="margin-bottom:10px;width:100%;padding:6px"/>
    <div id="prodList">Loading...</div></div>`;

  const snaps = await getDocs(collection(db,'products'));
  const wrap = document.getElementById('prodList');
  const allProducts = snaps.docs.map(d=> d.data());

  function showProducts(list){
    wrap.innerHTML = '';
    list.forEach(async p=>{
      const vs = await getDocs(collection(db, `products/${p.article}/variants`));
      const vCount = vs.size;
      const el = document.createElement('div'); el.className='card';
      el.innerHTML = `<strong>${p.article} — ${p.name}</strong><div class="muted">Variants: ${vCount}</div>
        <div style="margin-top:6px"><button class="btn" data-article="${p.article}">Open</button></div>`;
      el.querySelector('button').onclick = ()=> openProductDetail(p.article);
      wrap.appendChild(el);
    });
  }

  // Initially show all
  showProducts(allProducts);

  // Search filter
  document.getElementById('prodSearch').oninput = (e)=>{
    const val = e.target.value.trim().toLowerCase();
    if(!val) return showProducts(allProducts);
    const filtered = allProducts.filter(p=> p.article.toLowerCase().includes(val));
    showProducts(filtered);
  };
}

async function openProductDetail(article){
  main.innerHTML = `<div class="card"><h3>Product ${article}</h3><div id="varList">Loading...</div><div style="margin-top:8px"><button onclick="renderView('productList')" class="btn">Back</button></div></div>`;
  const vs = await getDocs(collection(db, `products/${article}/variants`));
  const list = document.getElementById('varList');
  // price might not exist (we removed it), so show blank if not present
  list.innerHTML = `<table class="table"><thead><tr><th>Color</th><th>Size</th><th>Qty</th><th>Action</th></tr></thead><tbody>${vs.docs.map(d=>{ const v=d.data(); return `<tr data-id="${v.id}"><td>${v.color}</td><td>${v.size}</td><td>${v.qty}</td><td><button class="btn edit">Edit</button></td></tr>` }).join('')}</tbody></table>`;
  list.querySelectorAll('.edit').forEach(btn=>{
    btn.onclick = async (ev)=>{
      const tr = ev.target.closest('tr'); const vid = tr.dataset.id;
      const newQty = prompt('New qty for '+vid, tr.children[2].innerText);
      if(newQty===null) return;
      const vRef = doc(db, `products/${article}/variants`, vid);
      const vSnap = await getDoc(vRef);
      if(vSnap.exists()){
        await setDoc(vRef, {...vSnap.data(), qty:Number(newQty)});
        openProductDetail(article);
      }
    };
  });
}

let CART = [];
let VARIANTS = [];

// ----------------- Billing Form -----------------
function renderBilling() {
  main.innerHTML = `
    <h2>Billing</h2>
    <input id="bArticle" placeholder="Article Number" />
    <select id="bColor" disabled>
      <option value="">Select Color</option>
    </select>
    <select id="bSize" disabled>
      <option value="">Select Size</option>
    </select>
    <input id="bQty" type="number" placeholder="Qty" />
    <input id="bSellPrice" type="number" placeholder="Selling Price (per unit)" />
    <input id="bSeller" placeholder="Seller Name" />
    <button id="addCart">Add to Cart</button>
    <div id="cart"></div>
    <button id="checkout">Checkout</button>
    <p class="muted">Enter the price at which the item is sold and the seller name. Selling price will appear on the receipt.</p>
  `;

  document.getElementById("addCart").onclick = addToCart;
  document.getElementById("checkout").onclick = checkout;

  // Add listeners for dynamic article/color selection
  setupDynamicDropdowns();
}

// ----------------- Dropdown Logic -----------------
function setupDynamicDropdowns() {
  const bArticle = document.getElementById("bArticle");
  const bColor = document.getElementById("bColor");
  const bSize = document.getElementById("bSize");

  // Load variants when article changes
  bArticle.addEventListener("change", async () => {
    const article = bArticle.value.trim();
    if (!article) return;

    const vars = await getDocs(collection(db, `products/${article}/variants`));
    VARIANTS = [];
    const colors = new Set();

    vars.forEach(v => {
      const vd = v.data();
      // variant docs stored with id as key, ensure id included
      VARIANTS.push({ ...vd, id: v.id });
      colors.add(vd.color);
    });

if (VARIANTS.length === 0) {
  // Manual entry fallback
  const colorInput = document.createElement("input");
  colorInput.id = "bColor";
  colorInput.placeholder = "Enter Color";

  const sizeInput = document.createElement("input");
  sizeInput.id = "bSize";
  sizeInput.placeholder = "Enter Size";

  bColor.replaceWith(colorInput);
  bSize.replaceWith(sizeInput);

  // Also add manual product name input if not exists
  if (!document.getElementById("bProdName")) {
    const prodNameInput = document.createElement("input");
    prodNameInput.id = "bProdName";
    prodNameInput.placeholder = "Enter Product Name";
    bArticle.insertAdjacentElement("afterend", prodNameInput);
  }

  return;
}

    // Populate color dropdown
    bColor.innerHTML = `<option value="">Select Color</option>`;
    colors.forEach(c => {
      bColor.innerHTML += `<option value="${c}">${c}</option>`;
    });
    bColor.disabled = false;

    // Reset size
    bSize.innerHTML = `<option value="">Select Size</option>`;
    bSize.disabled = true;
  });

  // Load sizes when color changes
  bColor.addEventListener("change", () => {
    const color = bColor.value;
    const sizes = new Set(
      VARIANTS.filter(v => v.color === color).map(v => v.size)
    );

    bSize.innerHTML = `<option value="">Select Size</option>`;
    sizes.forEach(s => {
      bSize.innerHTML += `<option value="${s}">${s}</option>`;
    });
    bSize.disabled = false;
  });
}

// ----------------- Add to Cart -----------------
async function addToCart() {
  const article = document.getElementById("bArticle").value.trim();
  const color = document.getElementById("bColor").value.trim();
  const size = document.getElementById("bSize").value.trim();
  const qty = +document.getElementById("bQty").value;
  const sellingPrice = Number(document.getElementById("bSellPrice").value);
  const sellerName = document.getElementById("bSeller").value.trim();

  if (!article || !color || !size || !qty || !sellingPrice || !sellerName) {
    return alert("Please fill all fields properly (including selling price and seller name).");
  }

  let variant = VARIANTS.find(v => v.color === color && v.size === size);
  let variantExists = !!variant;

  let productName = "";

  if (!variantExists) {
    // Manual entry
    variant = {
      id: `${color}|${size}`,
      color,
      size
    };
    const prodNameInput = document.getElementById("bProdName");
    productName = prodNameInput ? prodNameInput.value.trim() : "";
    if (!productName) {
      return alert("Please enter product name for manual entry");
    }
  }

  const existing = CART.find(
    c => c.article === article && c.color === color && c.size === size && c.price === sellingPrice
  );

  if (existing) {
    existing.qty += qty;
  } else {
    CART.push({
      article,
      name: productName, // <- will be used for unsaved products
      variantId: variant.id,
      color,
      size,
      qty,
      price: sellingPrice,
      seller: sellerName,
      isManual: !variantExists
    });
  }


  renderCart();

  document.getElementById("bQty").value = "";
  document.getElementById("bSellPrice").value = "";
}

// ----------------- Render Cart -----------------
function renderCart() {
  if (!CART.length) {
    main.querySelector("#cart").innerHTML = `<p>No items in cart</p>`;
    return;
  }

  let html = `<h3>Cart</h3><table border="1" style="width:100%; border-collapse:collapse;">
    <tr><th>Item</th><th>Qty</th><th>Price</th><th>Total</th></tr>`;

  CART.forEach(c => {
    html += `<tr>
      <td>${c.article} (${c.color}/${c.size})<div class="muted">Seller: ${c.seller}</div></td>
      <td>${c.qty}</td>
      <td>${c.price}</td>
      <td>${(c.qty * c.price).toFixed(2)}</td>
    </tr>`;
  });

  const total = CART.reduce((s, i) => s + i.qty * i.price, 0);
  html += `<tr><td colspan="3"><strong>Grand Total</strong></td><td><strong>${total.toFixed(2)}</strong></td></tr>`;
  html += `</table>`;

  main.querySelector("#cart").innerHTML = html;
}

// ----------------- Checkout + Receipt -----------------
async function checkout() {
  if (!CART.length) return alert("Cart empty");

  const saleSeller = CART[0].seller || "";

  const items = [];

  for (const c of CART) {
    // Check if product exists
    let productName = "";
    const prodRef = doc(db, "products", c.article);
    const prodSnap = await getDoc(prodRef);

    if (prodSnap.exists()) {
      productName = prodSnap.data().name || "";
    } else {
      productName = c.name || "(Unsaved Product)";
    }

    items.push({
      article: c.article || "(Unknown Article)",
      name: productName || "(Unnamed Product)",
      variantId: c.variantId,
      color: c.color,
      size: c.size,
      qty: c.qty,
      price: c.price,
      seller: c.seller,
      existsInDB: prodSnap.exists()
    });
  }

  const total = items.reduce((s, i) => s + i.qty * i.price, 0);
  const saleDoc = {
    date: new Date().toLocaleString(),
    total,
    items,
    invoice_no: "INV-" + Date.now(),
    seller: saleSeller,
    createdAt: serverTimestamp()
  };

  await addDoc(collection(db, "sales"), saleDoc);

  // ↓ Update stock only if product/variant exists
  for (const it of items) {
    if (!it.existsInDB) continue;

    const vRef = doc(db, `products/${it.article}/variants`, it.variantId);
    const vSnap = await getDoc(vRef);
    if (vSnap.exists()) {
      const cur = vSnap.data();
      await updateDoc(vRef, { qty: (cur.qty || 0) - it.qty });
    }
  }

  // Generate receipt
  let receiptHTML = `
  <div id="receipt">
    <h2 class="shop-name">Z.A Shoes</h2>
    <p class="shop-info">
      Shop # A-3-C, UK Square, Water Pump Karachi<br>
      Phone: 0312-3348727
    </p>
    <hr>
    <p class="receipt-date">Date: <strong>${saleDoc.date}</strong></p>
    <p class="receipt-seller">Seller: <strong>${saleDoc.seller}</strong></p>
    <table class="receipt-table" style="width:100%; border-collapse:collapse;">
      <thead>
        <tr>
          <th style="text-align:left">QTY</th>
          <th style="text-align:left">ITEM</th>
          <th style="text-align:right">AMT</th>
        </tr>
      </thead>
      <tbody>`;

  items.forEach(it => {
    receiptHTML += `
        <tr>
          <td style="vertical-align:top">${it.qty}</td>
          <td style="vertical-align:top">
            ${it.name}<br>
            <span class="muted">(${it.article} / ${it.color}/${it.size})</span>
            ${!it.existsInDB ? '<div class="muted" style="color:red">[Unsaved Item]</div>' : ''}
          </td>
          <td style="text-align:right;vertical-align:top">${(it.qty * it.price).toFixed(2)}</td>
        </tr>`;
  });

  receiptHTML += `
      </tbody>
    </table>
    <hr>
    <table class="totals" style="width:100%; border-collapse:collapse;">
      <tr>
        <td><strong>Total</strong></td>
        <td class="right" style="text-align:right"><strong>${total.toFixed(2)}</strong></td>
      </tr>
      <tr>
        <td>Cash</td>
        <td class="right" style="text-align:right">______</td>
      </tr>
      <tr>
        <td>Change</td>
        <td class="right" style="text-align:right">______</td>
      </tr>
    </table>
    <hr>
    <p class="thankyou">THANK YOU FOR SHOPPING!</p>
  </div>

  <div class="print-btn">
    <button onclick="printReceipt()">🖨 Print</button>
  </div>
  `;

  main.innerHTML = receiptHTML;
  CART = [];
  renderCart();
}

window.printReceipt = function () {
  const receipt = document.getElementById("receipt").innerHTML;
  const w = window.open("", "PrintReceipt");
  w.document.write(`<html><body>${receipt}</body></html>`);
  w.document.close();
  w.focus();
  w.print();
  w.close();
};

// -------- Sales list --------
async function renderSales() {
  main.innerHTML = `<div class="card"><h3>Sales</h3><div id="salesList">Loading...</div></div>`;
  const snaps = await getDocs(collection(db, 'sales'));
  const list = document.getElementById('salesList');
  list.innerHTML = '';

  snaps.docs
    .sort((a, b) => {
      const ad = a.data().date || "";
      const bd = b.data().date || "";
      return bd.localeCompare(ad);
    })
    .forEach(snap => {
      const s = snap.data();
      const el = document.createElement('div');
      el.className = 'card';

      const formattedDate = s.date || '';

      let totalAmount = 0;

      // Items rows
      let itemsHtml = s.items.map(i => {
        let itemTotal = (i.price || 0) * (i.qty || 1);
        totalAmount += itemTotal;
        return `
          <div class="sale-item">
            <div class="item-name"><strong>${i.name || '(No Name)'}</strong></div>
            <div class="item-center">${i.article} (${i.color}/${i.size}) × ${i.qty} — Seller: ${i.seller || '-'}</div>
            <div class="item-price">Rs. ${itemTotal}</div>
          </div>
        `;
      }).join('');

      // Card output
      el.innerHTML = `
        <div class="sale-header"><strong>${formattedDate}</strong> <div class="muted">Invoice: ${s.invoice_no || ''} Seller: ${s.seller || ''}</div></div>
        ${itemsHtml}
        <div class="sale-total">Total: Rs. ${totalAmount}</div>
      `;

      list.appendChild(el);
    });
}


// -------- Low stock --------
async function renderLowStock(){
  main.innerHTML = `<div class="card"><h3>Low Stock</h3><div id="lowList">Loading...</div></div>`;
  const threshold = 5;
  const pSnaps = await getDocs(collection(db,'products'));
  const out = [];
  for(const p of pSnaps.docs){
    const vs = await getDocs(collection(db, `products/${p.id}/variants`));
    vs.docs.forEach(d=> { const v=d.data(); if((v.qty||0) <= threshold) out.push({ product:p.id, ...v }); });
  }
  const list = document.getElementById('lowList');
  if(out.length===0) list.innerHTML = '<div class="muted">No low stock items</div>';
  else list.innerHTML = out.map(x=>`<div class="card">${x.product} — ${x.color}/${x.size} — Qty: ${x.qty}</div>`).join('');
}

// Helper
window.renderView = renderView;
window.CART = CART;
window.VARIANTS = VARIANTS;