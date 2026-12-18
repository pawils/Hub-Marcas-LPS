// public/js/rapunzel.js
// Landing exclusiva de la Colección Rapunzel para campañas de Meta Ads

(function () {
  'use strict';

  var CART_STORAGE_KEY = 'artesanitas_cart_v1';
  var allRapunzel = [];
  var activeFilter = 'all';

  function escapeHtml(str) {
    return String(str == null ? '' : str).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function cleanTitle(str) {
    return String(str || '').replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\uFE0F\u200D]/gu, '').replace(/\s+/g, ' ').trim();
  }

  function loadCart() {
    try {
      var raw = localStorage.getItem(CART_STORAGE_KEY);
      var parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed.filter(function (i) { return i && i.slug && i.cantidad > 0 && i.modalidad !== 'reserva'; }) : [];
    } catch (e) {
      return [];
    }
  }

  function saveCart(items) {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(items));
    } catch (e) {}
  }

  function updateCartUI() {
    var cart = loadCart();
    var count = cart.reduce(function (s, i) { return s + Number(i.cantidad || 1); }, 0);
    var subtotal = cart.reduce(function (s, i) { return s + (Number(i.precio || 0) * Number(i.cantidad || 1)); }, 0);

    var countEl = document.getElementById('rap-cart-count');
    if (countEl) countEl.textContent = String(count);

    var subEl = document.getElementById('rap-cart-subtotal');
    if (subEl) subEl.textContent = 'S/ ' + subtotal.toFixed(2);

    var listEl = document.getElementById('rap-cart-items');
    if (!listEl) return;

    if (cart.length === 0) {
      listEl.innerHTML = '<div class="text-center py-10 text-xs text-[#8C7A6B]">Tu carrito está vacío. Agrega una taza Rapunzel para comprar ahora.</div>';
      return;
    }

    listEl.innerHTML = cart.map(function (item) {
      var img = item.imagen || '/imagenes/Artesanitas/logo_artesanitas.peru.jpg';
      return '<div class="flex items-center gap-3 p-3 rounded-2xl border border-[#EBE5DE] bg-[#F9F6F0]/60">' +
        '<img src="' + escapeHtml(img) + '" alt="' + escapeHtml(item.nombre) + '" class="w-14 h-14 rounded-xl object-cover border border-[#D5C9BD] shrink-0">' +
        '<div class="min-w-0 flex-1">' +
        '<div class="font-bold text-xs text-[#4A3C31] line-clamp-2">' + escapeHtml(item.nombre) + '</div>' +
        '<div class="text-xs font-bold text-[#B87352] mt-0.5">S/ ' + Number(item.precio || 0).toFixed(2) + '</div>' +
        '<div class="flex items-center gap-2 mt-1.5">' +
        '<button type="button" data-cart-step="-1" data-cart-slug="' + escapeHtml(item.slug) + '" class="w-6 h-6 rounded-full border border-[#D5C9BD] bg-white text-xs font-bold cursor-pointer">-</button>' +
        '<span class="text-xs font-bold min-w-[16px] text-center">' + Number(item.cantidad || 1) + '</span>' +
        '<button type="button" data-cart-step="1" data-cart-slug="' + escapeHtml(item.slug) + '" class="w-6 h-6 rounded-full border border-[#D5C9BD] bg-white text-xs font-bold cursor-pointer">+</button>' +
        '<button type="button" data-cart-del="' + escapeHtml(item.slug) + '" class="ml-auto text-[11px] text-red-600 hover:underline cursor-pointer">Quitar</button>' +
        '</div></div></div>';
    }).join('');

    listEl.querySelectorAll('[data-cart-step]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var slug = btn.getAttribute('data-cart-slug');
        var step = parseInt(btn.getAttribute('data-cart-step'), 10);
        var items = loadCart();
        var found = items.find(function (x) { return x.slug === slug; });
        if (!found) return;
        found.cantidad = Math.max(0, Number(found.cantidad || 1) + step);
        items = items.filter(function (x) { return x.cantidad > 0; });
        saveCart(items);
        updateCartUI();
      });
    });

    listEl.querySelectorAll('[data-cart-del]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var slug = btn.getAttribute('data-cart-del');
        var items = loadCart().filter(function (x) { return x.slug !== slug; });
        saveCart(items);
        updateCartUI();
      });
    });
  }

  function addToCart(prod, openDrawer) {
    var items = loadCart();
    var precioEf = (prod.precio_oferta && Number(prod.precio_oferta) > 0 && Number(prod.precio_oferta) < Number(prod.precio))
      ? Number(prod.precio_oferta)
      : Number(prod.precio || 0);
    var img = (Array.isArray(prod.imagenes) && prod.imagenes[0]) || '/imagenes/Artesanitas/logo_artesanitas.peru.jpg';
    var existing = items.find(function (x) { return x.slug === prod.slug; });
    if (existing) {
      existing.cantidad = Number(existing.cantidad || 1) + 1;
      existing.precio = precioEf;
      existing.nombre = cleanTitle(prod.nombre);
      existing.imagen = img;
    } else {
      items.push({
        slug: prod.slug,
        sku: prod.sku || '',
        nombre: cleanTitle(prod.nombre),
        precio: precioEf,
        cantidad: 1,
        imagen: img,
        modalidad: 'compra_directa'
      });
    }
    saveCart(items);
    updateCartUI();

    if (typeof window.fbq === 'function') {
      try {
        window.fbq('track', 'AddToCart', {
          content_ids: [prod.sku || prod.slug],
          content_name: cleanTitle(prod.nombre),
          content_type: 'product',
          value: precioEf,
          currency: 'PEN'
        });
      } catch (e) {}
    }

    if (openDrawer) {
      var drawer = document.getElementById('rap-cart-drawer');
      if (drawer) drawer.classList.remove('hidden');
    }
  }

  function openQuickView(prod) {
    var modal = document.getElementById('rap-qv-modal');
    if (!modal || !prod) return;
    var imgs = Array.isArray(prod.imagenes) && prod.imagenes.length > 0
      ? prod.imagenes
      : ['/imagenes/Artesanitas/logo_artesanitas.peru.jpg'];
    var mainImg = document.getElementById('rap-qv-img');
    var thumbsEl = document.getElementById('rap-qv-thumbs');
    if (mainImg) mainImg.src = imgs[0];
    if (thumbsEl) {
      thumbsEl.innerHTML = imgs.length > 1
        ? imgs.map(function (src, idx) {
          return '<button type="button" data-qv-src="' + escapeHtml(src) + '" class="w-12 h-12 rounded-xl overflow-hidden border-2 ' + (idx === 0 ? 'border-[#B87352]' : 'border-white') + ' cursor-pointer">' +
            '<img src="' + escapeHtml(src) + '" class="w-full h-full object-cover"></button>';
        }).join('')
        : '';
      thumbsEl.querySelectorAll('[data-qv-src]').forEach(function (b) {
        b.addEventListener('click', function () {
          if (mainImg) mainImg.src = b.getAttribute('data-qv-src');
        });
      });
    }

    var nombre = cleanTitle(prod.nombre);
    var precioEf = (prod.precio_oferta && Number(prod.precio_oferta) > 0 && Number(prod.precio_oferta) < Number(prod.precio))
      ? Number(prod.precio_oferta)
      : Number(prod.precio || 0);
    var stockNum = Number(prod.stock_actual || 0);
    var permiteSinStock = prod.vender_sin_stock === true || prod.politica_sin_stock === 'preventa';

    document.getElementById('rap-qv-sku').textContent = prod.sku ? ('SKU ' + prod.sku) : 'Colección Rapunzel';
    document.getElementById('rap-qv-title').textContent = nombre;
    document.getElementById('rap-qv-price').innerHTML = (prod.precio_oferta && Number(prod.precio_oferta) > 0 && Number(prod.precio_oferta) < Number(prod.precio))
      ? 'S/ ' + precioEf.toFixed(2) + ' <span class="text-sm text-[#8C7A6B] line-through font-normal">S/ ' + Number(prod.precio).toFixed(2) + '</span>'
      : 'S/ ' + precioEf.toFixed(2);
    document.getElementById('rap-qv-desc').textContent = prod.descripcion || 'Taza artesanal de cerámica pintada a mano. Ideal para bebidas calientes y regalo especial.';
    document.getElementById('rap-qv-size').textContent = prod.tamano_dimensiones || '12 oz (350 ml) · Cerámica artesanal';
    document.getElementById('rap-qv-color').textContent = prod.color || 'Esmaltado artesanal pintado a mano';

    var actEl = document.getElementById('rap-qv-actions');
    if (actEl) {
      if (stockNum > 0) {
        actEl.innerHTML =
          '<button type="button" id="rap-qv-buy" class="w-full py-3 rounded-full bg-[#B87352] hover:bg-[#A36244] text-white text-sm font-bold cursor-pointer">Comprar Ahora (S/ ' + precioEf.toFixed(2) + ')</button>' +
          '<button type="button" id="rap-qv-add" class="w-full py-2.5 rounded-full border border-[#4A3C31] text-[#4A3C31] hover:bg-[#F9F6F0] text-xs font-bold cursor-pointer">+ Agregar al Carrito</button>';
        document.getElementById('rap-qv-buy').addEventListener('click', function () {
          addToCart(prod, false);
          window.location.href = '/checkout';
        });
        document.getElementById('rap-qv-add').addEventListener('click', function () {
          modal.classList.add('hidden');
          addToCart(prod, true);
        });
      } else if (permiteSinStock) {
        actEl.innerHTML = '<a href="/pedido?producto=' + encodeURIComponent(prod.slug) + '" class="block w-full text-center py-3 rounded-full bg-[#4A3C31] hover:bg-[#322821] text-white text-sm font-bold">Reservar con S/ 30.00 →</a>';
      } else {
        actEl.innerHTML = '<button type="button" disabled class="w-full py-3 rounded-full bg-gray-200 text-gray-500 text-sm font-bold cursor-not-allowed">Agotado temporalmente</button>';
      }
    }

    modal.classList.remove('hidden');
  }

  function renderGrid() {
    var grid = document.getElementById('rapunzel-grid');
    var empty = document.getElementById('rapunzel-empty');
    var countEl = document.getElementById('rap-count-label');
    if (!grid) return;

    var lista = allRapunzel.filter(function (p) {
      var stockNum = Number(p.stock_actual || 0);
      var permiteSinStock = p.vender_sin_stock === true || p.politica_sin_stock === 'preventa';
      if (activeFilter === 'stock') return stockNum > 0;
      if (activeFilter === 'plato') return /plato/i.test(p.nombre || '') || /plato/i.test(p.slug || '');
      if (activeFilter === 'reserva') return stockNum <= 0 && permiteSinStock;
      return true;
    });

    if (countEl) countEl.textContent = lista.length + ' modelos disponibles';
    if (empty) empty.classList.toggle('hidden', lista.length > 0);

    grid.innerHTML = lista.map(function (p) {
      var img = (Array.isArray(p.imagenes) && p.imagenes[0]) || '/imagenes/Artesanitas/logo_artesanitas.peru.jpg';
      var nombre = cleanTitle(p.nombre);
      var stockNum = Number(p.stock_actual || 0);
      var permiteSinStock = p.vender_sin_stock === true || p.politica_sin_stock === 'preventa';
      var precioEf = (p.precio_oferta && Number(p.precio_oferta) > 0 && Number(p.precio_oferta) < Number(p.precio))
        ? Number(p.precio_oferta)
        : Number(p.precio || 0);

      var statusBadge = stockNum > 0
        ? '<span class="bg-[#137333] text-white text-[10px] font-bold px-2.5 py-1 rounded-full shadow-xs">Stock inmediato (' + stockNum + ')</span>'
        : (permiteSinStock
          ? '<span class="bg-[#742284] text-white text-[10px] font-bold px-2.5 py-1 rounded-full shadow-xs">A Pedido · Reserva S/ 30</span>'
          : '<span class="bg-[#4A3C31] text-white text-[10px] font-bold px-2.5 py-1 rounded-full shadow-xs">Agotado</span>');

      var actionHtml = '';
      if (stockNum > 0) {
        actionHtml =
          '<div class="grid grid-cols-2 gap-2 pt-2">' +
          '<button type="button" data-rap-add="' + escapeHtml(p.slug) + '" class="py-2.5 px-3 rounded-xl border border-[#4A3C31] text-[#4A3C31] hover:bg-[#F9F6F0] text-xs font-bold cursor-pointer">+ Carrito</button>' +
          '<button type="button" data-rap-buy="' + escapeHtml(p.slug) + '" class="py-2.5 px-3 rounded-xl bg-[#B87352] hover:bg-[#A36244] text-white text-xs font-bold cursor-pointer">Comprar</button>' +
          '</div>';
      } else if (permiteSinStock) {
        actionHtml =
          '<div class="pt-2">' +
          '<a href="/pedido?producto=' + encodeURIComponent(p.slug) + '" class="block w-full text-center py-2.5 px-3 rounded-xl bg-[#4A3C31] hover:bg-[#322821] text-white text-xs font-bold">Reservar con S/ 30.00 →</a>' +
          '</div>';
      } else {
        actionHtml = '<div class="pt-2"><button type="button" disabled class="w-full py-2.5 rounded-xl bg-gray-100 text-gray-400 text-xs font-bold cursor-not-allowed">Agotado</button></div>';
      }

      return '<article class="bg-white rounded-3xl border border-[#EBE5DE] overflow-hidden shadow-2xs hover:shadow-md transition-all flex flex-col">' +
        '<div data-rap-qv="' + escapeHtml(p.slug) + '" class="relative aspect-square bg-[#F4ECE3] overflow-hidden cursor-pointer group">' +
        '<img src="' + escapeHtml(img) + '" alt="' + escapeHtml(nombre) + '" loading="lazy" onerror="this.onerror=null;this.src=\'/imagenes/Artesanitas/logo_artesanitas.peru.jpg\';" class="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300">' +
        '<div class="absolute top-3 left-3">' + statusBadge + '</div>' +
        '</div>' +
        '<div class="p-4 flex-1 flex flex-col justify-between gap-2">' +
        '<div>' +
        '<div class="text-[10px] font-mono text-[#8C7A6B]">' + (p.sku ? 'SKU ' + escapeHtml(p.sku) : 'Colección Rapunzel') + '</div>' +
        '<h3 data-rap-qv="' + escapeHtml(p.slug) + '" class="font-serif font-bold text-base text-[#4A3C31] leading-snug mt-0.5 cursor-pointer hover:text-[#B87352]">' + escapeHtml(nombre) + '</h3>' +
        '<div class="flex items-baseline gap-2 mt-1.5">' +
        '<span class="text-lg font-extrabold text-[#B87352]">S/ ' + precioEf.toFixed(2) + '</span>' +
        ((p.precio_oferta && Number(p.precio_oferta) > 0 && Number(p.precio_oferta) < Number(p.precio))
          ? '<span class="text-xs text-[#8C7A6B] line-through">S/ ' + Number(p.precio).toFixed(2) + '</span>'
          : '') +
        '</div>' +
        '</div>' +
        actionHtml +
        '</div>' +
        '</article>';
    }).join('');

    grid.querySelectorAll('[data-rap-qv]').forEach(function (el) {
      el.addEventListener('click', function () {
        var slug = el.getAttribute('data-rap-qv');
        var prod = allRapunzel.find(function (x) { return x.slug === slug; });
        if (prod) openQuickView(prod);
      });
    });

    grid.querySelectorAll('[data-rap-add]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var slug = btn.getAttribute('data-rap-add');
        var prod = allRapunzel.find(function (x) { return x.slug === slug; });
        if (prod) addToCart(prod, true);
      });
    });

    grid.querySelectorAll('[data-rap-buy]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var slug = btn.getAttribute('data-rap-buy');
        var prod = allRapunzel.find(function (x) { return x.slug === slug; });
        if (prod) {
          addToCart(prod, false);
          window.location.href = '/checkout';
        }
      });
    });
  }

  function esProductoRapunzel(p) {
    var col = String(p.coleccion || '').toLowerCase();
    var slug = String(p.slug || '').toLowerCase();
    var nom = String(p.nombre || '').toLowerCase();
    return /rapunzel/.test(col) || /rapunzel|palo-rosa|morada-full|morada-con-lineas|taza-rosada/.test(slug) || /rapunzel/.test(nom);
  }

  async function cargarColeccionRapunzel() {
    try {
      var res = await fetch('/api/negocios/artesanitas/productos');
      var data = await res.json();
      var productos = (data && data.productos) || [];
      allRapunzel = productos.filter(esProductoRapunzel);
      renderGrid();
    } catch (e) {
      var countEl = document.getElementById('rap-count-label');
      if (countEl) countEl.textContent = 'Error cargando colección';
    }
  }

  document.addEventListener('DOMContentLoaded', function () {
    updateCartUI();
    cargarColeccionRapunzel();

    document.querySelectorAll('.rap-filter-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        activeFilter = btn.getAttribute('data-rap-filter') || 'all';
        document.querySelectorAll('.rap-filter-btn').forEach(function (b) {
          var isAct = b === btn;
          b.className = 'rap-filter-btn shrink-0 px-4 py-2 rounded-full text-xs font-bold cursor-pointer transition-colors ' +
            (isAct ? 'bg-[#4A3C31] text-white' : 'bg-white border border-[#D5C9BD] text-[#4A3C31] hover:bg-[#F1EDE7]');
        });
        renderGrid();
      });
    });

    var drawer = document.getElementById('rap-cart-drawer');
    var cartBtn = document.getElementById('rap-cart-btn');
    var cartClose = document.getElementById('rap-cart-close');
    if (cartBtn && drawer) cartBtn.addEventListener('click', function () { drawer.classList.remove('hidden'); });
    if (cartClose && drawer) cartClose.addEventListener('click', function () { drawer.classList.add('hidden'); });
    if (drawer) {
      drawer.addEventListener('click', function (e) {
        if (e.target === drawer) drawer.classList.add('hidden');
      });
    }

    var qvModal = document.getElementById('rap-qv-modal');
    var qvClose = document.getElementById('rap-qv-close');
    if (qvClose && qvModal) qvClose.addEventListener('click', function () { qvModal.classList.add('hidden'); });
    if (qvModal) {
      qvModal.addEventListener('click', function (e) {
        if (e.target === qvModal || e.target.hasAttribute('data-rap-qv-backdrop')) qvModal.classList.add('hidden');
      });
    }
  });
})();
