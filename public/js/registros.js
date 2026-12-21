// public/artesanitas/js/registros.js
// Lógica modular del panel de gestión de Artesanitas Perú (Talleres, Registros, Pedidos y Catálogo)
(function () {
  const NEGOCIO = 'artesanitas';
  const STORAGE_KEY = 'artesanitas_panel_token';

  function escapeHtml(str) {
    return String(str ?? '').replace(/[&<>"']/g, (c) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[c]));
  }

  // Mostrar/ocultar contraseña
  document.querySelectorAll('.toggle-password-link').forEach(btn => {
    const input = document.getElementById(btn.dataset.target);
    if (!input) return;
    btn.addEventListener('click', () => {
      const showing = input.type === 'text';
      input.type = showing ? 'password' : 'text';
      btn.setAttribute('aria-pressed', String(!showing));
      btn.textContent = showing ? 'Mostrar contraseña' : 'Ocultar contraseña';
    });
  });

  const keyGate = document.getElementById('key-gate');
  const panel = document.getElementById('panel');
  const usernameInput = document.getElementById('username-input');
  const keyInput = document.getElementById('key-input');
  const keyError = document.getElementById('key-error');
  const keySubmit = document.getElementById('key-submit');

  function apiUrl(path) {
    return `/api/negocios/${NEGOCIO}${path}`;
  }

  let sesionExpiradaEnCurso = false;
  let cargandoPanelInicial = false;

  function volverALogin() {
    localStorage.removeItem(STORAGE_KEY);
    if (panel) panel.classList.add('hidden');
    if (keyGate) keyGate.classList.remove('hidden');
    if (keyInput) keyInput.value = '';
    if (usernameInput) usernameInput.focus();
  }

  async function apiFetch(path, options = {}) {
    const token = localStorage.getItem(STORAGE_KEY);
    if (!token) {
      volverALogin();
      throw new Error('No autenticado');
    }
    const res = await fetch(apiUrl(path), {
      ...options,
      headers: { ...(options.headers || {}), 'Authorization': `Bearer ${token}` }
    });
    if (res.status === 401) {
      volverALogin();
      if (!sesionExpiradaEnCurso) {
        sesionExpiradaEnCurso = true;
        try {
          await window.LpsModal.alert({
            title: 'Sesión expirada',
            message: 'Tu sesión expiró. Vuelve a ingresar.',
            type: 'warning'
          });
        } finally {
          sesionExpiradaEnCurso = false;
          if (usernameInput) usernameInput.focus();
        }
      }
      throw new Error('No autenticado');
    }
    return res;
  }

  function mostrarPanel(negocioNombre) {
    if (keyGate) keyGate.classList.add('hidden');
    if (panel) panel.classList.remove('hidden');
    if (negocioNombre && document.getElementById('panel-negocio-nombre')) {
      document.getElementById('panel-negocio-nombre').textContent = negocioNombre;
    }
    cargandoPanelInicial = true;
    try {
      if (window.LpsErp && typeof window.LpsErp.applyHashRoute === 'function') {
        window.LpsErp.applyHashRoute();
      }
    } finally {
      cargandoPanelInicial = false;
    }
    loadTalleres();
    loadRegistros();
    loadPedidos();
    loadArtesanos();
    loadBiResumen();
    loadInventario();
    loadProductos();
    loadReclamacionesAdmin();
  }

  async function login(username, password) {
    if (keyError) keyError.classList.add('hidden');
    try {
      const res = await fetch('/api/negocios/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password })
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        if (keyError) {
          keyError.textContent = data.message || 'Usuario o contraseña incorrectos.';
          keyError.classList.remove('hidden');
        }
        return;
      }
      localStorage.setItem(STORAGE_KEY, data.token);
      mostrarPanel(data.negocioNombre);
    } catch {
      if (keyError) {
        keyError.textContent = 'Error de conexión.';
        keyError.classList.remove('hidden');
      }
    }
  }

  if (keySubmit) {
    keySubmit.addEventListener('click', () => {
      const username = usernameInput ? usernameInput.value.trim() : '';
      const password = keyInput ? keyInput.value : '';
      if (username && password) login(username, password);
    });
  }
  [usernameInput, keyInput].forEach(el => {
    if (el) el.addEventListener('keypress', (e) => { if (e.key === 'Enter' && keySubmit) keySubmit.click(); });
  });

  const btnCerrarSesion = document.getElementById('btn-cerrar-sesion');
  if (btnCerrarSesion) {
    btnCerrarSesion.addEventListener('click', () => {
      volverALogin();
    });
  }

  // ── Tabs & Shell Minimalista ──
  const tabBtnOverview = document.getElementById('tab-btn-overview');
  const tabBtnTalleres = document.getElementById('tab-btn-talleres');
  const tabBtnRegistros = document.getElementById('tab-btn-registros');
  const tabBtnPedidos = document.getElementById('tab-btn-pedidos');
  const tabBtnBi = document.getElementById('tab-btn-bi');
  const tabBtnInventario = document.getElementById('tab-btn-inventario');
  const tabBtnProductos = document.getElementById('tab-btn-productos');
  const tabBtnReclamaciones = document.getElementById('tab-btn-reclamaciones');
  const tabOverview = document.getElementById('tab-overview');
  const tabTalleres = document.getElementById('tab-talleres');
  const tabRegistros = document.getElementById('tab-registros');
  const tabPedidos = document.getElementById('tab-pedidos');
  const tabBi = document.getElementById('tab-bi');
  const tabInventario = document.getElementById('tab-inventario');
  const tabProductos = document.getElementById('tab-productos');
  const tabReclamaciones = document.getElementById('tab-reclamaciones');

  const erpSidebar = document.getElementById('erp-sidebar');
  const erpSidebarBackdrop = document.getElementById('erp-sidebar-backdrop');
  const btnErpMobileSidebar = document.getElementById('btn-erp-mobile-sidebar');
  function toggleMobileSidebar(open) {
    if (!erpSidebar) return;
    erpSidebar.classList.toggle('-translate-x-full', !open);
    if (erpSidebarBackdrop) erpSidebarBackdrop.classList.toggle('hidden', !open);
  }
  if (btnErpMobileSidebar) btnErpMobileSidebar.addEventListener('click', () => toggleMobileSidebar(true));
  if (erpSidebarBackdrop) erpSidebarBackdrop.addEventListener('click', () => toggleMobileSidebar(false));

  const erpMobileInspBackdrop = document.getElementById('erp-mobile-insp-backdrop');
  function closeMobileInspector() {
    document.querySelectorAll('.erp-mobile-inspector.mobile-drawer-open').forEach(el => {
      el.classList.remove('mobile-drawer-open');
    });
    if (erpMobileInspBackdrop) erpMobileInspBackdrop.classList.add('hidden');
    document.body.style.overflow = '';
  }
  function openMobileInspector(inspectorId) {
    if (window.innerWidth >= 1024) return;
    const insp = document.getElementById(inspectorId);
    if (!insp) return;
    closeMobileInspector();
    insp.classList.add('mobile-drawer-open');
    insp.scrollTop = 0;
    if (erpMobileInspBackdrop) erpMobileInspBackdrop.classList.remove('hidden');
    document.body.style.overflow = 'hidden';
  }
  if (erpMobileInspBackdrop) erpMobileInspBackdrop.addEventListener('click', closeMobileInspector);
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && document.querySelector('.erp-mobile-inspector.mobile-drawer-open')) {
      const hasOpenModal = Array.from(document.querySelectorAll('[id^="modal-"]')).some(m => !m.classList.contains('hidden'));
      if (!hasOpenModal) closeMobileInspector();
    }
  });
  window.addEventListener('resize', () => {
    if (window.innerWidth >= 1024) closeMobileInspector();
  });

  function loadReclamacionesAdmin() {
    var mod = window.LpsErp && window.LpsErp.getModule ? window.LpsErp.getModule('reclamaciones') : null;
    if (mod && typeof mod.load === 'function') {
      mod.load(apiFetch);
    }
  }

  function activeTabClass(btn, active) {
    if (!btn) return;
    btn.className = active
      ? 'w-full flex items-center justify-between gap-sm px-md py-sm rounded bg-light-surface-container text-light-primary font-semibold cursor-pointer transition-colors duration-state-change'
      : 'w-full flex items-center justify-between gap-sm px-md py-sm rounded text-light-on-surface-variant hover:bg-light-surface-container-low hover:text-light-on-surface cursor-pointer transition-colors duration-state-change';
  }

  function mostrarTab(tab, btn) {
    [tabOverview, tabTalleres, tabRegistros, tabPedidos, tabBi, tabInventario, tabProductos, tabReclamaciones].forEach(t => {
      if (t) t.classList.toggle('hidden', t !== tab);
    });
    [tabBtnOverview, tabBtnTalleres, tabBtnRegistros, tabBtnPedidos, tabBtnBi, tabBtnInventario, tabBtnProductos, tabBtnReclamaciones].forEach(b => {
      if (b) activeTabClass(b, b === btn);
    });
    toggleMobileSidebar(false);
    closeMobileInspector();
    const modBadge = document.getElementById('erp-active-module-badge');
    const modBadgeMob = document.getElementById('erp-active-module-badge-mobile');
    const mapLabel = new Map([
      [tabOverview, 'ENTORNO GENERAL · ERP'],
      [tabPedidos, 'OMS · PEDIDOS & RESERVAS'],
      [tabInventario, 'WMS · INVENTARIOS & SKU/EAN'],
      [tabProductos, 'PIM · CATÁLOGO COMERCIAL'],
      [tabBi, 'FIN · BI & RENTABILIDAD'],
      [tabTalleres, 'EXP · TALLERES PRESENCIALES'],
      [tabRegistros, 'CRM · INSCRIPCIONES'],
      [tabReclamaciones, 'LEGAL · LIBRO DE RECLAMACIONES']
    ]);
    const labelText = mapLabel.get(tab) || 'ERP SUITE';
    if (modBadge) modBadge.textContent = labelText;
    if (modBadgeMob) modBadgeMob.textContent = labelText;

    if (!cargandoPanelInicial && Boolean(localStorage.getItem(STORAGE_KEY)) && panel && !panel.classList.contains('hidden')) {
      if (tab === tabOverview && typeof renderOverviewDashboard === 'function') {
        renderOverviewDashboard();
      }
      if (tab === tabBi) {
        loadBiResumen();
      }
      if (tab === tabInventario) {
        loadInventario();
      }
      if (tab === tabReclamaciones) {
        loadReclamacionesAdmin();
      }
    }
  }

  if (tabBtnOverview) tabBtnOverview.addEventListener('click', () => mostrarTab(tabOverview, tabBtnOverview));
  if (tabBtnTalleres) tabBtnTalleres.addEventListener('click', () => mostrarTab(tabTalleres, tabBtnTalleres));
  if (tabBtnRegistros) tabBtnRegistros.addEventListener('click', () => mostrarTab(tabRegistros, tabBtnRegistros));
  if (tabBtnPedidos) tabBtnPedidos.addEventListener('click', () => mostrarTab(tabPedidos, tabBtnPedidos));
  if (tabBtnBi) tabBtnBi.addEventListener('click', () => mostrarTab(tabBi, tabBtnBi));
  if (tabBtnInventario) tabBtnInventario.addEventListener('click', () => mostrarTab(tabInventario, tabBtnInventario));
  if (tabBtnProductos) tabBtnProductos.addEventListener('click', () => mostrarTab(tabProductos, tabBtnProductos));
  if (tabBtnReclamaciones) tabBtnReclamaciones.addEventListener('click', () => mostrarTab(tabReclamaciones, tabBtnReclamaciones));

  if (window.LpsErp && typeof window.LpsErp.initErpRouter === 'function') {
    window.LpsErp.initErpRouter({
      overview: { btn: tabBtnOverview, tab: tabOverview },
      pedidos: { btn: tabBtnPedidos, tab: tabPedidos },
      inventario: { btn: tabBtnInventario, tab: tabInventario },
      catalogo: { btn: tabBtnProductos, tab: tabProductos },
      bi: { btn: tabBtnBi, tab: tabBi },
      talleres: { btn: tabBtnTalleres, tab: tabTalleres },
      registros: { btn: tabBtnRegistros, tab: tabRegistros },
      reclamaciones: { btn: tabBtnReclamaciones, tab: tabReclamaciones }
    });
  }

  document.querySelectorAll('[data-go-module]').forEach(el => {
    el.addEventListener('click', () => {
      const target = el.getAttribute('data-go-module');
      const mapBtn = {
        overview: tabBtnOverview,
        pedidos: tabBtnPedidos,
        inventario: tabBtnInventario,
        productos: tabBtnProductos,
        bi: tabBtnBi,
        talleres: tabBtnTalleres,
        registros: tabBtnRegistros,
        reclamaciones: tabBtnReclamaciones
      };
      if (mapBtn[target]) mapBtn[target].click();
    });
  });

  // ── Talleres ──
  let talleresAdminCache = [];
  let editingTallerId = null;

  async function loadTalleres() {
    try {
      const res = await apiFetch('/talleres/admin');
      const data = await res.json();
      talleresAdminCache = (data && data.talleres) || [];

      const filtroTaller = document.getElementById('filtro-taller');
      if (filtroTaller) {
        const seleccionActual = filtroTaller.value;
        filtroTaller.innerHTML = '<option value="">Todos</option>' +
          talleresAdminCache.map(t => `<option value="${t.id}">${escapeHtml(t.nombre)}</option>`).join('');
        filtroTaller.value = seleccionActual;
      }

      renderTalleresTable();
    } catch (e) {
      console.error('Error cargando talleres:', e);
    }
  }

  function talleresFiltrados() {
    const estado = document.getElementById('filtro-taller-estado')?.value || '';
    const ninos = document.getElementById('filtro-taller-ninos')?.value || '';
    const desde = document.getElementById('filtro-taller-desde')?.value || '';
    const hasta = document.getElementById('filtro-taller-hasta')?.value || '';

    return talleresAdminCache.filter(t => {
      if (estado === 'activo' && !t.activo) return false;
      if (estado === 'inactivo' && t.activo) return false;
      if (ninos === 'si' && !t.es_para_ninos) return false;
      if (ninos === 'no' && t.es_para_ninos) return false;
      const fechaTaller = t.fecha ? t.fecha.slice(0, 10) : '';
      if (desde && fechaTaller < desde) return false;
      if (hasta && fechaTaller > hasta) return false;
      return true;
    });
  }

  function renderTalleresTable() {
    const talleres = talleresFiltrados();
    const tbody = document.getElementById('talleres-tbody');
    const empty = document.getElementById('talleres-empty');
    if (empty) empty.classList.toggle('hidden', talleres.length > 0);
    if (!tbody) return;

    tbody.innerHTML = talleres.map(t => {
      const fecha = t.fecha ? new Date(t.fecha.slice(0, 10) + 'T00:00:00').toLocaleDateString('es-PE', { day: 'numeric', month: 'short', year: 'numeric' }) : '—';
      return `
        <tr class="border-b border-[#F1EDE7] last:border-0">
          <td data-label="Taller" class="px-4 py-3 font-medium">${escapeHtml(t.nombre)}</td>
          <td data-label="Fecha" class="px-4 py-3 text-[#8C7A6B]">${fecha}${t.hora ? ' · ' + escapeHtml(t.hora) : ''}</td>
          <td data-label="Precio" class="px-4 py-3 text-[#8C7A6B]">${t.precio ? 'S/ ' + Number(t.precio).toFixed(2) : '—'}</td>
          <td data-label="Niños" class="px-4 py-3 text-[#8C7A6B]">${t.es_para_ninos ? 'Sí' : 'No'}</td>
          <td data-label="Inscritos" class="px-4 py-3 text-[#8C7A6B]">${t.inscritos}</td>
          <td data-label="Estado" class="px-4 py-3">
            <span class="text-xs font-medium px-2.5 py-1 rounded-full ${t.activo ? 'bg-green-50 text-green-700' : 'bg-[#F1EDE7] text-[#8C7A6B]'}">
              ${t.activo ? 'Activo' : 'Inactivo'}
            </span>
          </td>
          <td data-label="Acciones" class="px-4 py-3 text-right whitespace-nowrap">
            <button data-id="${t.id}" class="btn-editar-taller text-xs font-medium text-[#B87352] hover:underline mr-3 cursor-pointer">
              Editar
            </button>
            <button data-id="${t.id}" data-activo="${t.activo}" class="btn-toggle-taller text-xs font-medium text-[#B87352] hover:underline cursor-pointer">
              ${t.activo ? 'Desactivar' : 'Activar'}
            </button>
          </td>
        </tr>`;
    }).join('');

    tbody.querySelectorAll('.btn-toggle-taller').forEach(btn => {
      btn.addEventListener('click', async () => {
        const id = btn.dataset.id;
        const nuevoActivo = btn.dataset.activo !== 'true';
        await apiFetch(`/talleres/${id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ activo: nuevoActivo })
        });
        loadTalleres();
      });
    });

    tbody.querySelectorAll('.btn-editar-taller').forEach(btn => {
      btn.addEventListener('click', () => {
        const t = talleresAdminCache.find(x => String(x.id) === btn.dataset.id);
        if (!t) return;
        abrirFormTaller(t);
      });
    });
  }

  [document.getElementById('filtro-taller-estado'), document.getElementById('filtro-taller-ninos'), document.getElementById('filtro-taller-desde'), document.getElementById('filtro-taller-hasta')].forEach(el => {
    if (el) el.addEventListener('change', () => renderTalleresTable());
  });
  const btnLimpiarTalleres = document.getElementById('btn-limpiar-filtros-talleres');
  if (btnLimpiarTalleres) {
    btnLimpiarTalleres.addEventListener('click', () => {
      const fe = document.getElementById('filtro-taller-estado'); if (fe) fe.value = '';
      const fn = document.getElementById('filtro-taller-ninos'); if (fn) fn.value = '';
      const fd = document.getElementById('filtro-taller-desde'); if (fd) fd.value = '';
      const fh = document.getElementById('filtro-taller-hasta'); if (fh) fh.value = '';
      renderTalleresTable();
    });
  }

  const btnNuevoTaller = document.getElementById('btn-nuevo-taller');
  const formNuevoTaller = document.getElementById('form-nuevo-taller');
  const formTallerTitulo = document.getElementById('form-taller-titulo');
  const btnGuardarTaller = document.getElementById('btn-guardar-taller');
  const btnCancelarTaller = document.getElementById('btn-cancelar-taller');
  const ntError = document.getElementById('nt-error');

  function abrirFormTaller(taller) {
    editingTallerId = taller ? taller.id : null;
    if (formTallerTitulo) formTallerTitulo.textContent = taller ? 'Editar Taller' : 'Nuevo Taller';
    if (btnGuardarTaller) btnGuardarTaller.textContent = taller ? 'Guardar Cambios' : 'Crear Taller';

    const niNombre = document.getElementById('nt-nombre'); if (niNombre) niNombre.value = taller ? taller.nombre : '';
    const niFecha = document.getElementById('nt-fecha'); if (niFecha) niFecha.value = taller ? taller.fecha.slice(0, 10) : '';
    const niHora = document.getElementById('nt-hora'); if (niHora) niHora.value = taller ? (taller.hora || '') : '';
    const niUbicacion = document.getElementById('nt-ubicacion'); if (niUbicacion) niUbicacion.value = taller ? (taller.ubicacion || '') : '';
    const niPrecio = document.getElementById('nt-precio'); if (niPrecio) niPrecio.value = taller ? (taller.precio ?? '') : '';
    const niNinos = document.getElementById('nt-ninos'); if (niNinos) niNinos.checked = taller ? !!taller.es_para_ninos : false;

    if (ntError) ntError.classList.add('hidden');
    if (formNuevoTaller) formNuevoTaller.classList.remove('hidden');
    if (btnNuevoTaller) btnNuevoTaller.classList.add('hidden');
  }

  function cerrarFormTaller() {
    if (formNuevoTaller) {
      formNuevoTaller.classList.add('hidden');
      formNuevoTaller.reset();
    }
    if (btnNuevoTaller) btnNuevoTaller.classList.remove('hidden');
    editingTallerId = null;
    if (ntError) ntError.classList.add('hidden');
  }

  if (btnNuevoTaller) btnNuevoTaller.addEventListener('click', () => abrirFormTaller());
  if (btnCancelarTaller) btnCancelarTaller.addEventListener('click', cerrarFormTaller);

  if (formNuevoTaller) {
    formNuevoTaller.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (ntError) ntError.classList.add('hidden');

      const body = {
        nombre: document.getElementById('nt-nombre')?.value.trim() || '',
        fecha: document.getElementById('nt-fecha')?.value || '',
        hora: document.getElementById('nt-hora')?.value.trim() || '',
        ubicacion: document.getElementById('nt-ubicacion')?.value.trim() || '',
        precio: document.getElementById('nt-precio')?.value || null,
        es_para_ninos: !!document.getElementById('nt-ninos')?.checked
      };

      try {
        const res = await apiFetch(editingTallerId ? `/talleres/${editingTallerId}` : '/talleres', {
          method: editingTallerId ? 'PATCH' : 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body)
        });
        const data = await res.json();
        if (res.ok && data.success) {
          cerrarFormTaller();
          loadTalleres();
        } else {
          if (ntError) {
            ntError.textContent = data.message || 'Error al guardar el taller.';
            ntError.classList.remove('hidden');
          }
        }
      } catch {
        if (ntError) {
          ntError.textContent = 'Error de conexión.';
          ntError.classList.remove('hidden');
        }
      }
    });
  }

  // ── Registros ──
  const ORIGEN_LABELS = { formulario: 'Formulario', whatsapp: 'WhatsApp', instagram: 'Instagram', tiktok: 'TikTok', llamada: 'Llamada', otro: 'Otro' };
  const PAGO_LABELS = { pendiente: 'Pendiente', parcial: 'Parcial', completo: 'Completo' };
  const PAGO_CLASSES = { pendiente: 'bg-[#F1EDE7] text-[#8C7A6B]', parcial: 'bg-amber-50 text-amber-700', completo: 'bg-green-50 text-green-700' };

  const filtroTallerSel = document.getElementById('filtro-taller');
  const filtroOrigenSel = document.getElementById('filtro-origen');
  const filtroPagoSel = document.getElementById('filtro-pago');
  const filtroDesdeInput = document.getElementById('filtro-desde');
  const filtroHastaInput = document.getElementById('filtro-hasta');

  function filtrosQuery() {
    const params = new URLSearchParams();
    if (filtroTallerSel && filtroTallerSel.value) params.set('taller_id', filtroTallerSel.value);
    if (filtroOrigenSel && filtroOrigenSel.value) params.set('origen', filtroOrigenSel.value);
    if (filtroPagoSel && filtroPagoSel.value) params.set('estado_pago', filtroPagoSel.value);
    if (filtroDesdeInput && filtroDesdeInput.value) params.set('desde', filtroDesdeInput.value);
    if (filtroHastaInput && filtroHastaInput.value) params.set('hasta', filtroHastaInput.value);
    return params.toString();
  }

  async function descargarExport(path, filename) {
    const res = await apiFetch(path);
    if (!res.ok) { await window.LpsModal.alert('Error al exportar.', 'error'); return; }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  const btnExportCsv = document.getElementById('btn-exportar-csv');
  if (btnExportCsv) {
    btnExportCsv.addEventListener('click', () => {
      const qs = filtrosQuery();
      descargarExport('/inscripciones/export' + (qs ? `?${qs}` : ''), 'artesanitas-inscripciones.csv');
    });
  }
  const btnExportXlsx = document.getElementById('btn-exportar-xlsx');
  if (btnExportXlsx) {
    btnExportXlsx.addEventListener('click', () => {
      const qs = filtrosQuery();
      descargarExport('/inscripciones/export.xlsx' + (qs ? `?${qs}` : ''), 'artesanitas-inscripciones.xlsx');
    });
  }

  [filtroTallerSel, filtroOrigenSel, filtroPagoSel, filtroDesdeInput, filtroHastaInput].forEach(el => {
    if (el) el.addEventListener('change', () => loadRegistros());
  });
  const btnLimpiarRegistros = document.getElementById('btn-limpiar-filtros');
  if (btnLimpiarRegistros) {
    btnLimpiarRegistros.addEventListener('click', () => {
      if (filtroTallerSel) filtroTallerSel.value = '';
      if (filtroOrigenSel) filtroOrigenSel.value = '';
      if (filtroPagoSel) filtroPagoSel.value = '';
      if (filtroDesdeInput) filtroDesdeInput.value = '';
      if (filtroHastaInput) filtroHastaInput.value = '';
      loadRegistros();
    });
  }

  let registrosCache = [];

  async function loadRegistros() {
    try {
      const qs = filtrosQuery();
      const res = await apiFetch('/inscripciones' + (qs ? `?${qs}` : ''));
      const data = await res.json();
      const registros = (data && data.inscripciones) || [];
      registrosCache = registros;
      const tbody = document.getElementById('registros-tbody');
      const empty = document.getElementById('registros-empty');
      if (empty) empty.classList.toggle('hidden', registros.length > 0);
      if (typeof renderOverviewDashboard === 'function') renderOverviewDashboard();
      if (!tbody) return;

      tbody.innerHTML = registros.map(r => {
        const inscritoEl = new Date(r.created_at).toLocaleDateString('es-PE', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
        const pagoOpts = Object.keys(PAGO_LABELS).map(k =>
          `<option value="${k}" ${r.estado_pago === k ? 'selected' : ''}>${PAGO_LABELS[k]}</option>`).join('');
        return `
          <tr class="border-b border-[#F1EDE7] last:border-0">
            <td data-label="Nombre" class="px-4 py-3 font-medium">${escapeHtml(r.nombre)}</td>
            <td data-label="Edad" class="px-4 py-3 text-[#8C7A6B]">${Number(r.edad)}</td>
            <td data-label="WhatsApp" class="px-4 py-3 text-[#8C7A6B]">${escapeHtml(r.whatsapp)}</td>
            <td data-label="Acompañante" class="px-4 py-3 text-[#8C7A6B]">${Array.isArray(r.acompanantes) && r.acompanantes.length ? escapeHtml(r.acompanantes.join(', ')) : '—'}</td>
            <td data-label="Taller" class="px-4 py-3 text-[#8C7A6B]">${escapeHtml(r.taller_nombre)}</td>
            <td data-label="Canal" class="px-4 py-3 text-[#8C7A6B]">${escapeHtml(ORIGEN_LABELS[r.origen] || r.origen)}</td>
            <td data-label="Pago" class="px-4 py-3">
              <select data-id="${r.id}" class="select-pago text-xs font-medium px-2 py-1 rounded-full border-0 ${PAGO_CLASSES[r.estado_pago] || ''}">
                ${pagoOpts}
              </select>
              <button data-id="${r.id}" class="btn-editar-monto block text-[10px] text-[#B87352] hover:underline mt-1 cursor-pointer">
                Pagado: S/ ${Number(r.monto_pagado).toFixed(2)}${r.taller_precio !== null ? ' de S/ ' + Number(r.taller_precio).toFixed(2) : ''}
              </button>
              ${r.saldo_pendiente !== null ? (Number(r.saldo_pendiente) > 0
                ? `<div class="text-[10px] font-semibold text-red-600 mt-0.5">Falta: S/ ${Number(r.saldo_pendiente).toFixed(2)}</div>`
                : `<div class="text-[10px] font-semibold text-green-700 mt-0.5">Pagado completo</div>`) : ''}
            </td>
            <td data-label="Inscrito el" class="px-4 py-3 text-[#8C7A6B]">${inscritoEl}</td>
            <td data-label="Acciones" class="px-4 py-3 text-right">
              <button data-id="${r.id}" data-nombre="${escapeHtml(r.nombre)}" class="btn-eliminar-inscripcion text-xs font-medium text-red-600 hover:underline cursor-pointer">
                Eliminar
              </button>
            </td>
          </tr>`;
      }).join('');

      tbody.querySelectorAll('.select-pago').forEach(sel => {
        sel.addEventListener('change', async () => {
          await apiFetch(`/inscripciones/${sel.dataset.id}`, {
            method: 'PATCH', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ estado_pago: sel.value })
          });
          loadRegistros();
        });
      });
      tbody.querySelectorAll('.btn-editar-monto').forEach(btn => {
        btn.addEventListener('click', () => {
          const registro = registrosCache.find(r => String(r.id) === btn.dataset.id);
          if (registro) abrirModalMonto(registro);
        });
      });
      tbody.querySelectorAll('.btn-eliminar-inscripcion').forEach(btn => {
        btn.addEventListener('click', () => {
          openConfirmModal({
            title: '¿Eliminar inscripción?',
            message: `Se eliminará el registro de "${btn.dataset.nombre}". Esta acción no se puede deshacer.`,
            confirmText: 'Sí, eliminar',
            onConfirm: async () => {
              await apiFetch(`/inscripciones/${btn.dataset.id}`, { method: 'DELETE' });
              loadRegistros();
            }
          });
        });
      });
    } catch (e) {
      console.error('Error cargando registros:', e);
    }
  }

  // ── Modal de Confirmación Premium ──
  const modalConfirmacion = document.getElementById('modal-confirmacion');
  const modalConfirmTitulo = document.getElementById('modal-confirm-titulo');
  const modalConfirmMensaje = document.getElementById('modal-confirm-mensaje');
  const btnCancelarConfirm = document.getElementById('btn-cancelar-confirm');
  const btnAceptarConfirm = document.getElementById('btn-aceptar-confirm');
  let onConfirmCallback = null;

  function openConfirmModal({ title, message, confirmText = 'Sí, eliminar', onConfirm }) {
    if (!modalConfirmacion) {
      window.LpsModal.confirm({ title: title || 'Confirmar acción', message: message || title, confirmText, danger: true }).then((ok) => {
        if (ok && onConfirm) onConfirm();
      });
      return;
    }
    if (modalConfirmTitulo) modalConfirmTitulo.textContent = title || '¿Estás seguro?';
    if (modalConfirmMensaje) modalConfirmMensaje.textContent = message || 'Esta acción no se puede deshacer.';
    if (btnAceptarConfirm) btnAceptarConfirm.textContent = confirmText;
    onConfirmCallback = onConfirm;
    modalConfirmacion.classList.remove('hidden');
  }

  function closeConfirmModal() {
    if (modalConfirmacion) modalConfirmacion.classList.add('hidden');
    onConfirmCallback = null;
  }

  if (btnCancelarConfirm) btnCancelarConfirm.addEventListener('click', closeConfirmModal);
  if (modalConfirmacion) {
    modalConfirmacion.addEventListener('click', (e) => {
      if (e.target === modalConfirmacion) closeConfirmModal();
    });
  }
  if (btnAceptarConfirm) {
    btnAceptarConfirm.addEventListener('click', async () => {
      if (typeof onConfirmCallback === 'function') {
        const cb = onConfirmCallback;
        closeConfirmModal();
        await cb();
      } else {
        closeConfirmModal();
      }
    });
  }

  // ── Modal: actualizar monto pagado (Ultra Premium) ──
  const modalMonto = document.getElementById('modal-monto');
  const modalMontoInput = document.getElementById('modal-monto-input');
  const modalMontoError = document.getElementById('modal-monto-error');
  const btnCerrarModalMonto = document.getElementById('btn-cerrar-modal-monto');
  let editandoMontoId = null;

  function abrirModalMonto(registro) {
    editandoMontoId = registro.id;
    const nm = document.getElementById('modal-monto-nombre'); if (nm) nm.textContent = registro.nombre;
    const pr = document.getElementById('modal-monto-precio'); if (pr) pr.textContent = registro.taller_precio !== null
      ? 'S/ ' + Number(registro.taller_precio).toFixed(2) : '—';
    const pa = document.getElementById('modal-monto-pagado-actual'); if (pa) pa.textContent = 'S/ ' + Number(registro.monto_pagado).toFixed(2);
    const fa = document.getElementById('modal-monto-falta'); if (fa) fa.textContent = registro.saldo_pendiente !== null
      ? 'S/ ' + Number(registro.saldo_pendiente).toFixed(2) : '—';
    if (modalMontoInput) modalMontoInput.value = registro.monto_pagado;
    if (modalMontoError) modalMontoError.classList.add('hidden');
    if (modalMonto) modalMonto.classList.remove('hidden');
    if (modalMontoInput) modalMontoInput.focus();
  }

  function cerrarModalMonto() {
    if (modalMonto) modalMonto.classList.add('hidden');
    editandoMontoId = null;
  }

  if (btnCerrarModalMonto) btnCerrarModalMonto.addEventListener('click', cerrarModalMonto);
  const btnCancMonto = document.getElementById('btn-cancelar-monto');
  if (btnCancMonto) btnCancMonto.addEventListener('click', cerrarModalMonto);
  if (modalMonto) {
    modalMonto.addEventListener('click', (e) => {
      if (e.target === modalMonto || e.target.hasAttribute('data-modal-backdrop')) cerrarModalMonto();
    });
  }
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && modalMonto && !modalMonto.classList.contains('hidden')) cerrarModalMonto();
    if (e.key === 'Escape' && modalConfirmacion && !modalConfirmacion.classList.contains('hidden')) closeConfirmModal();
  });

  const btnGuardarMonto = document.getElementById('btn-guardar-monto');
  if (btnGuardarMonto) {
    btnGuardarMonto.addEventListener('click', async () => {
      const nuevo = parseFloat(modalMontoInput.value);
      if (isNaN(nuevo) || nuevo < 0) {
        if (modalMontoError) {
          modalMontoError.textContent = 'Ingresa un monto válido.';
          modalMontoError.classList.remove('hidden');
        }
        return;
      }
      await apiFetch(`/inscripciones/${editandoMontoId}`, {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ monto_pagado: nuevo })
      });
      cerrarModalMonto();
      loadRegistros();
    });
  }
  if (modalMontoInput) {
    modalMontoInput.addEventListener('keypress', (e) => {
      if (e.key === 'Enter' && btnGuardarMonto) btnGuardarMonto.click();
    });
  }

  // ── Registro manual (WhatsApp / Instagram / TikTok / llamada) ──
  const btnNuevaInscripcion = document.getElementById('btn-nueva-inscripcion');
  const formInscripcionManual = document.getElementById('form-inscripcion-manual');
  const btnCancelarInscripcion = document.getElementById('btn-cancelar-inscripcion');
  const imError = document.getElementById('im-error');
  const imTallerSelect = document.getElementById('im-taller');
  const imAcompananteField = document.getElementById('im-acompanante-field');
  const imAcompanantesList = document.getElementById('im-acompanantes-list');
  const imBtnAgregarAcompanante = document.getElementById('im-btn-agregar-acompanante');
  let talleresParaSelect = [];

  function crearFilaAcompananteManual(esPrimera) {
    const fila = document.createElement('div');
    fila.className = 'flex gap-2';
    fila.innerHTML = `
      <input type="text" maxlength="100" placeholder="Nombre completo"
        class="im-acompanante-input flex-1 px-3 py-2.5 rounded-lg border border-[#D5C9BD] bg-[#F9F6F0] focus:outline-none focus:border-[#B87352]">
      ${esPrimera ? '' : `
      <button type="button" class="btn-quitar-acompanante shrink-0 w-10 h-10 rounded-lg border border-[#D5C9BD] text-[#8C7A6B] hover:text-[#B87352] hover:border-[#B87352] transition-colors flex items-center justify-center">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" class="w-4 h-4"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
      </button>`}
    `;
    const btnQuitar = fila.querySelector('.btn-quitar-acompanante');
    if (btnQuitar) btnQuitar.addEventListener('click', () => fila.remove());
    return fila;
  }
  function resetAcompanantesManual() {
    if (!imAcompanantesList) return;
    imAcompanantesList.innerHTML = '';
    imAcompanantesList.appendChild(crearFilaAcompananteManual(true));
  }
  if (imBtnAgregarAcompanante && imAcompanantesList) {
    imBtnAgregarAcompanante.addEventListener('click', () => {
      imAcompanantesList.appendChild(crearFilaAcompananteManual(false));
    });
  }
  function getAcompanantesManualValues() {
    if (!imAcompanantesList) return [];
    return [...imAcompanantesList.querySelectorAll('.im-acompanante-input')]
      .map(i => i.value.trim())
      .filter(v => v.length > 0);
  }

  if (btnNuevaInscripcion) {
    btnNuevaInscripcion.addEventListener('click', async () => {
      if (formInscripcionManual) formInscripcionManual.classList.remove('hidden');
      btnNuevaInscripcion.classList.add('hidden');
      const res = await apiFetch('/talleres/admin');
      const data = await res.json();
      talleresParaSelect = ((data && data.talleres) || []).filter(t => t.activo);
      if (imTallerSelect) {
        imTallerSelect.innerHTML = talleresParaSelect.map(t => `<option value="${t.id}">${escapeHtml(t.nombre)}</option>`).join('');
      }
      toggleAcompanante();
    });
  }
  if (btnCancelarInscripcion) {
    btnCancelarInscripcion.addEventListener('click', () => {
      if (formInscripcionManual) {
        formInscripcionManual.classList.add('hidden');
        formInscripcionManual.reset();
      }
      if (btnNuevaInscripcion) btnNuevaInscripcion.classList.remove('hidden');
      if (imError) imError.classList.add('hidden');
    });
  }

  function toggleAcompanante() {
    if (!imTallerSelect) return;
    const taller = talleresParaSelect.find(t => String(t.id) === imTallerSelect.value);
    const esParaNinos = !!(taller && taller.es_para_ninos);
    if (imAcompananteField) imAcompananteField.classList.toggle('hidden', !esParaNinos);
    if (imAcompanantesList && imAcompanantesList.children.length === 0) resetAcompanantesManual();
  }
  if (imTallerSelect) imTallerSelect.addEventListener('change', toggleAcompanante);

  if (formInscripcionManual) {
    formInscripcionManual.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (imError) imError.classList.add('hidden');

      const formData = new FormData();
      formData.append('taller_id', imTallerSelect?.value || '');
      formData.append('nombre', document.getElementById('im-nombre')?.value.trim() || '');
      formData.append('edad', document.getElementById('im-edad')?.value || '');
      formData.append('whatsapp', document.getElementById('im-whatsapp')?.value.trim() || '');
      formData.append('origen', document.getElementById('im-origen')?.value || '');
      if (imAcompananteField && !imAcompananteField.classList.contains('hidden')) {
        getAcompanantesManualValues().forEach(nombre => formData.append('acompanantes', nombre));
      }
      const file = document.getElementById('im-comprobante')?.files[0];
      if (file) formData.append('comprobante', file);

      try {
        const res = await apiFetch('/inscripciones/manual', { method: 'POST', body: formData });
        const data = await res.json();
        if (res.ok && data.success) {
          formInscripcionManual.reset();
          formInscripcionManual.classList.add('hidden');
          if (btnNuevaInscripcion) btnNuevaInscripcion.classList.remove('hidden');
          loadRegistros();
          loadTalleres();
        } else {
          if (imError) {
            imError.textContent = data.message || 'Error al registrar.';
            imError.classList.remove('hidden');
          }
        }
      } catch {
        if (imError) {
          imError.textContent = 'Error de conexión.';
          imError.classList.remove('hidden');
        }
      }
    });
  }

  // ── Productos ──
  let productosAdminCache = [];
  let editingProductoId = null;

  async function loadProductos() {
    try {
      const res = await apiFetch('/productos/admin');
      const data = await res.json();
      productosAdminCache = (data && data.productos) || [];
      renderProductosGrid();
      loadProductosEstaticos();
    } catch (e) {
      console.error('Error cargando productos:', e);
    }
  }

  // ── Productos "de código" (catálogo estático viejo) ──
  async function loadProductosEstaticos() {
    try {
      const res = await apiFetch('/productos-estaticos/admin');
      const data = await res.json();
      const productos = (data && data.productos) || [];
      const lista = document.getElementById('productos-estaticos-lista');
      if (!lista) return;

      lista.innerHTML = productos.map(p => `
        <div class="flex items-center justify-between gap-3 px-4 py-3">
          <span class="text-sm font-medium">${escapeHtml(p.nombre)}</span>
          <div class="flex items-center gap-3 shrink-0">
            <span class="text-xs font-medium px-2.5 py-1 rounded-full ${p.activo ? 'bg-green-50 text-green-700' : 'bg-[#F1EDE7] text-[#8C7A6B]'}">
              ${p.activo ? 'Activo' : 'Inactivo'}
            </span>
            <button data-slug="${p.slug}" data-activo="${p.activo}" class="btn-toggle-producto-estatico text-xs font-medium text-[#B87352] hover:underline whitespace-nowrap cursor-pointer">
              ${p.activo ? 'Desactivar' : 'Activar'}
            </button>
            <button data-slug="${p.slug}" data-nombre="${escapeHtml(p.nombre)}" class="btn-migrar-producto-estatico text-xs font-medium text-[#4A3C31] hover:underline whitespace-nowrap cursor-pointer">
              Migrar a editable
            </button>
          </div>
        </div>`).join('');

      lista.querySelectorAll('.btn-toggle-producto-estatico').forEach(btn => {
        btn.addEventListener('click', async () => {
          const nuevoActivo = btn.dataset.activo !== 'true';
          await apiFetch(`/productos-estaticos/${btn.dataset.slug}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ activo: nuevoActivo })
          });
          loadProductosEstaticos();
        });
      });

      lista.querySelectorAll('.btn-migrar-producto-estatico').forEach(btn => {
        btn.addEventListener('click', async () => {
          const ok = await window.LpsModal.confirm({
            title: 'Migrar producto a editable',
            message: `"${btn.dataset.nombre}" pasará a ser un producto editable (arriba en la lista), con su nombre, precio, descripción y fotos actuales. La tarjeta anterior del catálogo se reemplazará por esta. ¿Continuar?`,
            confirmText: 'Sí, migrar'
          });
          if (!ok) return;
          try {
            const res = await apiFetch(`/productos-estaticos/${btn.dataset.slug}/migrar`, { method: 'POST' });
            const data = await res.json();
            if (res.ok && data.success) {
              loadProductos();
            } else {
              await window.LpsModal.alert(data.message || 'Error al migrar el producto.', 'error');
            }
          } catch {
            await window.LpsModal.alert('Error de conexión.', 'error');
          }
        });
      });
    } catch (e) {
      console.error('Error cargando productos estáticos:', e);
    }
  }

  function productosFiltrados() {
    const estado = document.getElementById('filtro-producto-estado')?.value || '';
    return productosAdminCache.filter(p => {
      if (estado === 'activo' && !p.activo) return false;
      if (estado === 'inactivo' && p.activo) return false;
      return true;
    });
  }

  function renderProductosGrid() {
    const productos = productosFiltrados();
    const grid = document.getElementById('productos-grid');
    const empty = document.getElementById('productos-empty');
    if (empty) empty.classList.toggle('hidden', productos.length > 0);
    if (!grid) return;

    grid.innerHTML = productos.map(p => {
      const foto = Array.isArray(p.imagenes) && p.imagenes[0] ? p.imagenes[0] : '';
      const hasStock = Number(p.stock_actual || 0) > 0;
      return `
        <div class="bg-light-surface-container-lowest rounded-md border border-light-outline-variant overflow-hidden hover:border-light-primary transition-colors flex flex-col">
          <div class="flex sm:flex-col gap-3 sm:gap-0 p-3 sm:p-0">
            <div class="w-20 h-20 sm:w-full sm:h-auto sm:aspect-square rounded sm:rounded-none bg-light-surface-container relative overflow-hidden shrink-0">
              ${foto ? `<img src="${escapeHtml(foto)}" alt="${escapeHtml(p.nombre)}" onerror="this.onerror=null; this.src='/imagenes/Artesanitas/logo_artesanitas.peru.jpg';" class="w-full h-full object-cover">` : `<div class="w-full h-full flex items-center justify-center text-xs text-light-on-surface-variant">Sin foto</div>`}
            </div>
            <div class="sm:p-md flex-1 min-w-0 space-y-1.5">
              <div class="flex items-start justify-between gap-2">
                <h4 class="font-title text-title-sm text-light-on-surface leading-snug line-clamp-2">${escapeHtml(p.nombre)}</h4>
                <span class="shrink-0 font-label text-label-sm px-2 py-0.5 rounded-full ${p.activo ? 'bg-success-container text-on-success-container' : 'bg-light-surface-container text-light-on-surface-variant'}">
                  ${p.activo ? 'Activo' : 'Inactivo'}
                </span>
              </div>
              <div class="flex items-baseline flex-wrap gap-2">
                ${p.precio_oferta && Number(p.precio_oferta) > 0
                  ? `<span class="font-mono text-title-md font-bold text-light-primary tabular-nums">S/ ${Number(p.precio_oferta).toFixed(2)}</span>
                     <span class="font-mono text-mono-sm text-light-on-surface-variant line-through tabular-nums">S/ ${Number(p.precio).toFixed(2)}</span>`
                  : `<span class="font-mono text-title-md font-bold text-light-primary tabular-nums">S/ ${Number(p.precio).toFixed(2)}</span>`}
                ${p.etiqueta_promo ? `<span class="font-label text-label-sm bg-light-surface-container text-light-primary px-2 py-0.5 rounded-full">${escapeHtml(p.etiqueta_promo)}</span>` : ''}
              </div>
              <div class="font-body text-body-sm text-light-on-surface-variant space-y-0.5 pt-0.5">
                <div class="font-mono text-mono-sm text-light-on-surface truncate">SKU: ${escapeHtml(p.sku || '—')}${p.ean ? ' · EAN: ' + escapeHtml(p.ean) : ''}</div>
                <div class="truncate">${escapeHtml(p.linea || 'Vajilla')} → ${escapeHtml(p.sublinea || 'Tazas')}${p.coleccion ? ' (' + escapeHtml(p.coleccion) + ')' : ''}</div>
                <div class="flex items-center justify-between pt-0.5">
                  <span class="font-mono text-mono-sm font-semibold ${hasStock ? 'text-on-success-container' : 'text-on-warning-container'}">
                    Stock: ${Number(p.stock_actual || 0)} und. (${hasStock ? 'Inmediata' : (p.politica_sin_stock === 'agotado' ? 'Agotado' : 'Preventa')})
                  </span>
                </div>
              </div>
            </div>
          </div>
          <div class="px-3 sm:px-md py-2 bg-light-surface-container-low border-t border-light-outline-variant flex items-center justify-between gap-2 mt-auto">
            <button data-id="${p.id}" class="btn-editar-producto font-label text-label-sm text-light-primary hover:underline cursor-pointer">Editar / Fotos</button>
            <div class="flex items-center gap-3">
              <button data-id="${p.id}" data-activo="${p.activo}" class="btn-toggle-producto font-label text-label-sm text-light-on-surface-variant hover:underline cursor-pointer">
                ${p.activo ? 'Desactivar' : 'Activar'}
              </button>
              <button data-id="${p.id}" data-nombre="${escapeHtml(p.nombre)}" class="btn-eliminar-producto font-label text-label-sm text-light-error hover:underline cursor-pointer">Eliminar</button>
            </div>
          </div>
        </div>`;
    }).join('');

    grid.querySelectorAll('.btn-toggle-producto').forEach(btn => {
      btn.addEventListener('click', async () => {
        const id = btn.dataset.id;
        const nuevoActivo = btn.dataset.activo !== 'true';
        await apiFetch(`/productos/${id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ activo: nuevoActivo })
        });
        loadProductos();
      });
    });
    grid.querySelectorAll('.btn-editar-producto').forEach(btn => {
      btn.addEventListener('click', () => {
        const p = productosAdminCache.find(x => String(x.id) === btn.dataset.id);
        if (!p) return;
        abrirFormProducto(p);
      });
    });
    grid.querySelectorAll('.btn-eliminar-producto').forEach(btn => {
      btn.addEventListener('click', () => {
        openConfirmModal({
          title: '¿Eliminar producto?',
          message: `Se eliminará "${btn.dataset.nombre}" y sus fotos del catálogo. Esta acción no se puede deshacer.`,
          confirmText: 'Sí, eliminar',
          onConfirm: async () => {
            await apiFetch(`/productos/${btn.dataset.id}`, { method: 'DELETE' });
            loadProductos();
          }
        });
      });
    });
  }

  const filtroProdEstado = document.getElementById('filtro-producto-estado');
  if (filtroProdEstado) filtroProdEstado.addEventListener('change', () => renderProductosGrid());
  const btnLimpiarProd = document.getElementById('btn-limpiar-filtros-productos');
  if (btnLimpiarProd) {
    btnLimpiarProd.addEventListener('click', () => {
      if (filtroProdEstado) filtroProdEstado.value = '';
      renderProductosGrid();
    });
  }

  const btnNuevoProducto = document.getElementById('btn-nuevo-producto');
  const formNuevoProducto = document.getElementById('form-nuevo-producto');
  const formProductoTitulo = document.getElementById('form-producto-titulo');
  const btnGuardarProducto = document.getElementById('btn-guardar-producto');
  const btnCancelarProducto = document.getElementById('btn-cancelar-producto');
  const npError = document.getElementById('np-error');
  const npImagenesActuales = document.getElementById('np-imagenes-actuales');
  const npFotosHint = document.getElementById('np-fotos-hint');

  // Helper de compresión automática con Canvas en el navegador
  async function comprimirImagenWeb(file, maxDimension = 1200, quality = 0.82) {
    return new Promise((resolve) => {
      if (!file.type || !file.type.startsWith('image/')) return resolve(file);
      const reader = new FileReader();
      reader.onload = (e) => {
        const img = new Image();
        img.onload = () => {
          let { width, height } = img;
          if (width > maxDimension || height > maxDimension) {
            if (width > height) {
              height = Math.round((height * maxDimension) / width);
              width = maxDimension;
            } else {
              width = Math.round((width * maxDimension) / height);
              height = maxDimension;
            }
          }
          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, width, height);

          canvas.toBlob((blob) => {
            if (!blob) return resolve(file);
            const nuevoFile = new File([blob], file.name.replace(/\.[^/.]+$/, "") + '.webp', {
              type: 'image/webp',
              lastModified: Date.now()
            });
            resolve(nuevoFile);
          }, 'image/webp', quality);
        };
        img.onerror = () => resolve(file);
        img.src = e.target.result;
      };
      reader.onerror = () => resolve(file);
      reader.readAsDataURL(file);
    });
  }

  function abrirFormProducto(producto) {
    editingProductoId = producto ? producto.id : null;
    if (formProductoTitulo) formProductoTitulo.textContent = producto ? 'Editar Producto / Cambiar Fotos' : 'Nuevo Producto';
    if (btnGuardarProducto) btnGuardarProducto.textContent = producto ? 'Guardar Cambios' : 'Crear Producto';

    const niNombre = document.getElementById('np-nombre'); if (niNombre) niNombre.value = producto ? producto.nombre : '';
    const niPrecio = document.getElementById('np-precio'); if (niPrecio) niPrecio.value = producto ? producto.precio : '';
    const niOferta = document.getElementById('np-precio-oferta'); if (niOferta) niOferta.value = producto && producto.precio_oferta ? producto.precio_oferta : '';
    const niPromoTag = document.getElementById('np-etiqueta-promo'); if (niPromoTag) niPromoTag.value = producto && producto.etiqueta_promo ? producto.etiqueta_promo : '';
    const niCosto = document.getElementById('np-costo-artesano'); if (niCosto) niCosto.value = producto && producto.costo_artesano ? producto.costo_artesano : '';
    const niSku = document.getElementById('np-sku'); if (niSku) niSku.value = producto && producto.sku ? producto.sku : '';
    const niEan = document.getElementById('np-ean'); if (niEan) niEan.value = producto && producto.ean ? producto.ean : '';
    const niStock = document.getElementById('np-stock'); if (niStock) niStock.value = producto && producto.stock_actual !== undefined ? producto.stock_actual : 0;
    const niPolStock = document.getElementById('np-politica-stock'); if (niPolStock) niPolStock.value = producto && producto.politica_sin_stock ? producto.politica_sin_stock : 'preventa';
    const niLinea = document.getElementById('np-linea'); if (niLinea) niLinea.value = producto && producto.linea ? producto.linea : 'Vajilla Artesanal';
    const niSublinea = document.getElementById('np-sublinea'); if (niSublinea) niSublinea.value = producto && producto.sublinea ? producto.sublinea : 'Tazas & Mugs';
    const niSubSub = document.getElementById('np-sub-sublinea'); if (niSubSub) niSubSub.value = producto && producto.sub_sublinea ? producto.sub_sublinea : '';
    const niCol = document.getElementById('np-coleccion'); if (niCol) niCol.value = producto && producto.coleccion ? producto.coleccion : '';
    const niTipo = document.getElementById('np-tipo'); if (niTipo) niTipo.value = producto && producto.tipo_producto ? producto.tipo_producto : '';
    const niModelo = document.getElementById('np-modelo'); if (niModelo) niModelo.value = producto && producto.modelo ? producto.modelo : '';
    const niColor = document.getElementById('np-color'); if (niColor) niColor.value = producto && producto.color ? producto.color : '';
    const niTamano = document.getElementById('np-tamano'); if (niTamano) niTamano.value = producto && producto.tamano_dimensiones ? producto.tamano_dimensiones : '';
    const niCaract = document.getElementById('np-caracteristicas'); if (niCaract) niCaract.value = producto && producto.caracteristicas ? producto.caracteristicas : '';
    const niDesc = document.getElementById('np-descripcion'); if (niDesc) niDesc.value = producto ? (producto.descripcion || '') : '';
    const niImg = document.getElementById('np-imagenes'); if (niImg) niImg.value = '';

    if (producto && Array.isArray(producto.imagenes) && producto.imagenes.length) {
      if (npImagenesActuales) {
        npImagenesActuales.innerHTML = producto.imagenes.map(src =>
          `<img src="${escapeHtml(src)}" onerror="this.onerror=null; this.src='/imagenes/Artesanitas/logo_artesanitas.peru.jpg';" class="w-14 h-14 object-cover rounded-lg border border-[#EBE5DE]">`).join('');
      }
      if (npFotosHint) npFotosHint.textContent = '(puedes seleccionar fotos nuevas para reemplazar las anteriores y guardarlas de forma permanente)';
    } else {
      if (npImagenesActuales) npImagenesActuales.innerHTML = '';
      if (npFotosHint) npFotosHint.textContent = '(hasta 6 fotos, la primera es la principal. Se optimizan automáticamente al guardar)';
    }

    if (npError) npError.classList.add('hidden');
    if (formNuevoProducto) formNuevoProducto.classList.remove('hidden');
    if (btnNuevoProducto) btnNuevoProducto.classList.add('hidden');
    if (formNuevoProducto) formNuevoProducto.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function cerrarFormProducto() {
    if (formNuevoProducto) {
      formNuevoProducto.classList.add('hidden');
      formNuevoProducto.reset();
    }
    if (btnNuevoProducto) btnNuevoProducto.classList.remove('hidden');
    if (npImagenesActuales) npImagenesActuales.innerHTML = '';
    editingProductoId = null;
    if (npError) npError.classList.add('hidden');
  }

  if (btnNuevoProducto) btnNuevoProducto.addEventListener('click', () => abrirFormProducto());
  if (btnCancelarProducto) btnCancelarProducto.addEventListener('click', cerrarFormProducto);

  if (formNuevoProducto) {
    formNuevoProducto.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (npError) npError.classList.add('hidden');

      const inputFiles = document.getElementById('np-imagenes')?.files || [];
      if (!editingProductoId && inputFiles.length === 0) {
        if (npError) {
          npError.textContent = 'Sube al menos una foto para el nuevo producto.';
          npError.classList.remove('hidden');
        }
        return;
      }

      const textoOriginalBtn = btnGuardarProducto ? btnGuardarProducto.textContent : '';
      if (btnGuardarProducto) {
        btnGuardarProducto.disabled = true;
        btnGuardarProducto.textContent = 'Optimizando fotos y guardando...';
      }

      try {
        const filesArray = [...inputFiles];
        const filesOptimizados = await Promise.all(filesArray.map(f => comprimirImagenWeb(f)));

        const formData = new FormData();
        formData.append('nombre', document.getElementById('np-nombre')?.value.trim() || '');
        formData.append('precio', document.getElementById('np-precio')?.value || '');
        formData.append('precio_oferta', document.getElementById('np-precio-oferta')?.value || '');
        formData.append('etiqueta_promo', document.getElementById('np-etiqueta-promo')?.value.trim() || '');
        formData.append('costo_artesano', document.getElementById('np-costo-artesano')?.value || '');
        formData.append('sku', document.getElementById('np-sku')?.value.trim() || '');
        formData.append('ean', document.getElementById('np-ean')?.value.trim() || '');
        formData.append('stock_actual', document.getElementById('np-stock')?.value || '0');
        formData.append('politica_sin_stock', document.getElementById('np-politica-stock')?.value || 'preventa');
        formData.append('linea', document.getElementById('np-linea')?.value || 'Vajilla Artesanal');
        formData.append('sublinea', document.getElementById('np-sublinea')?.value || 'Tazas & Mugs');
        formData.append('sub_sublinea', document.getElementById('np-sub-sublinea')?.value.trim() || '');
        formData.append('coleccion', document.getElementById('np-coleccion')?.value.trim() || '');
        formData.append('tipo_producto', document.getElementById('np-tipo')?.value.trim() || '');
        formData.append('modelo', document.getElementById('np-modelo')?.value.trim() || '');
        formData.append('color', document.getElementById('np-color')?.value.trim() || '');
        formData.append('tamano_dimensiones', document.getElementById('np-tamano')?.value.trim() || '');
        formData.append('caracteristicas', document.getElementById('np-caracteristicas')?.value.trim() || '');
        formData.append('descripcion', document.getElementById('np-descripcion')?.value.trim() || '');
        filesOptimizados.forEach(f => formData.append('imagenes', f));

        const res = await apiFetch(editingProductoId ? `/productos/${editingProductoId}` : '/productos', {
          method: editingProductoId ? 'PATCH' : 'POST',
          body: formData
        });
        const data = await res.json();
        if (res.ok && data.success) {
          cerrarFormProducto();
          loadProductos();
        } else {
          if (npError) {
            npError.textContent = data.message || 'Error al guardar el producto.';
            npError.classList.remove('hidden');
          }
        }
      } catch {
        if (npError) {
          npError.textContent = 'Error de conexión al guardar.';
          npError.classList.remove('hidden');
        }
      } finally {
        if (btnGuardarProducto) {
          btnGuardarProducto.disabled = false;
          btnGuardarProducto.textContent = textoOriginalBtn;
        }
      }
    });
  }

  // ── Pedidos & Preventas ──
  const ESTADO_PEDIDO_LABELS = {
    cotizado: '1. Cotizado / Solicitud',
    reservado: '2. Reserva Confirmada',
    encargado_artesano: '3. Encargado a Artesano',
    en_produccion: '4. En Pintura / Acabados',
    recibido_taller: '5. Listo en Taller Artesanitas (QA OK)',
    enviado: '6. Enviado (Shalom / Courier)',
    entregado: '7. Despachado / Entregado',
    post_venta: '8. Post-Venta Completada',
    cancelado: 'Cancelado'
  };
  const ETAPA_ARTESANO_LABELS = {
    recibido: '1. Solicitud recibida',
    modelado: '2. En Modelado (arcilla/onzas)',
    primer_horno: '3. 1° Horno (Bizcocho)',
    segundo_horno: '4. 2° Horno (Alta temp.)',
    pintado_acabados: '5. Pintado y logos',
    listo_revision_qa: '6. Listo p/ Revisión QA',
    enviado_taller: '7. Enviado a Taller Artesanitas'
  };

  const filtroPedidoSearch = document.getElementById('filtro-pedido-search');
  const filtroPedidoEntrega = document.getElementById('filtro-pedido-entrega');
  const filtroPedidoPago = document.getElementById('filtro-pedido-pago');
  const filtroPedidoEstado = document.getElementById('filtro-pedido-estado');
  const btnLimpiarFiltrosPedidos = document.getElementById('btn-limpiar-filtros-pedidos');
  const badgePedidosCount = document.getElementById('badge-pedidos-count');

  function filtrosPedidosQuery() {
    const params = new URLSearchParams();
    const filtroVoucher = document.getElementById('filtro-pedido-voucher');
    if (filtroPedidoSearch && filtroPedidoSearch.value.trim()) params.set('search', filtroPedidoSearch.value.trim());
    if (filtroPedidoEntrega && filtroPedidoEntrega.value) params.set('tipo_entrega', filtroPedidoEntrega.value);
    if (filtroPedidoPago && filtroPedidoPago.value) params.set('estado_pago', filtroPedidoPago.value);
    if (filtroVoucher && filtroVoucher.value) params.set('voucher_ia', filtroVoucher.value);
    if (filtroPedidoEstado && filtroPedidoEstado.value) params.set('estado_pedido', filtroPedidoEstado.value);
    return params.toString();
  }

  let pedidosCache = [];
  let pedidosVistaFiltro = 'activos'; // 'activos' | 'transito' | 'postventa' | 'archivados' | 'todos'
  let selectedPedidoId = null;
  let omsActiveInspTab = 'oms-panel-tracking';
  let pedidosPage = 1;
  const PEDIDOS_PAGE_SIZE = 18;
  const ARCHIVED_PEDIDO_STATES = new Set(['enviado', 'entregado', 'post_venta', 'cancelado']);

  function esPedidoArchivado(p) {
    return ARCHIVED_PEDIDO_STATES.has(String(p?.estado_pedido || '').toLowerCase());
  }

  function updatePedidosVistaButtons(counts) {
    const { activos, transito, postventa, archivados, total } = counts;
    const modes = [
      { id: 'activos', countId: 'count-pedidos-activos', val: activos },
      { id: 'transito', countId: 'count-pedidos-transito', val: transito },
      { id: 'postventa', countId: 'count-pedidos-postventa', val: postventa },
      { id: 'archivados', countId: 'count-pedidos-archivados', val: archivados },
      { id: 'todos', countId: 'count-pedidos-todos', val: total }
    ];
    const activeCls = 'inline-flex items-center gap-xs px-md py-xs rounded-full bg-light-primary text-light-on-primary transition-colors duration-state-change cursor-pointer shrink-0 whitespace-nowrap';
    const idleCls = 'inline-flex items-center gap-xs px-md py-xs rounded-full bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface-variant hover:text-light-on-surface transition-colors duration-state-change cursor-pointer shrink-0 whitespace-nowrap';

    modes.forEach(m => {
      const btn = document.getElementById(`btn-pedidos-vista-${m.id}`);
      const cEl = document.getElementById(m.countId);
      const isAct = pedidosVistaFiltro === m.id;
      if (btn) {
        btn.className = isAct ? activeCls : idleCls;
        btn.setAttribute('aria-selected', String(isAct));
      }
      if (cEl) cEl.textContent = m.val;
    });

    const resEl = document.getElementById('pedidos-vista-resumen');
    if (resEl) {
      const labels = {
        activos: `Mostrando ${activos} órdenes por entregar`,
        transito: `Mostrando ${transito} órdenes en tránsito`,
        postventa: `Mostrando ${postventa} casos post-venta`,
        archivados: `Mostrando ${archivados} órdenes entregadas / cerradas`,
        todos: `Vista global: ${total} órdenes registradas`
      };
      resEl.textContent = labels[pedidosVistaFiltro] || '';
    }
  }

  ['activos', 'transito', 'postventa', 'archivados', 'todos'].forEach(mode => {
    const b = document.getElementById(`btn-pedidos-vista-${mode}`);
    if (b) {
      b.addEventListener('click', () => {
        pedidosVistaFiltro = mode;
        pedidosPage = 1;
        renderPedidosTable();
      });
    }
  });

  const btnOmsToggleFiltros = document.getElementById('btn-oms-toggle-filtros');
  const omsPanelFiltros = document.getElementById('oms-panel-filtros');
  if (btnOmsToggleFiltros && omsPanelFiltros) {
    btnOmsToggleFiltros.addEventListener('click', () => {
      omsPanelFiltros.classList.toggle('hidden');
    });
  }

  const btnPedidosPrev = document.getElementById('btn-pedidos-prev');
  const btnPedidosNext = document.getElementById('btn-pedidos-next');
  if (btnPedidosPrev) {
    btnPedidosPrev.addEventListener('click', () => {
      if (pedidosPage > 1) {
        pedidosPage--;
        renderPedidosTable();
      }
    });
  }
  if (btnPedidosNext) {
    btnPedidosNext.addEventListener('click', () => {
      pedidosPage++;
      renderPedidosTable();
    });
  }

  const btnAuditarPendientes = document.getElementById('btn-auditar-vouchers-pendientes');
  if (btnAuditarPendientes) {
    btnAuditarPendientes.addEventListener('click', async () => {
      const originalHtml = btnAuditarPendientes.innerHTML;
      btnAuditarPendientes.disabled = true;
      btnAuditarPendientes.textContent = 'Auditando con IA...';
      try {
        const res = await apiFetch('/pedidos/reanalizar-pendientes', { method: 'POST' });
        const data = await res.json();
        if (res.ok && data.success) {
          window.LpsModal.toast(
            data.total === 0
              ? 'No hay vouchers pendientes de validación.'
              : `Auditoría IA completada: ${data.verificados} de ${data.procesados} voucher(s) validados.`,
            'success'
          );
          await loadPedidos();
        } else {
          window.LpsModal.toast(data.message || 'No se pudo ejecutar la auditoría IA.', 'error');
        }
      } catch {
        window.LpsModal.toast('Error de conexión al auditar vouchers.', 'error');
      } finally {
        btnAuditarPendientes.disabled = false;
        btnAuditarPendientes.innerHTML = originalHtml;
      }
    });
  }

  async function loadPedidos() {
    try {
      const qs = filtrosPedidosQuery();
      const res = await apiFetch('/pedidos' + (qs ? `?${qs}` : ''));
      const data = await res.json();
      pedidosCache = (data && data.pedidos) || [];

      // Actualizar KPIs (excluyendo pedidos descartados/cancelados de los montos válidos)
      const pedidosValidos = pedidosCache.filter(p => String(p.estado_pedido || '').toLowerCase() !== 'cancelado');
      const total = pedidosValidos.length;
      const activosCount = pedidosCache.filter(p => !esPedidoArchivado(p)).length;
      const recaudado = pedidosValidos.reduce((acc, p) => acc + Number(p.monto_pagado || 0), 0);
      const saldo = pedidosValidos.reduce((acc, p) => acc + Math.max(0, Number(p.saldo_pendiente || 0)), 0);
      const provinciaCount = pedidosValidos.filter(p => p.tipo_entrega === 'provincia').length;
      const localCount = pedidosValidos.filter(p => p.tipo_entrega === 'recojo_local').length;

      const kpT = document.getElementById('kpi-pedidos-total'); if (kpT) kpT.textContent = total;
      const kpR = document.getElementById('kpi-pedidos-recaudado'); if (kpR) kpR.textContent = `S/ ${recaudado.toFixed(2)}`;
      const kpS = document.getElementById('kpi-pedidos-saldo'); if (kpS) kpS.textContent = `S/ ${saldo.toFixed(2)}`;
      const kpE = document.getElementById('kpi-pedidos-envios'); if (kpE) kpE.textContent = `${provinciaCount} Shalom / ${localCount} Taller`;

      if (badgePedidosCount) {
        if (activosCount > 0) {
          badgePedidosCount.textContent = activosCount;
          badgePedidosCount.classList.remove('hidden');
        } else {
          badgePedidosCount.classList.add('hidden');
        }
      }

      const omsSub = document.getElementById('oms-header-sub');
      if (omsSub) {
        const postVentaCount = pedidosCache.filter(p => String(p.estado_pedido || '').toLowerCase() === 'post_venta').length;
        omsSub.textContent = `${activosCount} órdenes por entregar · S/ ${saldo.toFixed(2)} por cobrar · ${postVentaCount} post-venta`;
      }

      renderPedidosTable();
      if (typeof renderOverviewDashboard === 'function') renderOverviewDashboard();
    } catch (err) {
      console.error('Error cargando pedidos:', err);
    }
  }

  function getEstadoBadgeMinimal(estado) {
    const e = String(estado || '').toLowerCase();
    if (e === 'entregado') return { label: 'Entregado', cls: 'bg-success-container text-on-success-container' };
    if (e === 'enviado') return { label: 'En Tránsito', cls: 'bg-info-container text-on-info-container' };
    if (e === 'post_venta') return { label: 'Post-Venta', cls: 'bg-light-error-container text-light-on-error-container' };
    if (e === 'cancelado') return { label: 'Cancelado', cls: 'bg-light-error-container text-light-on-error-container' };
    if (e === 'encargado_artesano' || e === 'en_produccion') return { label: 'En Taller', cls: 'bg-warning-container text-on-warning-container' };
    if (e === 'recibido_taller') return { label: 'Listo Taller', cls: 'bg-success-container text-on-success-container' };
    if (e === 'cotizado') return { label: 'Cotizado', cls: 'bg-light-surface-container text-light-primary' };
    return { label: 'Reserva Conf.', cls: 'bg-info-container text-on-info-container' };
  }

  function bindOmsInspectorTabs() {
    document.querySelectorAll('.oms-insp-tab').forEach(tab => {
      if (tab.dataset.boundOmsTab === '1') return;
      tab.dataset.boundOmsTab = '1';
      tab.addEventListener('click', () => {
        omsActiveInspTab = tab.getAttribute('data-oms-tab') || 'oms-panel-tracking';
        applyOmsInspectorTabState();
      });
    });
  }

  function applyOmsInspectorTabState() {
    document.querySelectorAll('.oms-insp-tab').forEach(t => {
      const target = t.getAttribute('data-oms-tab');
      const isAct = target === omsActiveInspTab;
      t.setAttribute('aria-selected', String(isAct));
      t.className = isAct
        ? 'oms-insp-tab py-md border-b-2 border-light-primary text-light-primary font-label text-label-md whitespace-nowrap cursor-pointer'
        : 'oms-insp-tab py-md border-b-2 border-transparent text-light-on-surface-variant hover:text-light-on-surface font-label text-label-md whitespace-nowrap cursor-pointer';
    });
    document.querySelectorAll('.oms-insp-panel').forEach(panelEl => {
      panelEl.classList.toggle('hidden', panelEl.id !== omsActiveInspTab);
    });
  }

  function resolverProductoDeItemPedido(item, fallbackOrder) {
    const poolProds = (inventarioCache && inventarioCache.length > 0) ? inventarioCache : (productosAdminCache || []);
    const itemSlug = String(item?.slug || item?.producto_slug || fallbackOrder?.producto_slug || '').trim().toLowerCase();
    const itemSku = String(item?.sku || '').trim();
    const itemId = String(item?.producto_id || item?.id || '');
    const itemNombre = String(item?.nombre || fallbackOrder?.producto_nombre || '').trim().toLowerCase();

    let prod = null;
    if (itemId) prod = poolProds.find(x => String(x.id) === itemId);
    if (!prod && itemSku) prod = poolProds.find(x => String(x.sku || '').trim() === itemSku);
    if (!prod && itemSlug) prod = poolProds.find(x => String(x.slug || '').trim().toLowerCase() === itemSlug);
    if (!prod && itemNombre) prod = poolProds.find(x => String(x.nombre || '').trim().toLowerCase() === itemNombre);

    const sku = itemSku || (prod && prod.sku) || '';
    const imgs = [];
    if (item?.imagen && !String(item.imagen).includes('logo_artesanitas.peru.jpg')) imgs.push(item.imagen);
    if (prod && Array.isArray(prod.imagenes)) {
      prod.imagenes.forEach(u => {
        if (u && !imgs.includes(u)) imgs.push(u);
      });
    }
    const foto = imgs[0] || '/imagenes/Artesanitas/logo_artesanitas.peru.jpg';
    return {
      sku,
      foto,
      imagenes: imgs.length > 0 ? imgs : [foto],
      prod,
      nombre: item?.nombre || (prod && prod.nombre) || fallbackOrder?.producto_nombre || 'Pieza artesanal',
      precio: item?.precio !== undefined ? Number(item.precio) : (prod ? Number(prod.precio_oferta || prod.precio || 0) : Number(fallbackOrder?.producto_precio || 0)),
      stock_actual: prod ? prod.stock_actual : undefined
    };
  }

  function renderOmsInspector(p) {
    const emptyEl = document.getElementById('oms-inspector-empty');
    const contentEl = document.getElementById('oms-inspector-content');
    if (!emptyEl || !contentEl) return;
    if (!p) {
      emptyEl.classList.remove('hidden');
      contentEl.classList.add('hidden');
      return;
    }
    emptyEl.classList.add('hidden');
    contentEl.classList.remove('hidden');
    bindOmsInspectorTabs();
    applyOmsInspectorTabState();

    const codOrden = p.codigo_pedido || ('DAP-' + p.id);
    const registradoEl = 'Compra: ' + (getFechaCompraPedido(p).completa || '—');
    const cleanPhone = String(p.whatsapp || '').replace(/\D/g, '');
    const esLocal = p.tipo_entrega === 'recojo_local';
    const infoEntregaInsp = getInfoEntregaPedido(p);

    const codeEl = document.getElementById('oms-insp-code'); if (codeEl) codeEl.textContent = codOrden;
    const dateEl = document.getElementById('oms-insp-date'); if (dateEl) dateEl.textContent = registradoEl;
    const cliEl = document.getElementById('oms-insp-client'); if (cliEl) cliEl.textContent = p.nombre || 'Cliente';
    const dniEl = document.getElementById('oms-insp-dni'); if (dniEl) dniEl.textContent = `DNI: ${p.dni || '—'} · Cel: ${p.whatsapp || '—'}`;
    const waEl = document.getElementById('oms-insp-wa');
    if (waEl) waEl.href = cleanPhone ? `https://wa.me/51${cleanPhone}` : '#';

    // Timeline 4 pasos
    const est = String(p.estado_pedido || 'reservado').toLowerCase();
    const stepIdx = (est === 'entregado' || est === 'post_venta') ? 4 : (est === 'enviado' ? 3 : ((est === 'encargado_artesano' || est === 'en_produccion' || est === 'recibido_taller') ? 2 : 1));
    const timelineEl = document.getElementById('oms-insp-timeline');
    if (timelineEl) {
      const steps = ['Reserva', 'Taller OT', 'Despacho', 'Entregado'];
      timelineEl.innerHTML = steps.map((label, i) => {
        const num = i + 1;
        const barCls = num < stepIdx ? 'bg-success' : (num === stepIdx ? 'bg-light-primary' : 'bg-light-surface-variant');
        const txtCls = num < stepIdx ? 'text-on-success-container' : (num === stepIdx ? 'text-light-primary' : 'text-light-on-surface-variant');
        return `<div class="flex flex-col gap-xs"><div class="h-1.5 rounded-full ${barCls}"></div><span class="font-label text-label-sm ${txtCls}">${label}</span></div>`;
      }).join('');
    }

    // Ítems & Agencia
    const itemsEl = document.getElementById('oms-insp-items');
    if (itemsEl) {
      const rawOrderItems = (p.items && Array.isArray(p.items) && p.items.length > 0)
        ? p.items
        : [{ slug: p.producto_slug, nombre: p.producto_nombre || 'Pieza artesanal', cantidad: Number(p.cantidad || 1), precio: Number(p.producto_precio || 0) }];
      const resolvedItems = rawOrderItems.map(it => ({
        cant: Number(it.cantidad || 1),
        info: resolverProductoDeItemPedido(it, p)
      }));
      itemsEl.innerHTML = resolvedItems.map((entry, idx) => `
        <div class="flex items-center gap-2.5 py-1">
          <img data-oms-item-zoom="${idx}" src="${escapeHtml(entry.info.foto)}" alt="${escapeHtml(entry.info.nombre)}" title="Tocar para ampliar foto"
            onerror="this.onerror=null;this.src='/imagenes/Artesanitas/logo_artesanitas.peru.jpg';"
            class="w-10 h-10 rounded object-cover border border-light-outline-variant shrink-0 bg-white cursor-zoom-in hover:ring-2 hover:ring-light-primary transition-all">
          <div class="min-w-0 flex-1">
            <div class="font-body text-body-sm font-medium text-light-on-surface leading-snug">${entry.cant}x ${escapeHtml(entry.info.nombre)}</div>
            <div class="font-mono text-[11px] text-light-primary">${entry.info.sku ? 'SKU ' + escapeHtml(entry.info.sku) : 'Sin SKU'}</div>
          </div>
        </div>
      `).join('');
      itemsEl.querySelectorAll('img[data-oms-item-zoom]').forEach(img => {
        img.addEventListener('click', (e) => {
          e.stopPropagation();
          const idx = Number(img.getAttribute('data-oms-item-zoom') || 0);
          const entry = resolvedItems[idx];
          if (entry) {
            abrirVisorProductoRapido({
              nombre: entry.info.nombre,
              sku: entry.info.sku,
              stock_actual: entry.info.stock_actual,
              precio: entry.info.precio,
              imagenes: entry.info.imagenes
            }, 0);
          }
        });
      });
    }
    const addrEl = document.getElementById('oms-insp-address');
    if (addrEl) addrEl.textContent = esLocal ? 'Recojo en Local — Taller Artesanitas - Trujillo (Gratis)' : `${p.empresa_envio || 'Agencia Shalom'} — ${p.sede_shalom || 'Por definir'}`;
    const refEl = document.getElementById('oms-insp-ref');
    if (refEl) refEl.textContent = p.direccion_adicional ? `Ref: ${p.direccion_adicional}` : '';
    const metaEl = document.getElementById('oms-insp-entrega-meta');
    if (metaEl) metaEl.textContent = `${infoEntregaInsp ? infoEntregaInsp.txt + ' · ' : ''}${esLocal ? 'Flete S/ 0.00' : `Flete S/ ${Number(p.costo_envio || 0).toFixed(2)}`}${p.guia_envio ? ` · Guía: ${p.guia_envio}` : ''}`;

    // Tab 1: Taller Aliado & OT completa
    const estadoOpts = Object.keys(ESTADO_PEDIDO_LABELS).map(k =>
      `<option value="${k}" ${p.estado_pedido === k ? 'selected' : ''}>${ESTADO_PEDIDO_LABELS[k]}</option>`).join('');
    const otSlot = document.getElementById('oms-insp-ot-slot');
    if (otSlot) {
      const chk = (p.qa_checklist && typeof p.qa_checklist === 'object') ? p.qa_checklist : {};
      otSlot.innerHTML = `
        <div class="flex items-center justify-between gap-sm">
          <span class="font-label text-label-sm text-light-on-surface-variant uppercase">Taller Aliado &amp; OT</span>
          <span class="font-mono text-mono-sm ${p.qa_estado === 'aprobado' ? 'text-success' : (p.qa_estado === 'observado' ? 'text-light-error' : 'text-light-on-surface-variant')}">QA: ${p.qa_estado === 'aprobado' ? 'OK' : (p.qa_estado === 'observado' ? 'Obs.' : 'Pend.')}</span>
        </div>
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-sm">
          <select id="oms-insp-estado-sel" class="py-xs px-sm rounded border border-light-outline-variant bg-light-surface-container-lowest text-body-sm text-light-on-surface">
            ${estadoOpts}
          </select>
          <input type="text" list="lista-artesanos-datalist" id="oms-insp-artesano-inp" value="${escapeHtml(p.artesano_nombre || '')}" placeholder="Asignar taller..."
            class="py-xs px-sm rounded border border-light-outline-variant bg-light-surface-container-lowest text-body-sm text-light-on-surface focus:outline-none focus:border-light-primary">
        </div>
        <details class="bg-light-surface-container-low border border-light-outline-variant rounded p-md space-y-sm">
          <summary class="font-label text-label-md text-light-primary cursor-pointer select-none">Detalles completos de OT, QA &amp; Guía Shalom ▾</summary>
          <div class="space-y-sm pt-sm border-t border-light-outline-variant">
            <div class="grid grid-cols-2 gap-sm">
              <input type="number" step="0.01" min="0" id="oms-insp-costo-art" value="${p.costo_artesano_total !== null && p.costo_artesano_total !== undefined ? Number(p.costo_artesano_total) : ''}" placeholder="Cotización S/ (Art.)"
                class="w-full px-2 py-1.5 text-body-sm rounded border border-light-outline-variant bg-white">
              <select id="oms-insp-etapa-art" class="px-2 py-1.5 text-body-sm rounded border border-light-outline-variant bg-white">
                ${Object.keys(ETAPA_ARTESANO_LABELS).map(k => `<option value="${k}" ${(p.etapa_artesano || 'recibido') === k ? 'selected' : ''}>${ETAPA_ARTESANO_LABELS[k]}</option>`).join('')}
              </select>
            </div>
            <div class="grid grid-cols-2 gap-sm">
              <input type="date" id="oms-insp-fecha-art" value="${p.fecha_compromiso_artesano ? String(p.fecha_compromiso_artesano).slice(0, 10) : ''}"
                class="px-2 py-1.5 text-body-sm rounded border border-light-outline-variant bg-white" title="Fecha compromiso artesano">
              <select id="oms-insp-qa-estado" class="px-2 py-1.5 text-body-sm rounded border border-light-outline-variant bg-white">
                <option value="pendiente" ${(p.qa_estado || 'pendiente') === 'pendiente' ? 'selected' : ''}>QA Pendiente</option>
                <option value="aprobado" ${p.qa_estado === 'aprobado' ? 'selected' : ''}>QA Aprobado (OK)</option>
                <option value="observado" ${p.qa_estado === 'observado' ? 'selected' : ''}>QA Observado</option>
              </select>
            </div>
            <textarea rows="2" id="oms-insp-espec-art" placeholder="Especificaciones: onzas, colores, logos..."
              class="w-full px-2 py-1.5 text-body-sm rounded border border-light-outline-variant bg-white">${escapeHtml(p.especificaciones_artesano || '')}</textarea>
            <div class="grid grid-cols-2 gap-xs text-body-sm bg-white p-sm rounded border border-light-outline-variant">
              <label class="inline-flex items-center gap-1 cursor-pointer"><input type="checkbox" id="oms-qa-onzas" ${chk.onzas ? 'checked' : ''} class="accent-[#006A61]"> Onzas / Tam.</label>
              <label class="inline-flex items-center gap-1 cursor-pointer"><input type="checkbox" id="oms-qa-logos" ${chk.logos ? 'checked' : ''} class="accent-[#006A61]"> Logos / Marca</label>
              <label class="inline-flex items-center gap-1 cursor-pointer"><input type="checkbox" id="oms-qa-colores" ${chk.colores ? 'checked' : ''} class="accent-[#006A61]"> Colores</label>
              <label class="inline-flex items-center gap-1 cursor-pointer"><input type="checkbox" id="oms-qa-acabados" ${chk.acabados ? 'checked' : ''} class="accent-[#006A61]"> Acabados</label>
            </div>
            <input type="text" id="oms-insp-qa-obs" value="${escapeHtml(p.qa_observaciones || '')}" placeholder="Observación QA"
              class="w-full px-2 py-1.5 text-body-sm rounded border border-light-outline-variant bg-white">
            <div class="grid grid-cols-2 gap-sm">
              <input type="text" id="oms-insp-ciudad" value="${escapeHtml(p.ciudad_destino || '')}" placeholder="Ciudad destino"
                class="px-2 py-1.5 text-body-sm rounded border border-light-outline-variant bg-white">
              <input type="date" id="oms-insp-fecha-cli" value="${p.fecha_entrega ? String(p.fecha_entrega).slice(0, 10) : ''}"
                class="px-2 py-1.5 text-body-sm rounded border border-light-outline-variant bg-white" title="Fecha entrega cliente">
            </div>
            <div class="flex items-center gap-sm">
              <input type="text" id="oms-insp-empresa" value="${escapeHtml(p.empresa_envio || 'Shalom')}" placeholder="Courier"
                class="w-24 px-2 py-1.5 text-body-sm rounded border border-light-outline-variant bg-white">
              <input type="text" id="oms-insp-guia" value="${escapeHtml(p.guia_envio || '')}" placeholder="N° Guía / Ticket"
                class="flex-1 px-2 py-1.5 font-mono text-mono-sm rounded border border-light-outline-variant bg-white">
              <button type="button" id="oms-insp-save-ot" class="bg-light-primary hover:bg-light-primary-container text-light-on-primary px-md py-1.5 rounded font-label text-label-md cursor-pointer">
                Guardar
              </button>
            </div>
          </div>
        </details>
      `;

      const selEstado = document.getElementById('oms-insp-estado-sel');
      if (selEstado) {
        const prevEstado = String(p.estado_pedido || 'reservado');
        selEstado.addEventListener('change', async () => {
          const nextEstado = selEstado.value;
          if (nextEstado === prevEstado) return;
          const prevLabel = ESTADO_PEDIDO_LABELS[prevEstado] || prevEstado;
          const nextLabel = ESTADO_PEDIDO_LABELS[nextEstado] || selEstado.options[selEstado.selectedIndex]?.textContent || nextEstado;
          let archiveNotice = '';
          if (nextEstado === 'enviado') {
            archiveNotice = '\n\nEste cambio moverá la orden fuera de "Por Entregar" hacia la cola "En Tránsito" (Shalom / Courier).';
          } else if (nextEstado === 'entregado') {
            archiveNotice = '\n\nEste cambio marcará la orden como entregada y la moverá a "Entregados".';
          } else if (nextEstado === 'post_venta') {
            archiveNotice = '\n\nEste cambio moverá la orden a la cola de "Post-Venta".';
          } else if (nextEstado === 'cancelado') {
            archiveNotice = '\n\nEsta acción anulará la orden y la moverá a "Entregados / Cerrados".';
          }
          const ok = await window.LpsModal.confirm(
            `¿Confirmas cambiar el estado de ${codOrden} de "${prevLabel}" a "${nextLabel}"?${archiveNotice}`,
            {
              title: 'Confirmar cambio de estado',
              confirmText: 'Sí, cambiar estado',
              cancelText: 'Cancelar',
              danger: nextEstado === 'cancelado'
            }
          );
          if (!ok) {
            selEstado.value = prevEstado;
            return;
          }
          const res = await apiFetch(`/pedidos/${p.id}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ estado_pedido: nextEstado })
          });
          if (!res.ok) {
            selEstado.value = prevEstado;
            window.LpsModal.toast('No se pudo actualizar el estado del pedido.', 'error');
            return;
          }
          window.LpsModal.toast(`Estado actualizado a "${nextLabel}".`, 'success');
          loadPedidos();
        });
      }
      const inpArtesano = document.getElementById('oms-insp-artesano-inp');
      if (inpArtesano) {
        inpArtesano.addEventListener('change', async () => {
          const val = inpArtesano.value.trim();
          const res = await apiFetch(`/pedidos/${p.id}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ artesano_nombre: val })
          });
          if (res.ok) {
            window.LpsModal.toast(val ? `Taller asignado: ${val}` : 'Taller desasignado.', 'success');
            loadPedidos();
            loadArtesanos();
          }
        });
      }
      const btnSaveOt = document.getElementById('oms-insp-save-ot');
      if (btnSaveOt) {
        btnSaveOt.addEventListener('click', async () => {
          btnSaveOt.textContent = '...';
          const payload = {
            guia_envio: document.getElementById('oms-insp-guia')?.value.trim() || '',
            empresa_envio: document.getElementById('oms-insp-empresa')?.value.trim() || 'Shalom',
            ciudad_destino: document.getElementById('oms-insp-ciudad')?.value.trim() || '',
            fecha_entrega: document.getElementById('oms-insp-fecha-cli')?.value || undefined,
            artesano_nombre: document.getElementById('oms-insp-artesano-inp')?.value.trim() || '',
            costo_artesano_total: document.getElementById('oms-insp-costo-art')?.value.trim() || '',
            etapa_artesano: document.getElementById('oms-insp-etapa-art')?.value || 'recibido',
            fecha_compromiso_artesano: document.getElementById('oms-insp-fecha-art')?.value || '',
            especificaciones_artesano: document.getElementById('oms-insp-espec-art')?.value.trim() || '',
            qa_estado: document.getElementById('oms-insp-qa-estado')?.value || 'pendiente',
            qa_observaciones: document.getElementById('oms-insp-qa-obs')?.value.trim() || '',
            qa_checklist: {
              onzas: Boolean(document.getElementById('oms-qa-onzas')?.checked),
              logos: Boolean(document.getElementById('oms-qa-logos')?.checked),
              colores: Boolean(document.getElementById('oms-qa-colores')?.checked),
              acabados: Boolean(document.getElementById('oms-qa-acabados')?.checked)
            }
          };
          await apiFetch(`/pedidos/${p.id}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
          });
          window.LpsModal.toast('OT y logística guardadas.', 'success');
          loadPedidos();
          loadArtesanos();
          loadBiResumen();
        });
      }
    }

    // Tab 2: Finanzas & IA
    const finSlot = document.getElementById('oms-insp-finanzas-slot');
    if (finSlot) {
      const verif = p.voucher_verificacion_ia || 'pendiente';
      const op = p.voucher_nro_operacion ? `Op #${escapeHtml(p.voucher_nro_operacion)}` : 'Sin N° Op';
      const mDet = p.voucher_monto_detectado != null ? ` · S/ ${Number(p.voucher_monto_detectado).toFixed(2)}` : '';
      const ent = p.voucher_entidad_detectada ? ` (${escapeHtml(p.voucher_entidad_detectada)})` : '';
      const iaBannerCls = verif === 'verificado'
        ? 'bg-success-container text-on-success-container'
        : (verif === 'duplicado' ? 'bg-light-error-container text-light-on-error-container' : 'bg-warning-container text-on-warning-container');
      const iaText = verif === 'verificado'
        ? `IA OK · ${op}${mDet}${ent}`
        : (verif === 'duplicado' ? `ALERTA IA: Duplicado (${op})` : (verif === 'monto_difiere' ? `OBS. IA: Monto difiere (${op}${mDet})` : `IA: ${p.voucher_nro_operacion ? op + mDet : 'Pendiente validación'}`));
      const pagoOpts = Object.keys(PAGO_LABELS).map(k => `<option value="${k}" ${p.estado_pago === k ? 'selected' : ''}>${PAGO_LABELS[k]}</option>`).join('');
      const waValidarMsg = verif === 'duplicado'
        ? `Hola ${p.nombre}! Te escribimos de Artesanitas Perú. Notamos que tu pedido ${codOrden} registra el mismo N° de operación (${op}) que otro pedido reciente. ¿Nos confirmas si se envió por error?`
        : `Hola ${p.nombre}! Te escribimos de Artesanitas Perú. Al revisar el comprobante de tu pedido ${codOrden}, notamos una diferencia en el monto (${op}${mDet}). ¿Podrías ayudarnos a confirmarlo?`;
      const waValidarUrl = `https://wa.me/51${cleanPhone}?text=${encodeURIComponent(waValidarMsg)}`;
      const esCancelado = String(p.estado_pedido || '').toLowerCase() === 'cancelado';

      finSlot.innerHTML = `
        <div class="grid grid-cols-2 gap-md">
          <div class="p-md rounded bg-light-surface-container-low border border-light-outline-variant flex flex-col gap-xs">
            <span class="font-body text-body-sm text-light-on-surface-variant">Abonado (de S/ ${Number(p.producto_precio || 0).toFixed(2)})</span>
            <span class="font-headline text-headline-md text-on-success-container font-mono tabular-nums">S/ ${Number(p.monto_pagado || 0).toFixed(2)}</span>
          </div>
          <div class="p-md rounded ${Number(p.saldo_pendiente) > 0 ? 'bg-warning-container' : 'bg-success-container'} border border-light-outline-variant flex flex-col gap-xs">
            <span class="font-body text-body-sm ${Number(p.saldo_pendiente) > 0 ? 'text-on-warning-container' : 'text-on-success-container'}">Saldo por cobrar</span>
            <span class="font-headline text-headline-md ${Number(p.saldo_pendiente) > 0 ? 'text-on-warning-container' : 'text-on-success-container'} font-mono tabular-nums">S/ ${Math.max(0, Number(p.saldo_pendiente || 0)).toFixed(2)}</span>
          </div>
        </div>

        <div class="p-md rounded ${iaBannerCls} flex items-center justify-between gap-sm">
          <div class="flex items-center gap-xs min-w-0">
            <span class="material-symbols-outlined text-title-md shrink-0" aria-hidden="true">${verif === 'verificado' ? 'verified' : 'warning'}</span>
            <span class="font-label text-label-md truncate">${iaText}</span>
          </div>
          ${p.tiene_comprobante ? `<button type="button" id="oms-insp-ver-voucher" class="underline font-label text-label-sm shrink-0 cursor-pointer">Ver Voucher</button>` : ''}
        </div>

        ${(!esCancelado && (verif === 'duplicado' || verif === 'monto_difiere')) ? `
          <div class="flex flex-wrap items-center gap-sm">
            <a href="${waValidarUrl}" target="_blank" rel="noreferrer" class="px-md py-xs rounded bg-success-container text-on-success-container font-label text-label-sm">Validar cliente</a>
            <button type="button" id="oms-insp-aprobar-ia" class="px-md py-xs rounded border border-light-outline-variant bg-white font-label text-label-sm cursor-pointer">✓ Válido</button>
            <button type="button" id="oms-insp-descartar" class="px-md py-xs rounded bg-light-error-container text-light-on-error-container font-label text-label-sm cursor-pointer">Descartar / Archivar</button>
          </div>
        ` : ''}

        <div class="flex items-center justify-between gap-sm">
          <label class="font-label text-label-md text-light-on-surface-variant">Estado de Pago:</label>
          <select id="oms-insp-pago-sel" class="px-3 py-1.5 rounded border border-light-outline-variant bg-white font-label text-label-md cursor-pointer">
            ${pagoOpts}
          </select>
        </div>

        ${p.notas ? `<div class="p-sm rounded bg-light-surface-container-low border border-light-outline-variant text-body-sm text-light-on-surface"><strong>Nota:</strong> ${escapeHtml(p.notas)}</div>` : ''}

        <button type="button" id="oms-insp-abonos" class="w-full py-sm px-md rounded border border-light-outline-variant bg-light-surface-container-lowest hover:bg-light-surface-container font-label text-label-md text-light-primary cursor-pointer">
          + Registrar 2° / 3° Pago o Nota (${Number(p.pagos_adicionales_count || 0) + 1} movs.)
        </button>
      `;

      const btnVerV = document.getElementById('oms-insp-ver-voucher');
      if (btnVerV) btnVerV.addEventListener('click', () => abrirModalVisorVoucher(p.id));
      const btnAbonos = document.getElementById('oms-insp-abonos');
      if (btnAbonos) btnAbonos.addEventListener('click', () => abrirModalAbonoNotas(p.id));
      const btnDescartar = document.getElementById('oms-insp-descartar');
      if (btnDescartar) {
        btnDescartar.addEventListener('click', () => abrirModalDescartarPedido({ id: p.id, codigo: codOrden, nombre: p.nombre, alerta: verif }));
      }
      const btnAprobarIa = document.getElementById('oms-insp-aprobar-ia');
      if (btnAprobarIa) {
        btnAprobarIa.addEventListener('click', async () => {
          btnAprobarIa.disabled = true;
          const res = await apiFetch(`/pedidos/${p.id}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ voucher_verificacion_ia: 'verificado' })
          });
          if (res.ok) {
            window.LpsModal.toast('Alerta IA marcada como válida.', 'success');
            loadPedidos();
          } else {
            btnAprobarIa.disabled = false;
          }
        });
      }
      const selPago = document.getElementById('oms-insp-pago-sel');
      if (selPago) {
        selPago.addEventListener('change', async () => {
          const estado_pago = selPago.value;
          let monto_pagado = Number(p.monto_pagado || 0);
          if (estado_pago === 'completo') monto_pagado = Number(p.producto_precio);
          if (estado_pago === 'pendiente') monto_pagado = 0;
          await apiFetch(`/pedidos/${p.id}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ estado_pago, monto_pagado })
          });
          loadPedidos();
        });
      }
    }

    // Tab 3: Post-Venta
    const pvSlot = document.getElementById('oms-insp-postventa-slot');
    if (pvSlot) {
      const waTrackingUrl = `https://wa.me/51${cleanPhone}?text=${encodeURIComponent(`Hola ${p.nombre}! Te escribimos de Artesanitas Perú. El estado de tu pedido (${codOrden}) es: ${ESTADO_PEDIDO_LABELS[p.estado_pedido] || p.estado_pedido}${p.ciudad_destino ? ' con destino a ' + p.ciudad_destino : ''}${p.fecha_entrega ? ' (Entrega estimada: ' + String(p.fecha_entrega).slice(0, 10) + ')' : ''}${p.guia_envio ? '. Tu guía ' + (p.empresa_envio || 'Shalom') + ' es: ' + p.guia_envio : ''}. Rastréalo aquí: ${window.location.origin}/seguimiento?codigo=${p.codigo_pedido || ''}`)}`;

      pvSlot.innerHTML = `
        <div class="p-md rounded bg-light-surface-container-low border border-light-outline-variant flex items-center justify-between gap-md">
          <div class="flex flex-col gap-xs">
            <span class="font-title text-title-sm text-light-on-surface">Estado de Post-Venta</span>
            <span class="font-body text-body-sm text-light-on-surface-variant">${p.estado_pedido === 'post_venta' ? 'Caso en seguimiento Post-Venta' : 'Sin incidencias · Garantía artesanal'}</span>
          </div>
          <span class="material-symbols-outlined text-headline-md text-success" aria-hidden="true">support_agent</span>
        </div>
        <div class="flex flex-col gap-sm">
          <a href="${waTrackingUrl}" target="_blank" rel="noreferrer"
            class="w-full py-sm px-md rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container-low font-label text-label-md text-center">
            Notificar estado + link de tracking por WhatsApp
          </a>
          <button type="button" id="oms-insp-set-postventa"
            class="w-full py-sm px-md rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-primary hover:bg-light-surface-container font-label text-label-md cursor-pointer">
            Mover orden a Post-Venta
          </button>
          <button type="button" id="oms-insp-eliminar"
            class="w-full py-sm px-md rounded border border-light-error-container bg-white text-light-error hover:bg-light-error-container font-label text-label-md cursor-pointer">
            Eliminar orden definitivamente
          </button>
        </div>
      `;

      const btnPv = document.getElementById('oms-insp-set-postventa');
      if (btnPv) {
        btnPv.addEventListener('click', async () => {
          await apiFetch(`/pedidos/${p.id}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ estado_pedido: 'post_venta' })
          });
          window.LpsModal.toast('Orden movida a Post-Venta.', 'success');
          loadPedidos();
        });
      }
      const btnDel = document.getElementById('oms-insp-eliminar');
      if (btnDel) {
        btnDel.addEventListener('click', () => {
          openConfirmModal({
            title: '¿Eliminar reserva de pedido?',
            message: `Se cancelará y eliminará la reserva de "${p.nombre}". Esta acción no se puede deshacer.`,
            confirmText: 'Sí, eliminar',
            onConfirm: async () => {
              await apiFetch(`/pedidos/${p.id}`, { method: 'DELETE' });
              selectedPedidoId = null;
              loadPedidos();
            }
          });
        });
      }
    }

    // Inspector Footer
    const footerEl = document.getElementById('oms-insp-footer');
    if (footerEl) {
      const archivado = esPedidoArchivado(p);
      footerEl.innerHTML = `
        <button type="button" id="oms-insp-packing" class="inline-flex items-center gap-xs text-light-primary hover:underline cursor-pointer">
          <span class="material-symbols-outlined text-body-sm" aria-hidden="true">print</span>
          <span class="font-label text-label-md">Packing Slip</span>
        </button>
        ${!archivado ? `
          <button type="button" id="oms-insp-despachar" class="inline-flex items-center gap-xs px-lg py-sm rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container transition-colors duration-state-change cursor-pointer">
            <span class="material-symbols-outlined text-title-sm" aria-hidden="true">local_shipping</span>
            <span class="font-label text-label-md">Despachar Pedido</span>
          </button>
        ` : `
          <button type="button" id="oms-insp-reactivar" class="inline-flex items-center gap-xs px-md py-sm rounded border border-light-outline-variant bg-white text-light-on-surface hover:bg-light-surface-container font-label text-label-md cursor-pointer">
            <span>↺ Reactivar a Por Entregar</span>
          </button>
        `}
      `;

      const btnPack = document.getElementById('oms-insp-packing');
      if (btnPack) btnPack.addEventListener('click', () => abrirPackingSlipPedido(p.id));
      const btnDesp = document.getElementById('oms-insp-despachar');
      if (btnDesp) {
        btnDesp.addEventListener('click', async () => {
          const ok = await window.LpsModal.confirm(
            `¿Confirmas que la orden ${codOrden} de "${p.nombre || 'Cliente'}" ya fue entregada o despachada al cliente?\n\nPasará a "Entregados".`,
            { title: 'Confirmar Despacho', confirmText: 'Sí, marcar como Despachado', cancelText: 'Cancelar' }
          );
          if (!ok) return;
          btnDesp.disabled = true;
          const res = await apiFetch(`/pedidos/${p.id}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ estado_pedido: 'entregado' })
          });
          if (res.ok) {
            window.LpsModal.toast(`Orden ${codOrden} marcada como Despachada.`, 'success');
            loadPedidos();
          } else {
            btnDesp.disabled = false;
          }
        });
      }
      const btnReact = document.getElementById('oms-insp-reactivar');
      if (btnReact) {
        btnReact.addEventListener('click', async () => {
          const ok = await window.LpsModal.confirm(
            `¿Devolver la orden ${codOrden} de "${p.nombre || 'Cliente'}" a la bandeja "Por Entregar"?`,
            { title: 'Reactivar Orden', confirmText: 'Sí, devolver a Por Entregar', cancelText: 'Cancelar' }
          );
          if (!ok) return;
          btnReact.disabled = true;
          const res = await apiFetch(`/pedidos/${p.id}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ estado_pedido: 'reservado' })
          });
          if (res.ok) {
            window.LpsModal.toast(`Orden ${codOrden} reactivada en Por Entregar.`, 'success');
            loadPedidos();
          } else {
            btnReact.disabled = false;
          }
        });
      }
    }
  }

  // ── Fechas del pedido (estándar ERP/e-commerce) ──
  // La fecha principal de un pedido es la de compra (created_at, hora de Lima).
  // La fecha de entrega es secundaria y solo se muestra cuando aporta información real.
  const LIMA_TZ = 'America/Lima';
  function limaYmd(value) {
    if (!value) return '';
    const d = new Date(value);
    if (isNaN(d.getTime())) return '';
    return new Intl.DateTimeFormat('en-CA', { timeZone: LIMA_TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
  }
  function fmtFechaLima(value, opts) {
    if (!value) return '';
    const d = new Date(value);
    if (isNaN(d.getTime())) return '';
    return d.toLocaleString('es-PE', Object.assign({ timeZone: LIMA_TZ }, opts));
  }
  function fmtYmdCorta(ymd) {
    const parts = String(ymd || '').slice(0, 10).split('-');
    if (parts.length !== 3) return '';
    const d = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
    return d.toLocaleDateString('es-PE', { day: 'numeric', month: 'short' });
  }
  function getFechaCompraPedido(p) {
    return {
      dia: fmtFechaLima(p.created_at, { day: 'numeric', month: 'short' }) || '—',
      hora: fmtFechaLima(p.created_at, { hour: '2-digit', minute: '2-digit', hour12: false }),
      completa: fmtFechaLima(p.created_at, { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })
    };
  }
  // Devuelve { txt, cls } con el hito de entrega relevante, o null si no hay nada útil que mostrar.
  function getInfoEntregaPedido(p) {
    const est = String(p.estado_pedido || '').toLowerCase();
    if (est === 'cancelado') return null;
    if ((est === 'entregado' || est === 'post_venta') && p.fecha_entrega_final) {
      return { txt: `Entregado ${fmtFechaLima(p.fecha_entrega_final, { day: 'numeric', month: 'short' })}`, cls: 'text-on-success-container' };
    }
    if ((est === 'enviado' || est === 'entregado' || est === 'post_venta') && p.fecha_despacho_courier) {
      return { txt: `Despachado ${fmtFechaLima(p.fecha_despacho_courier, { day: 'numeric', month: 'short' })}`, cls: 'text-light-on-surface-variant' };
    }
    if (est === 'entregado' || est === 'post_venta' || est === 'enviado') return null;
    // Fecha comprometida: solo tiene sentido si es posterior al día de compra
    // (las preventas heredaron 16-dic incluso en compras posteriores a esa fecha).
    const comp = p.fecha_entrega ? String(p.fecha_entrega).slice(0, 10) : '';
    const compraYmd = limaYmd(p.created_at);
    if (!comp || !compraYmd || comp <= compraYmd) return null;
    const vencida = comp < limaYmd(new Date());
    return {
      txt: `Comprometido ${fmtYmdCorta(comp)}${vencida ? ' · atrasado' : ''}`,
      cls: vencida ? 'text-on-warning-container' : 'text-light-on-surface-variant'
    };
  }

  function renderPedidosTable() {
    const tbody = document.getElementById('pedidos-tbody');
    const empty = document.getElementById('pedidos-empty');
    const activosLista = pedidosCache.filter(p => !esPedidoArchivado(p));
    const transitoLista = pedidosCache.filter(p => String(p.estado_pedido || '').toLowerCase() === 'enviado');
    const postventaLista = pedidosCache.filter(p => String(p.estado_pedido || '').toLowerCase() === 'post_venta');
    const archivadosLista = pedidosCache.filter(p => ['entregado', 'cancelado'].includes(String(p.estado_pedido || '').toLowerCase()));

    updatePedidosVistaButtons({
      activos: activosLista.length,
      transito: transitoLista.length,
      postventa: postventaLista.length,
      archivados: archivadosLista.length,
      total: pedidosCache.length
    });

    const estadoSelectVal = filtroPedidoEstado ? filtroPedidoEstado.value : '';
    const listaFiltrada = estadoSelectVal
      ? pedidosCache
      : (pedidosVistaFiltro === 'activos'
        ? activosLista
        : (pedidosVistaFiltro === 'transito'
          ? transitoLista
          : (pedidosVistaFiltro === 'postventa'
            ? postventaLista
            : (pedidosVistaFiltro === 'archivados' ? archivadosLista : pedidosCache))));

    const totalPages = Math.max(1, Math.ceil(listaFiltrada.length / PEDIDOS_PAGE_SIZE));
    if (pedidosPage > totalPages) pedidosPage = totalPages;
    if (pedidosPage < 1) pedidosPage = 1;
    const startIdx = (pedidosPage - 1) * PEDIDOS_PAGE_SIZE;
    const listaMostrar = listaFiltrada.slice(startIdx, startIdx + PEDIDOS_PAGE_SIZE);

    if (btnPedidosPrev) btnPedidosPrev.disabled = pedidosPage <= 1;
    if (btnPedidosNext) btnPedidosNext.disabled = pedidosPage >= totalPages;

    if (empty) empty.classList.toggle('hidden', listaMostrar.length > 0);
    const mobileCountEl = document.getElementById('pedidos-mobile-count');
    if (mobileCountEl) mobileCountEl.textContent = `${listaMostrar.length} visibles`;
    const mobileCardsEl = document.getElementById('pedidos-mobile-cards');
    if (!tbody) return;

    if (listaMostrar.length > 0 && !listaMostrar.some(x => String(x.id) === String(selectedPedidoId))) {
      selectedPedidoId = listaMostrar[0].id;
    } else if (listaMostrar.length === 0) {
      selectedPedidoId = null;
    }

    const mobileCardsHtml = [];
    const resolvedByOrderId = new Map();
    tbody.innerHTML = listaMostrar.map(p => {
      const codOrden = p.codigo_pedido || ('DAP-' + p.id);
      const isSelected = String(p.id) === String(selectedPedidoId);
      const esLocal = p.tipo_entrega === 'recojo_local';
      const fechaCompra = getFechaCompraPedido(p);
      const infoEntrega = getInfoEntregaPedido(p);

      const firstItem = (p.items && Array.isArray(p.items) && p.items.length > 0)
        ? p.items[0]
        : { slug: p.producto_slug, nombre: p.producto_nombre || 'Pieza', cantidad: Number(p.cantidad || 1) };
      const mainProdInfo = resolverProductoDeItemPedido(firstItem, p);
      resolvedByOrderId.set(String(p.id), mainProdInfo);
      const skuBadgeTxt = mainProdInfo.sku ? `SKU ${mainProdInfo.sku}` : '';

      const itemSummary = (p.items && Array.isArray(p.items) && p.items.length > 0)
        ? (`${p.items[0].cantidad || 1}x ${p.items[0].nombre}` + (p.items.length > 1 ? ` +${p.items.length - 1}` : ''))
        : `${p.cantidad && Number(p.cantidad) > 1 ? `${p.cantidad}x` : '1x'} ${p.producto_nombre || 'Pieza'}`;

      const pagoLabel = p.estado_pago === 'completo' ? 'Pagado 100%' : (p.estado_pago === 'parcial' ? 'Parcial' : 'Pendiente');
      const iaShort = p.voucher_verificacion_ia === 'verificado' ? 'IA OK' : (p.voucher_verificacion_ia === 'duplicado' ? 'Alerta IA' : (p.voucher_verificacion_ia === 'monto_difiere' ? 'Obs. IA' : 'Rev. IA'));
      const pagoColorCls = p.estado_pago === 'completo' ? 'text-on-success-container' : (p.voucher_verificacion_ia === 'duplicado' ? 'text-light-error' : 'text-on-warning-container');
      const badge = getEstadoBadgeMinimal(p.estado_pedido);

      const agenciaText = (esLocal ? 'Taller Trujillo' : (p.empresa_envio || 'Agencia Shalom')) + (p.ciudad_destino ? ' · ' + p.ciudad_destino : '');
      mobileCardsHtml.push(`
        <div data-oms-row="${p.id}" role="button" tabindex="0" aria-selected="${isSelected}"
          class="rounded-xl border p-3.5 transition-all duration-state-change cursor-pointer ${isSelected ? 'border-light-primary ring-1 ring-light-primary bg-[#F4F8FC] shadow-sm' : 'border-light-outline-variant bg-white hover:bg-light-surface-container-low'}">
          <div class="flex items-center justify-between gap-2">
            <div class="flex items-center gap-2 min-w-0">
              <span class="font-mono text-xs font-semibold text-light-primary tabular-nums whitespace-nowrap">${escapeHtml(codOrden)}</span>
              <span class="font-body text-xs text-light-on-surface-variant tabular-nums whitespace-nowrap" title="Fecha de compra: ${escapeHtml(fechaCompra.completa)}">${escapeHtml(fechaCompra.dia)}${fechaCompra.hora ? ' · ' + escapeHtml(fechaCompra.hora) : ''}</span>
            </div>
            <span class="inline-flex items-center px-2.5 py-0.5 rounded-full ${badge.cls} font-label text-label-sm shrink-0">${badge.label}</span>
          </div>
          <div class="mt-2 flex items-center gap-2.5">
            <img data-oms-zoom="${p.id}" src="${escapeHtml(mainProdInfo.foto)}" alt="${escapeHtml(mainProdInfo.nombre)}" loading="lazy" title="Tocar para ampliar foto"
              onerror="this.onerror=null;this.src='/imagenes/Artesanitas/logo_artesanitas.peru.jpg';"
              class="w-10 h-10 rounded object-cover border border-light-outline-variant shrink-0 bg-light-surface-container-low cursor-zoom-in">
            <div class="min-w-0 flex-1">
              <div class="font-title text-sm font-semibold ${isSelected ? 'text-light-primary' : 'text-light-on-surface'} leading-snug">${escapeHtml(p.nombre)}</div>
              <div class="font-body text-xs text-light-on-surface-variant mt-0.5 line-clamp-1">${skuBadgeTxt ? `<span class="font-mono text-[11px] text-light-primary font-semibold">${escapeHtml(skuBadgeTxt)}</span> · ` : ''}${escapeHtml(itemSummary)}</div>
            </div>
          </div>
          <div class="mt-2.5 pt-2 border-t border-light-outline-variant/70 flex items-center justify-between gap-2">
            <span class="inline-flex items-center gap-1 text-xs text-light-on-surface-variant min-w-0 truncate">
              <span class="material-symbols-outlined text-[15px] shrink-0" aria-hidden="true">${esLocal ? 'storefront' : 'local_shipping'}</span>
              <span class="truncate">${escapeHtml(agenciaText)}${infoEntrega ? ` · <span class="${infoEntrega.cls}">${escapeHtml(infoEntrega.txt)}</span>` : ''}</span>
            </span>
            <span class="font-mono text-xs font-semibold text-light-on-surface tabular-nums whitespace-nowrap">S/ ${Number(p.producto_precio || 0).toFixed(2)} <span class="${pagoColorCls} font-sans font-medium">· ${iaShort}</span></span>
          </div>
        </div>
      `);

      return `
        <tr data-oms-row="${p.id}" aria-selected="${isSelected}"
          class="${isSelected ? 'erp-row-selected' : 'hover:bg-light-surface-container-low'} cursor-pointer transition-all duration-state-change">
          <td class="px-lg py-md">
            <div class="flex items-center gap-md">
              <img data-oms-zoom="${p.id}" src="${escapeHtml(mainProdInfo.foto)}" alt="${escapeHtml(mainProdInfo.nombre)}" loading="lazy" title="Tocar para ampliar foto"
                onerror="this.onerror=null;this.src='/imagenes/Artesanitas/logo_artesanitas.peru.jpg';"
                class="w-9 h-9 rounded object-cover border border-light-outline-variant shrink-0 bg-light-surface-container-low cursor-zoom-in hover:ring-2 hover:ring-light-primary transition-all">
              <div class="flex flex-col gap-xs min-w-0">
                <div class="flex items-center gap-xs flex-wrap">
                  <span class="font-mono text-mono-md text-light-primary tabular-nums">${escapeHtml(codOrden)}</span>
                  ${skuBadgeTxt ? `<span class="font-mono text-[11px] px-1.5 py-0.5 rounded bg-light-surface-container text-light-on-surface-variant">${escapeHtml(skuBadgeTxt)}</span>` : ''}
                </div>
                <span class="font-title text-title-sm ${isSelected ? 'text-light-primary font-semibold' : 'text-light-on-surface'} leading-snug">${escapeHtml(p.nombre)}</span>
                <span class="font-body text-body-sm text-light-on-surface-variant line-clamp-1">${escapeHtml(itemSummary)}</span>
              </div>
            </div>
          </td>
          <td class="px-md py-md whitespace-nowrap" title="Fecha de compra: ${escapeHtml(fechaCompra.completa)}">
            <div class="flex flex-col gap-xs">
              <span class="font-label text-label-md text-light-on-surface tabular-nums">${escapeHtml(fechaCompra.dia)}</span>
              <span class="font-body text-body-sm text-light-on-surface-variant tabular-nums">${escapeHtml(fechaCompra.hora)}</span>
            </div>
          </td>
          <td class="px-md py-md">
            <div class="flex flex-col gap-xs">
              <span class="font-label text-label-md text-light-on-surface">${esLocal ? 'Taller Trujillo' : escapeHtml(p.empresa_envio || 'Agencia Shalom')}${p.ciudad_destino ? `<span class="font-body text-body-sm text-light-on-surface-variant"> · ${escapeHtml(p.ciudad_destino)}</span>` : ''}</span>
              ${infoEntrega ? `<span class="font-body text-body-sm ${infoEntrega.cls} tabular-nums">${escapeHtml(infoEntrega.txt)}</span>` : ''}
            </div>
          </td>
          <td class="px-md py-md whitespace-nowrap">
            <div class="flex flex-col gap-xs">
              <span class="font-mono text-mono-md text-light-on-surface tabular-nums">S/ ${Number(p.producto_precio || 0).toFixed(2)}</span>
              <span class="font-body text-body-sm ${pagoColorCls}">${pagoLabel} · ${iaShort}</span>
            </div>
          </td>
          <td class="px-lg py-md text-right whitespace-nowrap">
            <span class="inline-flex items-center px-sm py-0.5 rounded-full ${badge.cls} font-label text-label-sm">${badge.label}</span>
          </td>
        </tr>
      `;
    }).join('');

    if (mobileCardsEl) {
      mobileCardsEl.innerHTML = mobileCardsHtml.join('');
      mobileCardsEl.querySelectorAll('img[data-oms-zoom]').forEach(img => {
        img.addEventListener('click', (e) => {
          e.stopPropagation();
          const info = resolvedByOrderId.get(String(img.getAttribute('data-oms-zoom')));
          if (info) abrirVisorProductoRapido(info, 0);
        });
      });
      mobileCardsEl.querySelectorAll('[data-oms-row]').forEach(card => {
        card.addEventListener('click', (e) => {
          if (e.target && e.target.closest('img[data-oms-zoom]')) return;
          selectedPedidoId = card.getAttribute('data-oms-row');
          renderPedidosTable();
          openMobileInspector('oms-inspector');
        });
      });
    }

    tbody.querySelectorAll('img[data-oms-zoom]').forEach(img => {
      img.addEventListener('click', (e) => {
        e.stopPropagation();
        const info = resolvedByOrderId.get(String(img.getAttribute('data-oms-zoom')));
        if (info) abrirVisorProductoRapido(info, 0);
      });
    });

    tbody.querySelectorAll('tr[data-oms-row]').forEach(row => {
      row.addEventListener('click', (e) => {
        if (e.target && e.target.closest('button, a, input, select, textarea, label, img[data-oms-zoom]')) return;
        selectedPedidoId = row.getAttribute('data-oms-row');
        renderPedidosTable();
        openMobileInspector('oms-inspector');
      });
    });

    const btnOmsBackList = document.getElementById('oms-insp-back-list');
    if (btnOmsBackList && !btnOmsBackList.dataset.boundBack) {
      btnOmsBackList.dataset.boundBack = '1';
      btnOmsBackList.addEventListener('click', closeMobileInspector);
    }

    const selectedPed = listaMostrar.find(x => String(x.id) === String(selectedPedidoId)) || null;
    renderOmsInspector(selectedPed);
    syncPedidosTopScrollbar();
  }

  function syncPedidosTopScrollbar() {
    var topScroll = document.getElementById('pedidos-top-scroll');
    var topInner = document.getElementById('pedidos-top-scroll-inner');
    var bodyScroll = document.getElementById('pedidos-table-scroll');
    var tableEl = document.getElementById('pedidos-table');
    if (!topScroll || !topInner || !bodyScroll || !tableEl) return;

    var needsScroll = tableEl.scrollWidth > bodyScroll.clientWidth + 4;
    topScroll.classList.toggle('hidden', !needsScroll);
    if (needsScroll) {
      topInner.style.width = tableEl.scrollWidth + 'px';
      topScroll.scrollLeft = bodyScroll.scrollLeft;
    }

    if (!topScroll.dataset.boundSync) {
      topScroll.dataset.boundSync = '1';
      var syncing = false;
      topScroll.addEventListener('scroll', function () {
        if (syncing) return;
        syncing = true;
        bodyScroll.scrollLeft = topScroll.scrollLeft;
        syncing = false;
      });
      bodyScroll.addEventListener('scroll', function () {
        if (syncing) return;
        syncing = true;
        topScroll.scrollLeft = bodyScroll.scrollLeft;
        syncing = false;
      });
      window.addEventListener('resize', syncPedidosTopScrollbar);
    }
  }

  let visorVoucherBlobUrl = null;
  let visorVoucherPedidoId = null;

  function cerrarModalVisorVoucher() {
    const modal = document.getElementById('modal-visor-voucher');
    if (modal) modal.classList.add('hidden');
    if (visorVoucherBlobUrl) {
      URL.revokeObjectURL(visorVoucherBlobUrl);
      visorVoucherBlobUrl = null;
    }
    const imgEl = document.getElementById('visor-voucher-img');
    if (imgEl) imgEl.src = '';
    visorVoucherPedidoId = null;
  }

  async function abrirModalVisorVoucher(pedidoId) {
    const modal = document.getElementById('modal-visor-voucher');
    const ped = pedidosCache.find(p => String(p.id) === String(pedidoId));
    if (!modal || !ped) return;

    visorVoucherPedidoId = ped.id;
    const titEl = document.getElementById('visor-voucher-titulo');
    const infoEl = document.getElementById('visor-voucher-info');
    const iaEl = document.getElementById('visor-voucher-ia-estado');
    const imgEl = document.getElementById('visor-voucher-img');
    const loadingEl = document.getElementById('visor-voucher-loading');

    if (titEl) titEl.textContent = `Comprobante · ${ped.codigo_pedido || ('ART-' + ped.id)}`;
    if (infoEl) infoEl.textContent = `${ped.nombre} · Pagado: S/ ${Number(ped.monto_pagado || 0).toFixed(2)} de S/ ${Number(ped.producto_precio || 0).toFixed(2)}`;
    if (iaEl) {
      const op = ped.voucher_nro_operacion ? `Op #${ped.voucher_nro_operacion}` : 'Sin N° Op';
      const det = ped.voucher_monto_detectado != null ? `S/ ${Number(ped.voucher_monto_detectado).toFixed(2)}` : 'Sin monto';
      iaEl.textContent = `IA: ${(ped.voucher_verificacion_ia || 'pendiente').toUpperCase()} (${op} · ${det})`;
    }
    if (loadingEl) loadingEl.classList.remove('hidden');
    if (imgEl) imgEl.classList.add('hidden');
    modal.classList.remove('hidden');

    try {
      const res = await apiFetch(`/pedidos/${ped.id}/comprobante`);
      if (!res.ok) throw new Error('Error');
      const blob = await res.blob();
      if (visorVoucherBlobUrl) URL.revokeObjectURL(visorVoucherBlobUrl);
      visorVoucherBlobUrl = URL.createObjectURL(blob);
      if (imgEl) {
        imgEl.src = visorVoucherBlobUrl;
        imgEl.classList.remove('hidden');
      }
    } catch {
      if (iaEl) iaEl.textContent = 'No se pudo cargar la imagen del comprobante.';
    } finally {
      if (loadingEl) loadingEl.classList.add('hidden');
    }
  }

  async function abrirModalVisorVoucherUrl(urlRelativa, tituloTexto, infoTexto) {
    const modal = document.getElementById('modal-visor-voucher');
    if (!modal) return;
    visorVoucherPedidoId = null;
    const titEl = document.getElementById('visor-voucher-titulo');
    const infoEl = document.getElementById('visor-voucher-info');
    const iaEl = document.getElementById('visor-voucher-ia-estado');
    const imgEl = document.getElementById('visor-voucher-img');
    const loadingEl = document.getElementById('visor-voucher-loading');

    if (titEl) titEl.textContent = tituloTexto || 'Comprobante de Pago';
    if (infoEl) infoEl.textContent = infoTexto || '';
    if (iaEl) iaEl.textContent = 'Comprobante adjunto registrado en historial de pagos.';
    if (loadingEl) loadingEl.classList.remove('hidden');
    if (imgEl) imgEl.classList.add('hidden');
    modal.classList.remove('hidden');

    try {
      const res = await apiFetch(urlRelativa);
      if (!res.ok) throw new Error('Error');
      const blob = await res.blob();
      if (visorVoucherBlobUrl) URL.revokeObjectURL(visorVoucherBlobUrl);
      visorVoucherBlobUrl = URL.createObjectURL(blob);
      if (imgEl) {
        imgEl.src = visorVoucherBlobUrl;
        imgEl.classList.remove('hidden');
      }
    } catch {
      if (iaEl) iaEl.textContent = 'No se pudo cargar la imagen del comprobante.';
    } finally {
      if (loadingEl) loadingEl.classList.add('hidden');
    }
  }

  function initVisorVoucherModal() {
    const modal = document.getElementById('modal-visor-voucher');
    const btnCerrar = document.getElementById('btn-cerrar-visor-voucher');
    const btnAprobar = document.getElementById('btn-visor-aprobar-pago');
    const btnObservar = document.getElementById('btn-visor-observar-pago');
    const btnReanalizar = document.getElementById('btn-visor-reanalizar-ia');

    if (btnCerrar) btnCerrar.addEventListener('click', cerrarModalVisorVoucher);
    if (modal) {
      modal.addEventListener('click', (e) => {
        if (e.target === modal || e.target.hasAttribute('data-modal-backdrop')) cerrarModalVisorVoucher();
      });
    }

    if (btnAprobar) {
      btnAprobar.addEventListener('click', async () => {
        if (!visorVoucherPedidoId) return;
        const ped = pedidosCache.find(p => String(p.id) === String(visorVoucherPedidoId));
        const montoTotal = ped ? Number(ped.producto_precio || 0) : undefined;
        await apiFetch(`/pedidos/${visorVoucherPedidoId}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            estado_pago: 'completo',
            ...(montoTotal !== undefined ? { monto_pagado: montoTotal } : {}),
            voucher_verificacion_ia: 'verificado'
          })
        });
        cerrarModalVisorVoucher();
        loadPedidos();
      });
    }

    if (btnObservar) {
      btnObservar.addEventListener('click', async () => {
        if (!visorVoucherPedidoId) return;
        await apiFetch(`/pedidos/${visorVoucherPedidoId}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ voucher_verificacion_ia: 'monto_difiere' })
        });
        cerrarModalVisorVoucher();
        loadPedidos();
      });
    }

    if (btnReanalizar) {
      btnReanalizar.addEventListener('click', async () => {
        if (!visorVoucherPedidoId) return;
        const orig = btnReanalizar.textContent;
        btnReanalizar.disabled = true;
        btnReanalizar.textContent = 'Analizando con IA...';
        try {
          const res = await apiFetch(`/pedidos/${visorVoucherPedidoId}/reanalizar-voucher`, { method: 'POST' });
          const data = await res.json();
          if (res.ok && data.success && data.voucher) {
            const iaEl = document.getElementById('visor-voucher-ia-estado');
            if (iaEl) {
              iaEl.textContent = `IA: ${String(data.voucher.verificacion_ia || 'pendiente').toUpperCase()} (${data.voucher.nro_operacion || 'Sin N° Op'})`;
            }
            loadPedidos();
          }
        } finally {
          btnReanalizar.disabled = false;
          btnReanalizar.textContent = orig;
        }
      });
    }
  }
  initVisorVoucherModal();

  let descartarPedidoTargetId = null;

  function abrirModalDescartarPedido({ id, codigo, nombre, alerta }) {
    const modal = document.getElementById('modal-descartar-pedido');
    const subEl = document.getElementById('descartar-pedido-subtitulo');
    const selEl = document.getElementById('descartar-motivo-select');
    const detEl = document.getElementById('descartar-detalle-input');
    if (!modal) return;
    descartarPedidoTargetId = id;
    if (subEl) subEl.textContent = `${codigo || ('DAP-' + id)} · ${nombre || ''}`;
    if (selEl) {
      selEl.value = alerta === 'monto_difiere'
        ? 'Voucher inválido o monto no abonado'
        : 'Pedido duplicado (mismo voucher / envío doble)';
    }
    if (detEl) detEl.value = '';
    modal.classList.remove('hidden');
  }

  function cerrarModalDescartarPedido() {
    const modal = document.getElementById('modal-descartar-pedido');
    if (modal) modal.classList.add('hidden');
    descartarPedidoTargetId = null;
  }

  function initDescartarPedidoModal() {
    const modal = document.getElementById('modal-descartar-pedido');
    const btnCerrar = document.getElementById('btn-cerrar-modal-descartar');
    const btnCancelar = document.getElementById('btn-cancelar-descartar');
    const form = document.getElementById('form-descartar-pedido');
    if (btnCerrar) btnCerrar.addEventListener('click', cerrarModalDescartarPedido);
    if (btnCancelar) btnCancelar.addEventListener('click', cerrarModalDescartarPedido);
    if (modal) {
      modal.addEventListener('click', (e) => {
        if (e.target === modal || e.target.hasAttribute('data-modal-backdrop')) cerrarModalDescartarPedido();
      });
    }
    if (form) {
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        if (!descartarPedidoTargetId) return;
        const motivo = document.getElementById('descartar-motivo-select')?.value || 'Pedido duplicado';
        const detalle = document.getElementById('descartar-detalle-input')?.value.trim() || '';
        const notaFinal = detalle ? `${motivo} — ${detalle}` : motivo;
        const btnConfirm = document.getElementById('btn-confirmar-descartar');
        const orig = btnConfirm ? btnConfirm.textContent : '';
        if (btnConfirm) {
          btnConfirm.disabled = true;
          btnConfirm.textContent = 'Archivando...';
        }
        try {
          const res = await apiFetch(`/pedidos/${descartarPedidoTargetId}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              estado_pedido: 'cancelado',
              notas: notaFinal
            })
          });
          if (res.ok) {
            window.LpsModal.toast('Pedido descartado y movido a Archivados.', 'success');
            cerrarModalDescartarPedido();
            loadPedidos();
          } else {
            window.LpsModal.toast('No se pudo descartar el pedido.', 'error');
          }
        } catch {
          window.LpsModal.toast('Error de conexión al descartar el pedido.', 'error');
        } finally {
          if (btnConfirm) {
            btnConfirm.disabled = false;
            btnConfirm.textContent = orig || 'Descartar y Archivar';
          }
        }
      });
    }
  }
  initDescartarPedidoModal();

  // Eventos filtros de pedidos
  const filtroPedidoVoucherEl = document.getElementById('filtro-pedido-voucher');
  if (filtroPedidoSearch) filtroPedidoSearch.addEventListener('input', () => { pedidosPage = 1; loadPedidos(); });
  if (filtroPedidoEntrega) filtroPedidoEntrega.addEventListener('change', () => { pedidosPage = 1; loadPedidos(); });
  if (filtroPedidoPago) filtroPedidoPago.addEventListener('change', () => { pedidosPage = 1; loadPedidos(); });
  if (filtroPedidoVoucherEl) filtroPedidoVoucherEl.addEventListener('change', () => { pedidosPage = 1; loadPedidos(); });
  if (filtroPedidoEstado) filtroPedidoEstado.addEventListener('change', () => { pedidosPage = 1; loadPedidos(); });
  if (btnLimpiarFiltrosPedidos) {
    btnLimpiarFiltrosPedidos.addEventListener('click', () => {
      if (filtroPedidoSearch) filtroPedidoSearch.value = '';
      if (filtroPedidoEntrega) filtroPedidoEntrega.value = '';
      if (filtroPedidoPago) filtroPedidoPago.value = '';
      if (filtroPedidoVoucherEl) filtroPedidoVoucherEl.value = '';
      if (filtroPedidoEstado) filtroPedidoEstado.value = '';
      pedidosPage = 1;
      loadPedidos();
    });
  }

  // Exportar Pedidos CSV / Excel
  const btnExpPedCsv = document.getElementById('btn-exportar-pedidos-csv');
  if (btnExpPedCsv) {
    btnExpPedCsv.addEventListener('click', () => {
      const qs = filtrosPedidosQuery();
      descargarExport('/pedidos/export' + (qs ? `?${qs}` : ''), 'artesanitas-pedidos.csv');
    });
  }
  const btnExpPedXlsx = document.getElementById('btn-exportar-pedidos-xlsx');
  if (btnExpPedXlsx) {
    btnExpPedXlsx.addEventListener('click', () => {
      const qs = filtrosPedidosQuery();
      descargarExport('/pedidos/export.xlsx' + (qs ? `?${qs}` : ''), 'artesanitas-pedidos.xlsx');
    });
  }

  // ── Módulo FIN: Dashboard BI & Rentabilidad (delegado a public/js/erp/fin-bi.module.js) ──
  const btnRefreshBi = document.getElementById('btn-refresh-bi');
  if (btnRefreshBi) {
    btnRefreshBi.addEventListener('click', () => loadBiResumen());
  }

  async function loadBiResumen() {
    if (window.LpsErp && window.LpsErp.bi) {
      await window.LpsErp.bi.loadBiResumen(apiFetch);
      if (typeof renderOverviewDashboard === 'function') renderOverviewDashboard();
    }
  }

  // ── Cambiar contraseña ──
  const btnCambiarPassword = document.getElementById('btn-cambiar-password');
  const formCambiarPassword = document.getElementById('form-cambiar-password');
  const btnCancelarPassword = document.getElementById('btn-cancelar-password');
  const cpError = document.getElementById('cp-error');
  const cpSuccess = document.getElementById('cp-success');

  if (btnCambiarPassword && formCambiarPassword) {
    btnCambiarPassword.addEventListener('click', () => {
      formCambiarPassword.classList.toggle('hidden');
    });
  }
  if (btnCancelarPassword && formCambiarPassword) {
    btnCancelarPassword.addEventListener('click', () => {
      formCambiarPassword.classList.add('hidden');
      formCambiarPassword.reset();
      if (cpError) cpError.classList.add('hidden');
      if (cpSuccess) cpSuccess.classList.add('hidden');
    });
  }

  if (formCambiarPassword) {
    formCambiarPassword.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (cpError) cpError.classList.add('hidden');
      if (cpSuccess) cpSuccess.classList.add('hidden');

      try {
        const token = localStorage.getItem(STORAGE_KEY);
        const res = await fetch('/api/negocios/auth/change-password', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
          body: JSON.stringify({
            currentPassword: document.getElementById('cp-actual')?.value || '',
            newPassword: document.getElementById('cp-nueva')?.value || ''
          })
        });
        const data = await res.json();
        if (res.ok && data.success) {
          if (cpSuccess) cpSuccess.classList.remove('hidden');
          formCambiarPassword.reset();
        } else {
          if (cpError) {
            cpError.textContent = data.message || 'Error al cambiar la contraseña.';
            cpError.classList.remove('hidden');
          }
        }
      } catch {
        if (cpError) {
          cpError.textContent = 'Error de conexión.';
          cpError.classList.remove('hidden');
        }
      }
    });
  }

  // ── Sprint 3: Directorio de Artesanos Aliados & Magic Links + Sprint 6: Push Admin ──
  const formNuevoArtesano = document.getElementById('form-nuevo-artesano');
  const artesanosListEl = document.getElementById('artesanos-magic-links-list');

  let artesanosAdminCache = [];

  async function loadArtesanos() {
    if (!artesanosListEl) return;
    try {
      const res = await apiFetch('/artesanos');
      if (!res.ok) return;
      const data = await res.json();
      const artesanos = (data && data.artesanos) || [];
      artesanosAdminCache = artesanos;
      if (typeof renderOverviewDashboard === 'function') renderOverviewDashboard();
      const datalistEl = document.getElementById('lista-artesanos-datalist');
      if (datalistEl) {
        datalistEl.innerHTML = artesanos
          .filter(a => a.activo !== false)
          .map(a => `<option value="${escapeHtml(a.nombre)}">`)
          .join('');
      }
      if (artesanos.length === 0) {
        artesanosListEl.innerHTML = `<p class="text-xs text-[#8C7A6B] italic col-span-full">Aún no hay artesanos registrados. Crea uno arriba o escribe su nombre en cualquier pedido para generar su Magic Link automático.</p>`;
        return;
      }
      artesanosListEl.innerHTML = artesanos.map(a => {
        const magicUrl = `${window.location.origin}/taller-artesano?token=${encodeURIComponent(a.access_token)}`;
        const cleanWa = String(a.whatsapp || '').replace(/\D/g, '');
        const waHref = cleanWa
          ? `https://wa.me/51${cleanWa}?text=${encodeURIComponent(`Hola ${a.nombre}! Aquí tienes tu enlace privado del Portal de Taller de Artesanitas Perú para revisar las especificaciones de tus solicitudes asignadas (cotización, onzas, colores, logos) y reportar avances de horno y pintado: ${magicUrl}`)}`
          : '';
        const isActivo = a.activo !== false;
        return `
          <div class="p-3 rounded-2xl bg-[#F9F6F0] border ${isActivo ? 'border-[#EBE5DE]' : 'border-red-200 opacity-75'} flex flex-col justify-between gap-2">
            <div class="flex items-start justify-between gap-2">
              <div>
                <div class="flex items-center gap-1.5 flex-wrap">
                  <h4 class="text-xs font-bold text-[#4A3C31]">${escapeHtml(a.nombre)}</h4>
                  ${!isActivo ? '<span class="text-[9px] font-extrabold bg-red-100 text-red-700 px-1.5 py-0.5 rounded-full">PAUSADO</span>' : ''}
                </div>
                <span class="text-[11px] text-[#8C7A6B]">${Number(a.pedidos_activos || 0)} solicitudes activas · ${Number(a.total_pedidos || 0)} hist.</span>
              </div>
              ${Number(a.pendientes_qa || 0) > 0 ? `
                <span class="bg-amber-100 text-amber-900 border border-amber-300 text-[10px] font-extrabold px-2 py-0.5 rounded-full">
                  ${a.pendientes_qa} p/ QA
                </span>
              ` : ''}
            </div>
            <div class="flex items-center gap-1.5 pt-1">
              <button type="button" data-copy-magic="${escapeHtml(magicUrl)}"
                class="btn-copy-magic flex-1 bg-white hover:bg-[#B87352] text-[#4A3C31] hover:text-white border border-[#D5C9BD] text-[11px] font-bold py-1.5 px-2.5 rounded-xl transition-colors cursor-pointer">
                Copiar Link
              </button>
              <a href="${escapeHtml(magicUrl)}" target="_blank" rel="noreferrer"
                class="bg-white hover:bg-[#4A3C31] text-[#4A3C31] hover:text-white border border-[#D5C9BD] text-[11px] font-bold py-1.5 px-2.5 rounded-xl transition-colors"
                title="Abrir vista del artesano">
                ↗
              </a>
              ${waHref ? `
                <a href="${waHref}" target="_blank" rel="noreferrer"
                  class="bg-[#008f6b] hover:bg-[#007759] text-white text-[11px] font-bold py-1.5 px-2.5 rounded-xl transition-colors"
                  title="Enviar Magic Link por WhatsApp al artesano">
                  WA
                </a>
              ` : ''}
            </div>
            <div class="flex items-center justify-between gap-2 pt-1 border-t border-[#EBE5DE]">
              <button type="button" data-rotar-art="${a.id}" data-rotar-nombre="${escapeHtml(a.nombre)}"
                class="btn-rotar-magic text-[10px] font-bold text-[#8C7A6B] hover:text-[#B87352] hover:underline cursor-pointer">
                Rotar Magic Link
              </button>
              <button type="button" data-toggle-art="${a.id}" data-art-activo="${isActivo}"
                class="btn-toggle-art-activo text-[10px] font-bold ${isActivo ? 'text-red-600' : 'text-[#008f6b]'} hover:underline cursor-pointer">
                ${isActivo ? 'Pausar acceso' : 'Reactivar acceso'}
              </button>
            </div>
          </div>
        `;
      }).join('');

      artesanosListEl.querySelectorAll('.btn-copy-magic').forEach(btn => {
        btn.addEventListener('click', async () => {
          try {
            await navigator.clipboard.writeText(btn.dataset.copyMagic);
            const orig = btn.textContent;
            btn.textContent = '¡Link copiado!';
            setTimeout(() => { btn.textContent = orig; }, 1800);
          } catch {}
        });
      });

      artesanosListEl.querySelectorAll('.btn-rotar-magic').forEach(btn => {
        btn.addEventListener('click', () => {
          openConfirmModal({
            title: '¿Rotar Magic Link de seguridad?',
            message: `Se generará un nuevo enlace para "${btn.dataset.rotarNombre}" y el enlace anterior dejará de funcionar inmediatamente.`,
            confirmText: 'Sí, rotar enlace',
            onConfirm: async () => {
              await apiFetch(`/artesanos/${btn.dataset.rotarArt}`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ rotar_token: true })
              });
              loadArtesanos();
            }
          });
        });
      });

      artesanosListEl.querySelectorAll('.btn-toggle-art-activo').forEach(btn => {
        btn.addEventListener('click', async () => {
          const nuevoEstado = btn.dataset.artActivo !== 'true';
          await apiFetch(`/artesanos/${btn.dataset.toggleArt}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ activo: nuevoEstado })
          });
          loadArtesanos();
        });
      });
    } catch (e) {
      console.error('Error cargando artesanos:', e);
    }
  }

  if (formNuevoArtesano) {
    formNuevoArtesano.addEventListener('submit', async (e) => {
      e.preventDefault();
      const nomEl = document.getElementById('na-nombre');
      const waEl = document.getElementById('na-whatsapp');
      const nombre = nomEl ? nomEl.value.trim() : '';
      const whatsapp = waEl ? waEl.value.trim() : '';
      if (!nombre) return;
      try {
        const res = await apiFetch('/artesanos', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ nombre, whatsapp })
        });
        if (res.ok) {
          formNuevoArtesano.reset();
          loadArtesanos();
        }
      } catch {}
    });
  }

  const btnPushAdmin = document.getElementById('btn-push-admin');
  if (btnPushAdmin) {
    btnPushAdmin.addEventListener('click', async () => {
      if (!('serviceWorker' in navigator) || !('Notification' in window)) {
        await window.LpsModal.alert('Tu navegador no soporta notificaciones Web Push.', 'warning');
        return;
      }
      try {
        const perm = await Notification.requestPermission();
        if (perm !== 'granted') {
          await window.LpsModal.alert('Permiso de notificaciones no concedido.', 'warning');
          return;
        }
        const reg = await navigator.serviceWorker.register('/sw.js');
        let sub = await reg.pushManager.getSubscription();
        if (!sub) {
          const keyRes = await fetch(`/api/negocios/${NEGOCIO}/push/vapid-public-key`);
          const keyData = await keyRes.json();
          if (keyData && keyData.publicKey) {
            const padding = '='.repeat((4 - (keyData.publicKey.length % 4)) % 4);
            const base64 = (keyData.publicKey + padding).replace(/-/g, '+').replace(/_/g, '/');
            const rawData = window.atob(base64);
            const appServerKey = Uint8Array.from([...rawData].map(ch => ch.charCodeAt(0)));
            sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: appServerKey });
          }
        }
        if (sub) {
          await apiFetch('/push/subscribe', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ rol: 'admin', subscription: sub.toJSON() })
          });
        }
        btnPushAdmin.textContent = 'Push Admin Activo';
        btnPushAdmin.classList.replace('bg-[#4A3C31]', 'bg-[#008f6b]');
      } catch {
        btnPushAdmin.textContent = 'Alertas activadas';
      }
    });
  }

  // ── Sistema WMS Shopify: Inventario, Conteo Físico, Kardex y Matrícula SKU / EAN-13 ──
  let inventarioCache = [];
  let kardexCache = [];

  const TIPO_MOV_LABELS = {
    matricula_inicial: 'Matrícula SKU/EAN',
    entrada_mercaderia: 'Entrada Mercadería',
    recepcion_artesano: 'Recepción Artesano',
    conteo_fisico: 'Conteo Físico',
    salida_venta: 'Salida por Venta',
    ajuste_merma: 'Ajuste / Merma'
  };

  async function solicitarCodigosSkuEan(linea, sublinea) {
    try {
      const res = await apiFetch('/inventario/generar-codigos', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ linea, sublinea })
      });
      if (!res.ok) return null;
      return await res.json();
    } catch {
      return null;
    }
  }

  // Botón generar SKU + EAN-13 dentro de la Ficha Técnica de Catálogo
  const btnNpAutoCodigos = document.getElementById('btn-np-autogenerar-codigos');
  if (btnNpAutoCodigos) {
    btnNpAutoCodigos.addEventListener('click', async () => {
      const lin = document.getElementById('np-linea')?.value || 'Vajilla Artesanal';
      const sub = document.getElementById('np-sublinea')?.value || 'Tazas & Mugs';
      const codes = await solicitarCodigosSkuEan(lin, sub);
      if (codes && codes.success) {
        const skuEl = document.getElementById('np-sku'); if (skuEl) skuEl.value = codes.sku;
        const eanEl = document.getElementById('np-ean'); if (eanEl) eanEl.value = codes.ean;
      }
    });
  }

  async function loadInventario() {
    try {
      const res = await apiFetch('/inventario/resumen');
      if (!res.ok) return;
      const data = await res.json();
      if (!data || !data.success) return;

      const k = data.kpis || {};
      inventarioCache = Array.isArray(data.productos) ? data.productos : [];
      syncColeccionesDisponibles();
      kardexCache = Array.isArray(data.kardex) ? data.kardex : [];

      const elSkus = document.getElementById('inv-kpi-skus'); if (elSkus) elSkus.textContent = Number(k.total_skus || 0);
      const elUnid = document.getElementById('inv-kpi-unidades'); if (elUnid) elUnid.textContent = Number(k.unidades_en_stock || 0);
      const elValC = document.getElementById('inv-kpi-valor-costo'); if (elValC) elValC.textContent = `S/ ${Number(k.valor_costo_soles || 0).toFixed(2)}`;
      const elValR = document.getElementById('inv-kpi-valor-retail'); if (elValR) elValR.textContent = `S/ ${Number(k.valor_retail_soles || 0).toFixed(2)}`;
      const alertasCount = Number(k.alertas_bajo_stock || 0);
      const elAlert = document.getElementById('inv-kpi-alertas'); if (elAlert) elAlert.textContent = alertasCount;
      const badgeStockAlerta = document.getElementById('badge-stock-alerta');
      if (badgeStockAlerta) {
        badgeStockAlerta.textContent = alertasCount;
        badgeStockAlerta.classList.toggle('hidden', alertasCount <= 0);
      }

      const wmsSub = document.getElementById('wms-header-sub');
      if (wmsSub) {
        wmsSub.textContent = `${Number(k.total_skus || 0)} SKUs · ${alertasCount} alertas críticas · ${Number(k.unidades_en_stock || 0)} uds. en stock · S/ ${Number(k.valor_retail_soles || 0).toFixed(2)} valorización PVP`;
      }

      renderInventarioTable();
      renderKardexTable();
      if (pedidosCache.length > 0 && typeof renderPedidosTable === 'function') renderPedidosTable();
      if (typeof renderOverviewDashboard === 'function') renderOverviewDashboard();
    } catch (e) {
      console.error('Error cargando inventario WMS:', e);
    }
  }

  let wmsChipFiltro = ''; // '' | 'bajo_stock' | 'sin_stock' | 'con_stock'
  let selectedInvProdId = null;
  let wmsActiveInspTab = 'wms-panel-stock';
  let wmsPage = 1;
  const WMS_PAGE_SIZE = 18;

  function updateWmsChipButtons() {
    const criticos = inventarioCache.filter(p => Number(p.stock_actual || 0) <= Number(p.stock_minimo || 1)).length;
    const sinStock = inventarioCache.filter(p => Number(p.stock_actual || 0) <= 0).length;
    const optimo = inventarioCache.filter(p => Number(p.stock_actual || 0) > Number(p.stock_minimo || 1)).length;
    const todos = inventarioCache.length;

    const chips = [
      { id: 'btn-wms-chip-criticos', countId: 'wms-count-criticos', mode: 'bajo_stock', val: criticos },
      { id: 'btn-wms-chip-sinstock', countId: 'wms-count-sinstock', mode: 'sin_stock', val: sinStock },
      { id: 'btn-wms-chip-optimo', countId: 'wms-count-optimo', mode: 'con_stock', val: optimo },
      { id: 'btn-wms-chip-todos', countId: 'wms-count-todos', mode: '', val: todos }
    ];
    const activeCls = 'inline-flex items-center gap-xs px-md py-xs rounded-full bg-light-primary text-light-on-primary transition-colors duration-state-change cursor-pointer shrink-0 whitespace-nowrap';
    const idleCls = 'inline-flex items-center gap-xs px-md py-xs rounded-full bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface-variant hover:text-light-on-surface transition-colors duration-state-change cursor-pointer shrink-0 whitespace-nowrap';

    chips.forEach(c => {
      const btn = document.getElementById(c.id);
      const cnt = document.getElementById(c.countId);
      const isAct = wmsChipFiltro === c.mode;
      if (btn) {
        btn.className = isAct ? activeCls : idleCls;
        btn.setAttribute('aria-selected', String(isAct));
      }
      if (cnt) cnt.textContent = c.val;
    });
  }

  [
    { id: 'btn-wms-chip-criticos', mode: 'bajo_stock' },
    { id: 'btn-wms-chip-sinstock', mode: 'sin_stock' },
    { id: 'btn-wms-chip-optimo', mode: 'con_stock' },
    { id: 'btn-wms-chip-todos', mode: '' }
  ].forEach(c => {
    const b = document.getElementById(c.id);
    if (b) {
      b.addEventListener('click', () => {
        wmsChipFiltro = c.mode;
        const selStock = document.getElementById('filtro-inv-stock');
        if (selStock) selStock.value = c.mode;
        wmsPage = 1;
        renderInventarioTable();
      });
    }
  });

  const btnWmsToggleFiltros = document.getElementById('btn-wms-toggle-filtros');
  const wmsPanelFiltros = document.getElementById('wms-panel-filtros');
  if (btnWmsToggleFiltros && wmsPanelFiltros) {
    btnWmsToggleFiltros.addEventListener('click', () => {
      wmsPanelFiltros.classList.toggle('hidden');
    });
  }

  const btnWmsPrev = document.getElementById('btn-wms-prev');
  const btnWmsNext = document.getElementById('btn-wms-next');
  if (btnWmsPrev) {
    btnWmsPrev.addEventListener('click', () => {
      if (wmsPage > 1) { wmsPage--; renderInventarioTable(); }
    });
  }
  if (btnWmsNext) {
    btnWmsNext.addEventListener('click', () => {
      wmsPage++;
      renderInventarioTable();
    });
  }

  function inventarioFiltrado() {
    const q = (document.getElementById('filtro-inv-search')?.value || '').trim().toLowerCase();
    const lin = document.getElementById('filtro-inv-linea')?.value || '';
    const colFiltro = (document.getElementById('filtro-inv-coleccion')?.value || '').trim().toLowerCase();
    const st = document.getElementById('filtro-inv-stock')?.value || wmsChipFiltro || '';

    return inventarioCache.filter(p => {
      if (lin && p.linea !== lin) return false;
      if (colFiltro && (p.coleccion || 'Catálogo General').trim().toLowerCase() !== colFiltro) return false;
      const stockNum = Number(p.stock_actual || 0);
      const stockMin = Number(p.stock_minimo || 1);
      if (st === 'con_stock' && stockNum <= 0) return false;
      if (st === 'sin_stock' && stockNum > 0) return false;
      if (st === 'bajo_stock' && stockNum > stockMin) return false;
      if (q) {
        const matchSku = (p.sku || '').toLowerCase().includes(q);
        const matchEan = (p.ean || '').toLowerCase().includes(q);
        const matchNom = (p.nombre || '').toLowerCase().includes(q);
        const matchCol = (p.coleccion || '').toLowerCase().includes(q);
        const matchLin = (p.linea || '').toLowerCase().includes(q);
        const matchSub = (p.sublinea || '').toLowerCase().includes(q);
        if (!matchSku && !matchEan && !matchNom && !matchCol && !matchLin && !matchSub) return false;
      }
      return true;
    });
  }

  let lastUpdatedInvProdId = null;

  function getWmsEstadoBadge(p) {
    const stockNum = Number(p.stock_actual || 0);
    const stockMin = Number(p.stock_minimo || 1);
    const venderSinStock = p.vender_sin_stock === true || p.politica_sin_stock === 'preventa';
    if (stockNum <= 0 && venderSinStock) return { label: 'Preventa', cls: 'bg-info-container text-on-info-container' };
    if (stockNum <= 0) return { label: 'Agotado', cls: 'bg-light-error-container text-light-on-error-container' };
    if (stockNum <= stockMin) return { label: 'Bajo Mínimo', cls: 'bg-warning-container text-on-warning-container' };
    return { label: 'Óptimo', cls: 'bg-success-container text-on-success-container' };
  }

  function bindWmsInspectorTabs() {
    document.querySelectorAll('.wms-insp-tab').forEach(tab => {
      if (tab.dataset.boundWmsTab === '1') return;
      tab.dataset.boundWmsTab = '1';
      tab.addEventListener('click', () => {
        wmsActiveInspTab = tab.getAttribute('data-wms-tab') || 'wms-panel-stock';
        applyWmsInspectorTabState();
      });
    });
  }

  function applyWmsInspectorTabState() {
    document.querySelectorAll('.wms-insp-tab').forEach(t => {
      const target = t.getAttribute('data-wms-tab');
      const isAct = target === wmsActiveInspTab;
      t.setAttribute('aria-selected', String(isAct));
      t.className = isAct
        ? 'wms-insp-tab py-md border-b-2 border-light-primary text-light-primary font-label text-label-md whitespace-nowrap cursor-pointer'
        : 'wms-insp-tab py-md border-b-2 border-transparent text-light-on-surface-variant hover:text-light-on-surface font-label text-label-md whitespace-nowrap cursor-pointer';
    });
    document.querySelectorAll('.wms-insp-panel').forEach(panelEl => {
      panelEl.classList.toggle('hidden', panelEl.id !== wmsActiveInspTab);
    });
  }

  function renderWmsInspector(p) {
    const emptyEl = document.getElementById('wms-inspector-empty');
    const contentEl = document.getElementById('wms-inspector-content');
    if (!emptyEl || !contentEl) return;
    if (!p) {
      emptyEl.classList.remove('hidden');
      contentEl.classList.add('hidden');
      return;
    }
    emptyEl.classList.add('hidden');
    contentEl.classList.remove('hidden');
    bindWmsInspectorTabs();
    applyWmsInspectorTabState();

    const foto = (Array.isArray(p.imagenes) && p.imagenes[0]) || '/imagenes/Artesanitas/logo_artesanitas.peru.jpg';
    const stockNum = Number(p.stock_actual || 0);
    const stockMin = Number(p.stock_minimo || 1);
    const precioFinal = (p.precio_oferta && Number(p.precio_oferta) > 0 && Number(p.precio_oferta) < Number(p.precio))
      ? Number(p.precio_oferta)
      : Number(p.precio || 0);
    const costoNum = Number(p.costo_artesano || 0);
    const margenPct = precioFinal > 0 && costoNum > 0 ? (((precioFinal - costoNum) / precioFinal) * 100) : 0;
    const venderSinStock = p.vender_sin_stock === true || p.politica_sin_stock === 'preventa';
    const fechaEst = p.fecha_entrega_estimada ? String(p.fecha_entrega_estimada).slice(0, 10) : '';
    const cleanNombre = String(p.nombre || '').replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\uFE0F\u200D]/gu, '').replace(/\s+/g, ' ').trim();
    const badge = getWmsEstadoBadge(p);

    const imgEl = document.getElementById('wms-insp-img');
    if (imgEl) {
      imgEl.src = foto;
      imgEl.onerror = function () { this.onerror = null; this.src = '/imagenes/Artesanitas/logo_artesanitas.peru.jpg'; };
      imgEl.onclick = function () {
        abrirVisorProductoRapido(p, 0);
      };
    }
    const skuEl = document.getElementById('wms-insp-sku'); if (skuEl) skuEl.textContent = `SKU ${p.sku || '----'}`;
    const linEl = document.getElementById('wms-insp-linea'); if (linEl) linEl.textContent = p.linea || 'Cerámica Artesanal';
    const namEl = document.getElementById('wms-insp-name'); if (namEl) namEl.textContent = cleanNombre;
    const locEl = document.getElementById('wms-insp-loc'); if (locEl) locEl.textContent = `${p.coleccion || 'Catálogo General'} · EAN: ${p.ean || 'Sin EAN'}`;
    const stEl = document.getElementById('wms-insp-status');
    if (stEl) {
      stEl.textContent = badge.label;
      stEl.className = `shrink-0 inline-flex items-center px-sm py-0.5 rounded-full font-label text-label-sm ${badge.cls}`;
    }

    // Tab 1: Stock & Costos
    const stockSlot = document.getElementById('wms-insp-stock-slot');
    if (stockSlot) {
      const esNavidad = /navid/i.test(p.coleccion || '');
      stockSlot.innerHTML = `
        <div class="grid grid-cols-3 gap-sm">
          <div class="p-md rounded bg-light-surface-container-low border border-light-outline-variant flex flex-col">
            <span class="font-body text-body-sm text-light-on-surface-variant">Disponible</span>
            <span class="font-headline text-headline-md text-light-on-surface tabular-nums">${stockNum}</span>
          </div>
          <div class="p-md rounded bg-light-surface-container-low border border-light-outline-variant flex flex-col">
            <span class="font-body text-body-sm text-light-on-surface-variant">Stock Mín.</span>
            <span class="font-headline text-headline-md text-light-primary tabular-nums">${stockMin}</span>
          </div>
          <div class="p-md rounded bg-light-surface-container-low border border-light-outline-variant flex flex-col">
            <span class="font-body text-body-sm text-light-on-surface-variant">Preventa</span>
            <span class="font-headline text-headline-md ${venderSinStock ? 'text-on-info-container' : 'text-light-on-surface-variant'}">${venderSinStock ? 'Activa' : 'No'}</span>
          </div>
        </div>

        <div class="p-md rounded bg-light-surface-container-low border border-light-outline-variant grid grid-cols-3 gap-sm">
          <div class="flex flex-col">
            <span class="font-body text-body-sm text-light-on-surface-variant">Costo Unit.</span>
            <span class="font-mono text-mono-md text-light-on-surface tabular-nums">S/ ${costoNum.toFixed(2)}</span>
          </div>
          <div class="flex flex-col">
            <span class="font-body text-body-sm text-light-on-surface-variant">PVP Tienda</span>
            <span class="font-mono text-mono-md text-light-on-surface tabular-nums">S/ ${precioFinal.toFixed(2)}</span>
          </div>
          <div class="flex flex-col">
            <span class="font-body text-body-sm text-light-on-surface-variant">Margen</span>
            <span class="font-mono text-mono-md text-on-success-container tabular-nums">${margenPct > 0 ? margenPct.toFixed(1) + '%' : '—'}</span>
          </div>
        </div>

        <div class="flex flex-wrap items-center gap-sm">
          <button type="button" id="wms-insp-toggle-navidad" class="flex-1 py-xs px-md rounded border font-label text-label-md cursor-pointer transition-colors ${esNavidad ? 'bg-info-container text-on-info-container border-info/30' : 'bg-white text-light-on-surface border-light-outline-variant hover:bg-light-surface-container-low'}">
            ${esNavidad ? 'Colección Navidad ✓' : '+ Colección Navidad'}
          </button>
          <button type="button" id="wms-insp-etiqueta-ean" class="py-xs px-md rounded border border-light-outline-variant bg-white hover:bg-light-surface-container-low text-light-on-surface font-label text-label-md cursor-pointer">
            Etiqueta EAN-13
          </button>
        </div>
      `;

      const btnNav = document.getElementById('wms-insp-toggle-navidad');
      if (btnNav) {
        btnNav.addEventListener('click', async () => {
          btnNav.disabled = true;
          const nextColeccion = esNavidad ? 'Catálogo General' : 'Colección Navidad';
          const res = await apiFetch(`/productos/${p.id}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ coleccion: nextColeccion })
          });
          if (res.ok) {
            window.LpsModal.toast(esNavidad ? 'Producto quitado de Colección Navidad.' : 'Producto activado en Colección Navidad.', 'success');
            await loadInventario();
            await loadProductos();
          } else {
            btnNav.disabled = false;
          }
        });
      }
      const btnEan = document.getElementById('wms-insp-etiqueta-ean');
      if (btnEan) btnEan.addEventListener('click', () => abrirModalEtiquetaEan(p));
    }

    // Tab 2: Kardex & Lotes
    const kardexSlot = document.getElementById('wms-insp-kardex-slot');
    if (kardexSlot) {
      const movs = kardexCache.filter(m => String(m.producto_id) === String(p.id)).slice(0, 12);
      if (movs.length === 0) {
        kardexSlot.innerHTML = `<div class="p-md text-center text-body-sm text-light-on-surface-variant bg-light-surface-container-low rounded border border-light-outline-variant">Sin movimientos recientes registrados para este SKU.</div>`;
      } else {
        kardexSlot.innerHTML = movs.map(m => {
          const fecha = new Date(m.created_at).toLocaleString('es-PE', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
          const deltaNum = Number(m.delta || 0);
          const deltaStr = deltaNum > 0 ? `+${deltaNum} uds.` : `${deltaNum} uds.`;
          const deltaCls = deltaNum > 0 ? 'text-on-success-container' : (deltaNum < 0 ? 'text-light-error' : 'text-light-on-surface-variant');
          return `
            <div class="flex items-center justify-between p-sm rounded bg-light-surface-container-low border border-light-outline-variant">
              <div class="flex flex-col min-w-0 pr-sm">
                <span class="font-label text-label-md text-light-on-surface truncate">${escapeHtml(TIPO_MOV_LABELS[m.tipo_movimiento] || m.tipo_movimiento)}</span>
                <span class="font-body text-body-sm text-light-on-surface-variant truncate">${fecha}${m.motivo_referencia ? ' · ' + escapeHtml(m.motivo_referencia) : ''}</span>
              </div>
              <span class="font-mono text-mono-md ${deltaCls} tabular-nums shrink-0">${deltaStr}</span>
            </div>
          `;
        }).join('');
      }
    }

    // Tab 3: Ajuste & Web
    const webSlot = document.getElementById('wms-insp-web-slot');
    if (webSlot) {
      webSlot.innerHTML = `
        <div class="p-md rounded bg-light-surface-container-low border border-light-outline-variant space-y-sm">
          <label class="inline-flex items-center gap-sm cursor-pointer select-none">
            <input type="checkbox" id="wms-insp-vss-chk" ${venderSinStock ? 'checked' : ''} class="w-4 h-4 accent-[#00355F] rounded cursor-pointer">
            <span class="font-label text-label-md text-light-on-surface">Vender sin stock (Preventa en Tienda)</span>
          </label>
          <div id="wms-insp-vss-fecha-wrap" class="${venderSinStock ? 'flex' : 'hidden'} items-center gap-sm">
            <label class="font-body text-body-sm text-light-on-surface-variant">Entrega estimada:</label>
            <input type="date" id="wms-insp-vss-fecha" value="${escapeHtml(fechaEst)}"
              class="px-2 py-1 text-body-sm rounded border border-light-outline-variant bg-white">
          </div>
        </div>

        <div class="p-md rounded bg-light-surface-container-low border border-light-outline-variant space-y-sm">
          <span class="font-label text-label-sm text-light-on-surface-variant uppercase block">Conteo Físico Rápido</span>
          <div class="flex items-center gap-sm">
            <div class="inline-flex items-center bg-white rounded border border-light-outline-variant p-0.5">
              <button type="button" id="wms-insp-qout" class="w-8 h-8 rounded hover:bg-light-error-container text-light-on-surface font-bold cursor-pointer">-</button>
              <input type="number" min="0" step="1" id="wms-insp-qval" value="${stockNum}" class="w-16 text-center font-mono text-mono-md font-bold bg-transparent focus:outline-none">
              <button type="button" id="wms-insp-qin" class="w-8 h-8 rounded hover:bg-success-container text-light-on-surface font-bold cursor-pointer">+</button>
            </div>
            <button type="button" id="wms-insp-qsave" class="flex-1 py-xs px-md rounded bg-light-secondary text-light-on-secondary font-label text-label-md cursor-pointer">
              Aplicar Conteo
            </button>
          </div>
        </div>

        <button type="button" id="wms-insp-del-sku" class="w-full py-xs px-md rounded border border-light-error-container bg-white text-light-error hover:bg-light-error-container font-label text-label-md cursor-pointer">
          Eliminar SKU del Catálogo
        </button>
      `;

      const vssChk = document.getElementById('wms-insp-vss-chk');
      const vssWrap = document.getElementById('wms-insp-vss-fecha-wrap');
      const vssDate = document.getElementById('wms-insp-vss-fecha');
      if (vssChk) {
        vssChk.addEventListener('change', async () => {
          const checked = vssChk.checked;
          if (vssWrap) {
            vssWrap.classList.toggle('hidden', !checked);
            vssWrap.classList.toggle('flex', checked);
          }
          if (checked && vssDate && !vssDate.value) {
            vssDate.focus();
            return;
          }
          await apiFetch(`/productos/${p.id}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              vender_sin_stock: checked,
              fecha_entrega_estimada: checked && vssDate ? vssDate.value : null
            })
          });
          loadInventario();
          loadProductos();
        });
      }
      if (vssDate) {
        vssDate.addEventListener('change', async () => {
          if (!vssDate.value) return;
          await apiFetch(`/productos/${p.id}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ vender_sin_stock: true, fecha_entrega_estimada: vssDate.value })
          });
          loadInventario();
          loadProductos();
        });
      }

      const qVal = document.getElementById('wms-insp-qval');
      const qOut = document.getElementById('wms-insp-qout');
      const qIn = document.getElementById('wms-insp-qin');
      const qSave = document.getElementById('wms-insp-qsave');
      if (qOut && qVal) qOut.addEventListener('click', () => { qVal.value = String(Math.max(0, (parseInt(qVal.value || '0', 10) || 0) - 1)); });
      if (qIn && qVal) qIn.addEventListener('click', () => { qVal.value = String(Math.max(0, (parseInt(qVal.value || '0', 10) || 0) + 1)); });
      if (qSave && qVal) {
        qSave.addEventListener('click', () => {
          const cant = parseInt(qVal.value, 10);
          abrirModalConteoFisico(p.id, Number.isNaN(cant) ? 0 : Math.max(0, cant));
        });
      }
      const delSku = document.getElementById('wms-insp-del-sku');
      if (delSku) delSku.addEventListener('click', () => eliminarProductoDefinitivo(p.id));
    }

    // Inspector Footer
    const footerEl = document.getElementById('wms-insp-footer');
    if (footerEl) {
      footerEl.innerHTML = `
        <button type="button" id="wms-insp-ajuste" class="px-md py-sm rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container font-label text-label-md cursor-pointer">
          Ajuste Manual
        </button>
        <button type="button" id="wms-insp-ficha" class="inline-flex items-center gap-xs px-lg py-sm rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container transition-colors duration-state-change cursor-pointer">
          <span class="material-symbols-outlined text-title-sm" aria-hidden="true">edit_note</span>
          <span class="font-label text-label-md">Ficha 360° / Editar</span>
        </button>
      `;
      const btnAjuste = document.getElementById('wms-insp-ajuste');
      if (btnAjuste) btnAjuste.addEventListener('click', () => abrirModalConteoFisico(p.id, stockNum));
      const btnFicha = document.getElementById('wms-insp-ficha');
      if (btnFicha) btnFicha.addEventListener('click', () => abrirModalFichaProducto360(p.id));
    }
  }

  function renderInventarioTable() {
    const tbody = document.getElementById('inventario-tbody');
    const empty = document.getElementById('inventario-empty');
    if (!tbody) return;

    updateWmsChipButtons();
    const listaFiltrada = inventarioFiltrado();
    const totalPages = Math.max(1, Math.ceil(listaFiltrada.length / WMS_PAGE_SIZE));
    if (wmsPage > totalPages) wmsPage = totalPages;
    if (wmsPage < 1) wmsPage = 1;
    const startIdx = (wmsPage - 1) * WMS_PAGE_SIZE;
    const lista = listaFiltrada.slice(startIdx, startIdx + WMS_PAGE_SIZE);

    if (btnWmsPrev) btnWmsPrev.disabled = wmsPage <= 1;
    if (btnWmsNext) btnWmsNext.disabled = wmsPage >= totalPages;

    if (empty) empty.classList.toggle('hidden', lista.length > 0);
    const invMobileCountEl = document.getElementById('inv-mobile-count');
    if (invMobileCountEl) invMobileCountEl.textContent = `${lista.length} visibles`;
    const invMobileCardsEl = document.getElementById('inventario-mobile-cards');
    const countEl = document.getElementById('inv-filtro-count');
    if (countEl) {
      countEl.textContent = `Mostrando ${lista.length} de ${listaFiltrada.length} SKUs (total ${inventarioCache.length})`;
    }

    if (lastUpdatedInvProdId && lista.some(x => String(x.id) === String(lastUpdatedInvProdId))) {
      selectedInvProdId = lastUpdatedInvProdId;
    } else if (lista.length > 0 && !lista.some(x => String(x.id) === String(selectedInvProdId))) {
      selectedInvProdId = lista[0].id;
    } else if (lista.length === 0) {
      selectedInvProdId = null;
    }

    const invMobileHtml = [];
    tbody.innerHTML = lista.map(p => {
      const stockNum = Number(p.stock_actual || 0);
      const stockMin = Number(p.stock_minimo || 1);
      const precioFinal = (p.precio_oferta && Number(p.precio_oferta) > 0 && Number(p.precio_oferta) < Number(p.precio))
        ? Number(p.precio_oferta)
        : Number(p.precio || 0);
      const cleanNombre = String(p.nombre || '')
        .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\uFE0F\u200D]/gu, '')
        .replace(/\s+/g, ' ')
        .trim();

      const foto = (Array.isArray(p.imagenes) && p.imagenes[0]) || '/imagenes/Artesanitas/logo_artesanitas.peru.jpg';
      const isSelected = String(p.id) === String(selectedInvProdId);
      const isRecentlyUpdated = lastUpdatedInvProdId !== null && String(p.id) === String(lastUpdatedInvProdId);
      const badge = getWmsEstadoBadge(p);
      const binLoc = p.ubicacion_almacen || p.linea || 'Almacén';

      invMobileHtml.push(`
        <div data-inv-row-id="${p.id}" role="button" tabindex="0" aria-selected="${isSelected}"
          class="rounded-xl border p-3.5 transition-all duration-state-change cursor-pointer ${isRecentlyUpdated ? 'border-success ring-1 ring-success bg-success-container/40' : (isSelected ? 'border-light-primary ring-1 ring-light-primary bg-[#F4F8FC] shadow-sm' : 'border-light-outline-variant bg-white hover:bg-light-surface-container-low')}">
          <div class="flex items-center justify-between gap-2">
            <div class="flex items-center gap-2 min-w-0">
              <span class="font-mono text-xs font-semibold text-light-primary tabular-nums whitespace-nowrap">${escapeHtml(p.sku || '----')}</span>
              <span class="font-mono text-[11px] text-light-on-surface-variant truncate">${escapeHtml(binLoc)}</span>
            </div>
            <span class="inline-flex items-center px-2.5 py-0.5 rounded-full ${badge.cls} font-label text-label-sm shrink-0">${badge.label}</span>
          </div>
          <div class="flex items-center gap-2.5 mt-2">
            <img data-inv-zoom="${p.id}" src="${escapeHtml(foto)}" alt="${escapeHtml(cleanNombre)}" loading="lazy" title="Tocar para ampliar imagen"
              onerror="this.onerror=null;this.src='/imagenes/Artesanitas/logo_artesanitas.peru.jpg';"
              class="w-10 h-10 rounded object-cover border border-light-outline-variant shrink-0 bg-light-surface-container-low cursor-zoom-in">
            <div class="min-w-0">
              <div class="font-title text-sm font-semibold ${isSelected ? 'text-light-primary' : 'text-light-on-surface'} leading-snug line-clamp-1">${escapeHtml(cleanNombre)}</div>
              <div class="font-body text-xs text-light-on-surface-variant truncate">${escapeHtml(p.coleccion || 'Catálogo General')} · Mínimo ${stockMin} uds.</div>
            </div>
          </div>
          <div class="mt-2.5 pt-2 border-t border-light-outline-variant/70 flex items-center justify-between gap-2">
            <span class="font-mono text-xs font-semibold ${stockNum <= 0 ? 'text-light-error' : 'text-light-on-surface'} tabular-nums">${stockNum} disp. <span class="font-normal text-light-on-surface-variant">· S/ ${precioFinal.toFixed(2)}</span></span>
            <span class="font-mono text-xs ${stockNum <= stockMin ? 'text-light-error font-medium' : 'text-on-success-container font-medium'}">${stockNum <= 0 ? 'Requiere reposición' : (stockNum <= stockMin ? 'Stock crítico' : 'Stock óptimo')}</span>
          </div>
        </div>
      `);

      return `
        <tr data-inv-row-id="${p.id}" aria-selected="${isSelected}"
          class="${isRecentlyUpdated ? ('bg-success-container/60 ring-1 ring-inset ring-success' + (isSelected ? ' shadow-[inset_4px_0_0_#00355F]' : '')) : (isSelected ? 'erp-row-selected' : 'hover:bg-light-surface-container-low')} cursor-pointer transition-all duration-state-change">
          <td class="px-lg py-md">
            <div class="flex items-center gap-md">
              <img data-inv-zoom="${p.id}" src="${escapeHtml(foto)}" alt="${escapeHtml(cleanNombre)}" loading="lazy" title="Tocar para ampliar imagen"
                onerror="this.onerror=null;this.src='/imagenes/Artesanitas/logo_artesanitas.peru.jpg';"
                class="w-9 h-9 rounded object-cover border border-light-outline-variant shrink-0 bg-light-surface-container-low cursor-zoom-in hover:ring-2 hover:ring-light-primary transition-all">
              <div class="flex flex-col gap-xs min-w-0">
                <span class="font-mono text-mono-md text-light-primary tabular-nums">${escapeHtml(p.sku || '----')}</span>
                <span class="font-title text-title-sm ${isSelected ? 'text-light-primary font-semibold' : 'text-light-on-surface'} leading-snug">${escapeHtml(cleanNombre)}</span>
              </div>
            </div>
          </td>
          <td class="px-md py-md">
            <div class="flex flex-col gap-xs">
              <span class="font-label text-label-md text-light-on-surface">${escapeHtml(p.coleccion || 'Catálogo General')}</span>
              <span class="font-body text-body-sm text-light-on-surface-variant">${escapeHtml(p.linea || 'Vajilla Artesanal')}</span>
            </div>
          </td>
          <td class="px-md py-md whitespace-nowrap">
            <div class="flex flex-col gap-xs">
              <span class="font-mono text-mono-md ${stockNum <= 0 ? 'text-light-error' : 'text-light-on-surface'} tabular-nums">${stockNum} disp.</span>
              <span class="font-body text-body-sm text-light-on-surface-variant tabular-nums">Mín ${stockMin} · S/ ${precioFinal.toFixed(2)}</span>
            </div>
          </td>
          <td class="px-lg py-md text-right whitespace-nowrap">
            <span class="inline-flex items-center px-sm py-0.5 rounded-full ${badge.cls} font-label text-label-sm">${badge.label}</span>
          </td>
        </tr>
      `;
    }).join('');

    if (invMobileCardsEl) {
      invMobileCardsEl.innerHTML = invMobileHtml.join('');
      invMobileCardsEl.querySelectorAll('img[data-inv-zoom]').forEach(img => {
        img.addEventListener('click', (e) => {
          e.stopPropagation();
          const pid = img.getAttribute('data-inv-zoom');
          const prod = lista.find(x => String(x.id) === String(pid));
          if (prod) abrirVisorProductoRapido(prod, 0);
        });
      });
      invMobileCardsEl.querySelectorAll('[data-inv-row-id]').forEach(card => {
        card.addEventListener('click', (e) => {
          if (e.target && e.target.closest('img[data-inv-zoom]')) return;
          selectedInvProdId = card.getAttribute('data-inv-row-id');
          renderInventarioTable();
          openMobileInspector('wms-inspector');
        });
      });
    }

    tbody.querySelectorAll('img[data-inv-zoom]').forEach(img => {
      img.addEventListener('click', (e) => {
        e.stopPropagation();
        const pid = img.getAttribute('data-inv-zoom');
        const prod = lista.find(x => String(x.id) === String(pid));
        if (prod) abrirVisorProductoRapido(prod, 0);
      });
    });

    tbody.querySelectorAll('tr[data-inv-row-id]').forEach(row => {
      row.addEventListener('click', (e) => {
        if (e.target && e.target.closest('button, a, input, select, textarea, label, img[data-inv-zoom]')) return;
        selectedInvProdId = row.getAttribute('data-inv-row-id');
        renderInventarioTable();
        openMobileInspector('wms-inspector');
      });
    });

    const btnWmsBackList = document.getElementById('wms-insp-back-list');
    if (btnWmsBackList && !btnWmsBackList.dataset.boundBack) {
      btnWmsBackList.dataset.boundBack = '1';
      btnWmsBackList.addEventListener('click', closeMobileInspector);
    }

    const selectedProd = lista.find(x => String(x.id) === String(selectedInvProdId)) || null;
    renderWmsInspector(selectedProd);
  }

  function renderKardexTable() {
    const tbody = document.getElementById('kardex-tbody');
    const empty = document.getElementById('kardex-empty');
    if (!tbody) return;
    if (empty) empty.classList.toggle('hidden', kardexCache.length > 0);

    tbody.innerHTML = kardexCache.map(m => {
      const fecha = new Date(m.created_at).toLocaleString('es-PE', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
      const deltaNum = Number(m.delta || 0);
      const deltaStr = deltaNum > 0 ? `+${deltaNum}` : String(deltaNum);
      const deltaCls = deltaNum > 0 ? 'text-green-700 bg-green-50' : (deltaNum < 0 ? 'text-red-600 bg-red-50' : 'text-[#8C7A6B] bg-[#F1EDE7]');
      return `
        <tr>
          <td class="py-2.5 pr-3 text-[#8C7A6B] whitespace-nowrap">${fecha}</td>
          <td class="py-2.5 px-2">
            <span class="font-mono font-bold text-[#4A3C31] block">${escapeHtml(m.producto_sku || '—')}</span>
            <span class="text-[#8C7A6B]">${escapeHtml(m.producto_nombre || '')}</span>
          </td>
          <td class="py-2.5 px-2 font-semibold text-[#4A3C31]">
            ${escapeHtml(TIPO_MOV_LABELS[m.tipo_movimiento] || m.tipo_movimiento)}
          </td>
          <td class="py-2.5 px-2 text-center font-mono">
            <span>${Number(m.cantidad_anterior)}</span>
            <span class="mx-1 px-1.5 py-0.5 rounded font-bold ${deltaCls}">${deltaStr}</span>
            <span>→ <strong>${Number(m.cantidad_nueva)}</strong></span>
          </td>
          <td class="py-2.5 pl-2 text-[#8C7A6B]">${escapeHtml(m.motivo_referencia || '—')}</td>
        </tr>
      `;
    }).join('');
  }

  // Filtros en vivo de inventario
  ['filtro-inv-search', 'filtro-inv-linea', 'filtro-inv-coleccion', 'filtro-inv-stock'].forEach(id => {
    const el = document.getElementById(id);
    if (el) {
      const handler = () => {
        if (id === 'filtro-inv-stock') {
          wmsChipFiltro = el.value || '';
        }
        wmsPage = 1;
        renderInventarioTable();
      };
      el.addEventListener('input', handler);
      el.addEventListener('change', handler);
    }
  });

  const btnInvLimpiar = document.getElementById('btn-inv-limpiar-filtros');
  if (btnInvLimpiar) {
    btnInvLimpiar.addEventListener('click', () => {
      ['filtro-inv-search', 'filtro-inv-linea', 'filtro-inv-coleccion', 'filtro-inv-stock'].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.value = '';
      });
      wmsChipFiltro = '';
      wmsPage = 1;
      renderInventarioTable();
    });
  }

  // Botón Auto-Matricular Todo el Catálogo con SKU + EAN-13
  const btnInvMatricularMasivo = document.getElementById('btn-inv-matricular-masivo');
  if (btnInvMatricularMasivo) {
    btnInvMatricularMasivo.addEventListener('click', async () => {
      const orig = btnInvMatricularMasivo.textContent;
      btnInvMatricularMasivo.disabled = true;
      btnInvMatricularMasivo.textContent = 'Matriculando catálogo con SKU + EAN-13...';
      try {
        const res = await apiFetch('/inventario/matricular-masivo', { method: 'POST' });
        const data = await res.json();
        if (res.ok && data.success) {
          await loadInventario();
          await loadProductos();
          await window.LpsModal.alert(data.message || 'Catálogo matriculado correctamente.', 'success');
        }
      } catch {
        await window.LpsModal.alert('Error de conexión al matricular catálogo.', 'error');
      } finally {
        btnInvMatricularMasivo.disabled = false;
        btnInvMatricularMasivo.textContent = orig;
      }
    });
  }

  // Exportar Excel de Inventario y Kardex
  const btnInvExportXlsx = document.getElementById('btn-inv-export-xlsx');
  if (btnInvExportXlsx) {
    btnInvExportXlsx.addEventListener('click', () => {
      descargarExport('/inventario/export.xlsx', 'artesanitas-inventario-sku-ean-kardex.xlsx');
    });
  }

  // Formulario de Matrícula Rápida de Mercadería Nueva
  const btnAbrirMatricula = document.getElementById('btn-inv-abrir-matricula');
  const formMatricula = document.getElementById('form-matricula-mercaderia');
  const btnCancelarMatricula = document.getElementById('btn-inv-cancelar-matricula');
  const btnRegenerarCodigos = document.getElementById('btn-inv-regenerar-codigos');
  const matLinea = document.getElementById('mat-linea');
  const matSublinea = document.getElementById('mat-sublinea');

  async function autollenarCodigosMatricula() {
    const codes = await solicitarCodigosSkuEan(
      matLinea ? matLinea.value : 'Vajilla Artesanal',
      matSublinea ? matSublinea.value : 'Tazas & Mugs'
    );
    if (codes && codes.success) {
      const sEl = document.getElementById('mat-sku'); if (sEl) sEl.value = codes.sku;
      const eEl = document.getElementById('mat-ean'); if (eEl) eEl.value = codes.ean;
    }
  }

  if (btnAbrirMatricula && formMatricula) {
    btnAbrirMatricula.addEventListener('click', async () => {
      formMatricula.classList.remove('hidden');
      await autollenarCodigosMatricula();
      document.getElementById('mat-nombre')?.focus();
    });
  }
  if (btnCancelarMatricula && formMatricula) {
    btnCancelarMatricula.addEventListener('click', () => {
      formMatricula.classList.add('hidden');
      formMatricula.reset();
    });
  }
  if (btnRegenerarCodigos) btnRegenerarCodigos.addEventListener('click', autollenarCodigosMatricula);
  if (matLinea) matLinea.addEventListener('change', autollenarCodigosMatricula);
  if (matSublinea) matSublinea.addEventListener('change', autollenarCodigosMatricula);

  // ── Módulo PIM: Colecciones Dinámicas y Copywriter Gemini IA (delegado a public/js/erp/pim-ai.module.js) ──
  function syncColeccionesDisponibles() {
    if (window.LpsErp && window.LpsErp.pimAi) {
      window.LpsErp.pimAi.syncColeccionesDisponibles(inventarioCache);
    }
  }

  syncColeccionesDisponibles();
  if (window.LpsErp && window.LpsErp.pimAi) {
    window.LpsErp.pimAi.bindBotonesCrearColeccion(() => inventarioCache);
  }

  let matIaMeta = { color: '', caracteristicas: '' };

  async function solicitarDescripcionIa(opts) {
    if (window.LpsErp && window.LpsErp.pimAi) {
      return window.LpsErp.pimAi.solicitarDescripcionIa({ ...opts, apiFetch });
    }
  }

  const btnMatIa = document.getElementById('btn-mat-ia-descripcion');
  if (btnMatIa) {
    btnMatIa.addEventListener('click', () => {
      const matFile = document.getElementById('mat-imagen')?.files?.[0] || null;
      solicitarDescripcionIa({
        file: matFile,
        nombre: document.getElementById('mat-nombre')?.value.trim() || '',
        linea: matLinea?.value || '',
        sublinea: matSublinea?.value || '',
        coleccion: document.getElementById('mat-coleccion')?.value || '',
        btnEl: btnMatIa,
        descEl: document.getElementById('mat-descripcion'),
        onMeta: (d) => { matIaMeta = { color: d.color || '', caracteristicas: d.caracteristicas || '' }; }
      });
    });
  }

  const btnNpIa = document.getElementById('btn-np-ia-descripcion');
  if (btnNpIa) {
    btnNpIa.addEventListener('click', () => {
      const npFile = document.getElementById('np-imagenes')?.files?.[0] || null;
      solicitarDescripcionIa({
        file: npFile,
        productoId: editingProductoId || '',
        nombre: document.getElementById('np-nombre')?.value.trim() || '',
        linea: document.getElementById('np-linea')?.value || '',
        sublinea: document.getElementById('np-sublinea')?.value || '',
        coleccion: document.getElementById('np-coleccion')?.value.trim() || '',
        btnEl: btnNpIa,
        descEl: document.getElementById('np-descripcion'),
        colorEl: document.getElementById('np-color'),
        carEl: document.getElementById('np-caracteristicas')
      });
    });
  }

  if (formMatricula) {
    formMatricula.addEventListener('submit', async (e) => {
      e.preventDefault();
      const btnSubmit = document.getElementById('btn-inv-guardar-matricula');
      const origTxt = btnSubmit ? btnSubmit.textContent : '';
      if (btnSubmit) {
        btnSubmit.disabled = true;
        btnSubmit.textContent = 'Matriculando...';
      }
      try {
        const fd = new FormData();
        fd.append('nombre', document.getElementById('mat-nombre')?.value.trim() || '');
        fd.append('linea', matLinea?.value || 'Vajilla Artesanal');
        fd.append('sublinea', matSublinea?.value || 'Tazas & Mugs');
        fd.append('sku', document.getElementById('mat-sku')?.value.trim() || '');
        fd.append('ean', document.getElementById('mat-ean')?.value.trim() || '');
        fd.append('stock_actual', document.getElementById('mat-stock')?.value || '0');
        fd.append('costo_artesano', document.getElementById('mat-costo')?.value || '');
        fd.append('precio', document.getElementById('mat-precio')?.value || '0');
        fd.append('coleccion', document.getElementById('mat-coleccion')?.value.trim() || 'Catálogo General');
        const matDesc = document.getElementById('mat-descripcion')?.value.trim() || '';
        if (matDesc) fd.append('descripcion', matDesc);
        if (matIaMeta.color) fd.append('color', matIaMeta.color);
        if (matIaMeta.caracteristicas) fd.append('caracteristicas', matIaMeta.caracteristicas);
        const imgFile = document.getElementById('mat-imagen')?.files?.[0];
        if (imgFile) {
          const optFile = await comprimirImagenWeb(imgFile);
          fd.append('imagenes', optFile);
        } else {
          fd.append('imagen_url', '/imagenes/Artesanitas/logo_artesanitas.peru.jpg');
        }

        const res = await apiFetch('/productos', { method: 'POST', body: fd });
        let data = {};
        try { data = await res.json(); } catch { data = {}; }
        if (res.ok && data.success) {
          formMatricula.reset();
          matIaMeta = { color: '', caracteristicas: '' };
          formMatricula.classList.add('hidden');
          await loadInventario();
          await loadProductos();
          window.LpsModal.toast('Producto matriculado y registrado en inventario.', 'success');
        } else {
          await window.LpsModal.alert({
            title: 'No se pudo matricular el producto',
            message: data.message || 'Ocurrió un error al guardar la mercadería. Verifica los campos e intenta nuevamente.',
            type: 'error'
          });
        }
      } catch {
        await window.LpsModal.alert({
          title: 'Error de conexión',
          message: 'No pudimos comunicarnos con el servidor para matricular el producto.',
          type: 'error'
        });
      } finally {
        if (btnSubmit) {
          btnSubmit.disabled = false;
          btnSubmit.textContent = origTxt;
        }
      }
    });
  }

  // Generador visual de Código de Barras EAN-13 en SVG e impresión de etiqueta (delegado a public/js/erp/wms-scanner.module.js)
  const modalEtiquetaEan = document.getElementById('modal-etiqueta-ean');
  const btnCerrarEtiqueta = document.getElementById('btn-cerrar-etiqueta-ean');
  const btnImprimirEtiqueta = document.getElementById('btn-imprimir-etiqueta-ean');

  function abrirModalEtiquetaEan(prod) {
    if (window.LpsErp && window.LpsErp.wmsScanner) {
      window.LpsErp.wmsScanner.abrirModalEtiquetaEan(prod);
    }
  }

  if (btnCerrarEtiqueta && modalEtiquetaEan) {
    btnCerrarEtiqueta.addEventListener('click', () => modalEtiquetaEan.classList.add('hidden'));
  }
  if (btnImprimirEtiqueta) {
    btnImprimirEtiqueta.addEventListener('click', () => {
      const area = document.getElementById('etiqueta-printable-area');
      if (!area) return;
      const win = window.open('', '_blank', 'width=420,height=320');
      if (!win) return;
      win.document.write(`<html><head><title>Etiqueta SKU/EAN-13</title><style>body{font-family:sans-serif;text-align:center;padding:16px;}</style></head><body>${area.innerHTML}<script>window.onload=function(){window.print();}</script></body></html>`);
      win.document.close();
    });
  }

  // ============================================================================
  // Ficha Técnica Maestra 360° de Producto + Kardex Individual (Shopify Admin)
  // ============================================================================
  function calcularMargenFichaEnVivo() {
    var costo = parseFloat(document.getElementById('ficha-costo')?.value) || 0;
    var precio = parseFloat(document.getElementById('ficha-precio')?.value) || 0;
    var oferta = parseFloat(document.getElementById('ficha-oferta')?.value) || 0;
    var pvp = (oferta > 0 && oferta < precio) ? oferta : precio;
    var ganancia = pvp - costo;
    var pct = pvp > 0 ? Math.round((ganancia / pvp) * 100) : 0;
    var pill = document.getElementById('ficha-margen-pill');
    if (pill) {
      pill.textContent = 'Ganancia: S/ ' + ganancia.toFixed(2) + ' (' + pct + '% margen)';
      pill.className = 'text-xs font-extrabold px-3 py-1 rounded-full border ' +
        (pct >= 40 ? 'bg-green-100 text-green-800 border-green-200' : (pct >= 20 ? 'bg-amber-100 text-amber-900 border-amber-200' : 'bg-red-100 text-red-800 border-red-200'));
    }
  }

  function abrirVisorProductoRapido(prod, startIdx = 0) {
    var modal = document.getElementById('modal-visor-producto');
    var imgMain = document.getElementById('vp-img');
    var titleEl = document.getElementById('vp-titulo');
    var subEl = document.getElementById('vp-sub');
    var thumbsEl = document.getElementById('vp-thumbs');
    if (!modal || !imgMain || !prod) return;

    var imgs = Array.isArray(prod.imagenes) && prod.imagenes.length > 0
      ? prod.imagenes.filter(Boolean)
      : ['/imagenes/Artesanitas/logo_artesanitas.peru.jpg'];
    var activeIdx = Math.max(0, Math.min(Number(startIdx) || 0, imgs.length - 1));
    var cleanNombre = String(prod.nombre || 'Producto').replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\uFE0F\u200D]/gu, '').replace(/\s+/g, ' ').trim();
    var precioNum = (prod.precio_oferta && Number(prod.precio_oferta) > 0 && Number(prod.precio_oferta) < Number(prod.precio))
      ? Number(prod.precio_oferta)
      : Number(prod.precio || 0);

    if (titleEl) titleEl.textContent = cleanNombre;
    if (subEl) {
      var parts = [];
      if (prod.sku) parts.push('SKU ' + prod.sku);
      if (prod.stock_actual !== undefined) parts.push('Stock: ' + Number(prod.stock_actual || 0) + ' und.');
      if (precioNum > 0) parts.push('S/ ' + precioNum.toFixed(2));
      subEl.textContent = parts.join(' · ') || 'Vista rápida de producto';
    }

    function setMain(idx) {
      activeIdx = idx;
      imgMain.src = imgs[idx] || '/imagenes/Artesanitas/logo_artesanitas.peru.jpg';
      imgMain.onerror = function () { this.onerror = null; this.src = '/imagenes/Artesanitas/logo_artesanitas.peru.jpg'; };
      if (thumbsEl) {
        thumbsEl.querySelectorAll('button[data-vp-idx]').forEach(function (b) {
          var isAct = Number(b.dataset.vpIdx) === idx;
          b.className = 'w-14 h-14 rounded-lg overflow-hidden border-2 transition-all cursor-pointer ' +
            (isAct ? 'border-light-primary ring-2 ring-light-primary/30' : 'border-slate-200 opacity-75 hover:opacity-100');
        });
      }
    }

    if (thumbsEl) {
      if (imgs.length > 1) {
        thumbsEl.innerHTML = imgs.map(function (src, i) {
          return '<button type="button" data-vp-idx="' + i + '" class="w-14 h-14 rounded-lg overflow-hidden border-2 border-slate-200 cursor-pointer">' +
            '<img src="' + escapeHtml(src) + '" alt="Foto ' + (i + 1) + '" onerror="this.onerror=null;this.src=\'/imagenes/Artesanitas/logo_artesanitas.peru.jpg\';" class="w-full h-full object-cover">' +
            '</button>';
        }).join('');
        thumbsEl.querySelectorAll('button[data-vp-idx]').forEach(function (b) {
          b.addEventListener('click', function () { setMain(Number(b.dataset.vpIdx)); });
        });
      } else {
        thumbsEl.innerHTML = '';
      }
    }

    setMain(activeIdx);
    modal.classList.remove('hidden');
  }

  (function initVisorProductoRapido() {
    var modal = document.getElementById('modal-visor-producto');
    var btnClose = document.getElementById('btn-cerrar-visor-producto');
    if (!modal) return;
    if (btnClose) btnClose.addEventListener('click', function () { modal.classList.add('hidden'); });
    modal.addEventListener('click', function (e) {
      if (e.target === modal || e.target.hasAttribute('data-vp-backdrop')) {
        modal.classList.add('hidden');
      }
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !modal.classList.contains('hidden')) {
        modal.classList.add('hidden');
      }
    });
  })();

  var fichaImagenesExistentes = [];
  var fichaNuevosArchivos = [];

  function renderFichaGaleria() {
    var grid = document.getElementById('ficha-galeria-grid');
    var headerImg = document.getElementById('ficha-img-preview');
    var items = [];
    fichaImagenesExistentes.forEach(function (url, idx) {
      items.push({ kind: 'url', src: url, idx: idx });
    });
    fichaNuevosArchivos.forEach(function (file, idx) {
      items.push({ kind: 'file', src: URL.createObjectURL(file), idx: idx });
    });

    function openFichaVisorAt(startIdx) {
      var prodId = document.getElementById('ficha-prod-id')?.value;
      var prod = (inventarioCache || []).find(function (x) { return String(x.id) === String(prodId); }) || {};
      abrirVisorProductoRapido({
        nombre: document.getElementById('ficha-nombre')?.value.trim() || prod.nombre || 'Producto',
        sku: document.getElementById('ficha-sku')?.value.trim() || prod.sku || '',
        stock_actual: prod.stock_actual,
        precio: parseFloat(document.getElementById('ficha-precio')?.value) || prod.precio || 0,
        precio_oferta: parseFloat(document.getElementById('ficha-oferta')?.value) || prod.precio_oferta || 0,
        imagenes: items.map(function (it) { return it.src; })
      }, startIdx);
    }

    if (headerImg) {
      headerImg.src = items[0] ? items[0].src : '/imagenes/Artesanitas/logo_artesanitas.peru.jpg';
      headerImg.onclick = function () { openFichaVisorAt(0); };
    }
    if (!grid) return;
    if (items.length === 0) {
      grid.innerHTML = '<span class="text-xs text-[#8C7A6B]">Sin imágenes cargadas. Haz clic en "Cambiar / Agregar Imágenes".</span>';
      return;
    }

    grid.innerHTML = items.map(function (item, pos) {
      var badge = pos === 0
        ? '<span class="absolute bottom-1 left-1 bg-[#4A3C31]/85 text-white text-[9px] font-bold px-1.5 py-0.5 rounded">Principal</span>'
        : '<button type="button" data-gal-kind="' + item.kind + '" data-gal-idx="' + item.idx + '" title="Hacer foto principal" class="btn-ficha-gal-main absolute bottom-1 left-1 bg-[#00355F]/85 hover:bg-[#00355F] text-white text-[9px] font-bold px-1.5 py-0.5 rounded cursor-pointer">★ Principal</button>';
      return '<div class="relative w-16 h-16 rounded-xl overflow-hidden border border-[#D5C9BD] bg-white shrink-0 group">' +
        '<img data-gal-zoom="' + pos + '" src="' + escapeHtml(item.src) + '" alt="Foto ' + (pos + 1) + '" title="Tocar para ampliar" class="w-full h-full object-cover cursor-zoom-in">' +
        badge +
        '<button type="button" data-gal-kind="' + item.kind + '" data-gal-idx="' + item.idx + '" title="Quitar imagen" class="btn-ficha-gal-remove absolute top-1 right-1 w-5 h-5 rounded-full bg-red-600/90 text-white text-[11px] font-bold flex items-center justify-center opacity-90 hover:bg-red-700 cursor-pointer">&times;</button>' +
        '</div>';
    }).join('');

    grid.querySelectorAll('img[data-gal-zoom]').forEach(function (img) {
      img.addEventListener('click', function () {
        openFichaVisorAt(parseInt(img.dataset.galZoom, 10) || 0);
      });
    });

    grid.querySelectorAll('.btn-ficha-gal-main').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var kind = btn.dataset.galKind;
        var idx = parseInt(btn.dataset.galIdx, 10);
        if (kind === 'url' && idx > 0) {
          var chosenUrl = fichaImagenesExistentes.splice(idx, 1)[0];
          fichaImagenesExistentes.unshift(chosenUrl);
        } else if (kind === 'file') {
          var chosenFile = fichaNuevosArchivos.splice(idx, 1)[0];
          fichaNuevosArchivos.unshift(chosenFile);
          // Para que el archivo nuevo quede en posición 0 en el backend, lo mostramos primero si no hay URLs o limpiamos si solo había 1
          if (fichaImagenesExistentes.length > 0) {
            fichaImagenesExistentes = [];
          }
        }
        renderFichaGaleria();
      });
    });

    grid.querySelectorAll('.btn-ficha-gal-remove').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var kind = btn.dataset.galKind;
        var idx = parseInt(btn.dataset.galIdx, 10);
        if (kind === 'url') fichaImagenesExistentes.splice(idx, 1);
        else if (kind === 'file') fichaNuevosArchivos.splice(idx, 1);
        renderFichaGaleria();
      });
    });
  }

  function poblarCamposFicha360(p, kardexList, resumen) {
    document.getElementById('ficha-prod-id').value = p.id;
    fichaImagenesExistentes = Array.isArray(p.imagenes)
      ? p.imagenes.filter(function (u) { return typeof u === 'string' && u.trim(); })
      : [];
    fichaNuevosArchivos = [];
    var fotoInp = document.getElementById('ficha-foto-input');
    if (fotoInp) fotoInp.value = '';
    renderFichaGaleria();

    document.getElementById('ficha-badge-sku').textContent = 'SKU: ' + (p.sku || '----');
    document.getElementById('ficha-badge-ean').textContent = 'EAN: ' + (p.ean || '-------------');
    document.getElementById('ficha-titulo-header').textContent = p.nombre || 'Producto';
    var linkPublico = document.getElementById('ficha-link-publico');
    if (linkPublico) {
      linkPublico.href = '/producto/' + encodeURIComponent(p.slug || '');
      linkPublico.textContent = '/producto/' + (p.slug || '');
    } else {
      var slugHeader = document.getElementById('ficha-slug-header');
      if (slugHeader) slugHeader.textContent = '/producto/' + (p.slug || '');
    }

    document.getElementById('ficha-nombre').value = p.nombre || '';
    document.getElementById('ficha-sku').value = p.sku || '';
    document.getElementById('ficha-ean').value = p.ean || '';
    document.getElementById('ficha-linea').value = p.linea || 'Vajilla Artesanal';
    document.getElementById('ficha-sublinea').value = p.sublinea || 'Tazas & Mugs';
    syncColeccionesDisponibles();
    var fichaColVal = (p.coleccion || 'Catálogo General').trim() || 'Catálogo General';
    var fichaColEl = document.getElementById('ficha-coleccion');
    if (fichaColEl) {
      if (!Array.from(fichaColEl.options).some(function (o) { return o.value === fichaColVal; })) {
        var optExtra = document.createElement('option');
        optExtra.value = fichaColVal;
        optExtra.textContent = fichaColVal;
        fichaColEl.appendChild(optExtra);
      }
      fichaColEl.value = fichaColVal;
      if (window.LpsErp && window.LpsErp.pimAi && window.LpsErp.pimAi.renderFichaColeccionPills) {
        window.LpsErp.pimAi.renderFichaColeccionPills(inventarioCache, fichaColVal);
      }
      if (!fichaColEl.dataset.boundPills) {
        fichaColEl.dataset.boundPills = '1';
        fichaColEl.addEventListener('change', function () {
          if (window.LpsErp && window.LpsErp.pimAi && window.LpsErp.pimAi.renderFichaColeccionPills) {
            window.LpsErp.pimAi.renderFichaColeccionPills(inventarioCache, fichaColEl.value);
          }
        });
      }
    }
    document.getElementById('ficha-ubicacion').value = p.ubicacion_almacen || 'Almacén Principal Trujillo';

    document.getElementById('ficha-dimensiones').value = p.tamano_dimensiones || '';
    document.getElementById('ficha-color').value = p.color || '';
    document.getElementById('ficha-caracteristicas').value = p.caracteristicas || '';
    document.getElementById('ficha-descripcion').value = p.descripcion || '';

    document.getElementById('ficha-costo').value = p.costo_artesano !== null && p.costo_artesano !== undefined ? Number(p.costo_artesano).toFixed(2) : '';
    document.getElementById('ficha-precio').value = Number(p.precio || 0).toFixed(2);
    document.getElementById('ficha-oferta').value = (p.precio_oferta && Number(p.precio_oferta) > 0) ? Number(p.precio_oferta).toFixed(2) : '';
    var stockMinEl = document.getElementById('ficha-stock-minimo');
    if (stockMinEl) stockMinEl.value = p.stock_minimo !== undefined && p.stock_minimo !== null ? Number(p.stock_minimo) : 1;
    var vssChk = document.getElementById('ficha-vender-sin-stock');
    var vssWrap = document.getElementById('ficha-fecha-entrega-wrap');
    var vssFecha = document.getElementById('ficha-fecha-entrega');
    var permiteVss = p.vender_sin_stock === true || p.politica_sin_stock === 'preventa';
    if (vssChk) vssChk.checked = permiteVss;
    if (vssFecha) vssFecha.value = p.fecha_entrega_estimada ? String(p.fecha_entrega_estimada).slice(0, 10) : '';
    if (vssWrap) {
      vssWrap.classList.toggle('hidden', !permiteVss);
      vssWrap.classList.toggle('flex', permiteVss);
    }
    document.getElementById('ficha-activo').value = p.activo !== false ? 'true' : 'false';

    calcularMargenFichaEnVivo();

    document.getElementById('ficha-kardex-stock').textContent = Number(p.stock_actual || 0) + ' und.';
    document.getElementById('ficha-kardex-entradas').textContent = (resumen && resumen.total_entradas !== undefined ? resumen.total_entradas : 0) + ' und.';
    document.getElementById('ficha-kardex-salidas').textContent = (resumen && resumen.total_salidas_venta !== undefined ? resumen.total_salidas_venta : 0) + ' und.';

    var tbody = document.getElementById('ficha-kardex-tbody');
    if (!tbody) return;
    if (!kardexList || kardexList.length === 0) {
      tbody.innerHTML = '<tr><td colspan="5" class="p-4 text-center text-[#8C7A6B]">Sin movimientos históricos registrados para este SKU.</td></tr>';
      return;
    }
    var labels = {
      matricula_inicial: 'Matrícula SKU/EAN',
      entrada_mercaderia: 'Entrada Mercadería',
      recepcion_artesano: 'Recepción Artesano',
      conteo_fisico: 'Conteo Físico',
      salida_venta: 'Salida por Venta',
      ajuste_merma: 'Ajuste / Merma',
      ajuste_ficha: 'Ajuste Ficha 360°'
    };
    tbody.innerHTML = kardexList.map(function (m) {
      var f = new Date(m.created_at).toLocaleString('es-PE', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
      var d = Number(m.delta || 0);
      var dStr = d > 0 ? '+' + d : String(d);
      var cls = d > 0 ? 'text-green-700 bg-green-50' : (d < 0 ? 'text-red-700 bg-red-50' : 'text-[#8C7A6B] bg-[#F1EDE7]');
      return '<tr>' +
        '<td class="p-2.5 text-[#8C7A6B] whitespace-nowrap">' + f + '</td>' +
        '<td class="p-2.5 font-semibold text-[#4A3C31]">' + escapeHtml(labels[m.tipo_movimiento] || m.tipo_movimiento) + '</td>' +
        '<td class="p-2.5 text-center font-mono">' + m.cantidad_anterior + ' <span class="px-1.5 py-0.5 rounded font-bold ' + cls + '">' + dStr + '</span> → <strong>' + m.cantidad_nueva + '</strong></td>' +
        '<td class="p-2.5 text-[#8C7A6B]">' + escapeHtml(m.ubicacion || 'Almacén Trujillo') + '</td>' +
        '<td class="p-2.5 text-[#4A3C31]">' + escapeHtml(m.motivo_referencia || '—') + '</td>' +
        '</tr>';
    }).join('');
  }

  async function abrirModalFichaProducto360(prodId) {
    var modal = document.getElementById('modal-ficha-producto');
    if (!modal || !prodId) return;

    var prodLocal = (inventarioCache || []).find(function (x) { return String(x.id) === String(prodId); });
    if (prodLocal) {
      poblarCamposFicha360(prodLocal, []);
    }
    modal.classList.remove('hidden');

    try {
      var res = await apiFetch('/inventario/producto/' + encodeURIComponent(prodId) + '/ficha');
      var data = await res.json();
      if (res.ok && data.success && data.producto) {
        poblarCamposFicha360(data.producto, data.kardex || [], data.resumen || {});
      }
    } catch (e) {
      console.warn('Error cargando ficha 360:', e);
    }
  }

  function initFichaProducto360() {
    var modal = document.getElementById('modal-ficha-producto');
    var btnCerrar = document.getElementById('btn-cerrar-ficha-producto');
    var form = document.getElementById('form-ficha-producto');
    var btnRegenSku = document.getElementById('btn-ficha-regenerar-sku');
    var btnEtiqueta = document.getElementById('btn-ficha-abrir-etiqueta');
    var btnAplicarMov = document.getElementById('btn-ficha-aplicar-mov');

    if (btnCerrar && modal) {
      btnCerrar.addEventListener('click', function () { modal.classList.add('hidden'); });
    }

    ['ficha-costo', 'ficha-precio', 'ficha-oferta'].forEach(function (id) {
      var el = document.getElementById(id);
      if (el) el.addEventListener('input', calcularMargenFichaEnVivo);
    });

    var fotoInpInit = document.getElementById('ficha-foto-input');
    if (fotoInpInit) {
      fotoInpInit.addEventListener('change', function () {
        var picked = Array.from(fotoInpInit.files || []);
        if (picked.length === 0) return;
        fichaImagenesExistentes = fichaImagenesExistentes.filter(function (u) { return !u.includes('logo_artesanitas.peru.jpg'); });
        var espacio = Math.max(0, 6 - (fichaImagenesExistentes.length + fichaNuevosArchivos.length));
        if (espacio === 0) {
          window.LpsModal.alert('Máximo 6 imágenes por producto. Elimina alguna para agregar otra.', 'warning');
          fotoInpInit.value = '';
          return;
        }
        fichaNuevosArchivos = fichaNuevosArchivos.concat(picked.slice(0, espacio));
        fotoInpInit.value = '';
        renderFichaGaleria();
      });
    }

    var btnIaDesc = document.getElementById('btn-ficha-ia-descripcion');
    if (btnIaDesc) {
      btnIaDesc.addEventListener('click', function () {
        var prodId = document.getElementById('ficha-prod-id')?.value || '';
        var hasSavedPhoto = fichaImagenesExistentes.some(function (u) { return !u.includes('logo_artesanitas.peru.jpg'); });
        solicitarDescripcionIa({
          file: fichaNuevosArchivos[0] || null,
          productoId: hasSavedPhoto ? prodId : '',
          nombre: document.getElementById('ficha-nombre')?.value.trim() || '',
          linea: document.getElementById('ficha-linea')?.value || '',
          sublinea: document.getElementById('ficha-sublinea')?.value.trim() || '',
          coleccion: document.getElementById('ficha-coleccion')?.value.trim() || '',
          btnEl: btnIaDesc,
          descEl: document.getElementById('ficha-descripcion'),
          colorEl: document.getElementById('ficha-color'),
          carEl: document.getElementById('ficha-caracteristicas')
        });
      });
    }

    var vssChkInit = document.getElementById('ficha-vender-sin-stock');
    var vssWrapInit = document.getElementById('ficha-fecha-entrega-wrap');
    var vssFechaInit = document.getElementById('ficha-fecha-entrega');
    if (vssChkInit && vssWrapInit) {
      vssChkInit.addEventListener('change', function () {
        var on = vssChkInit.checked;
        vssWrapInit.classList.toggle('hidden', !on);
        vssWrapInit.classList.toggle('flex', on);
        if (on && vssFechaInit && !vssFechaInit.value) vssFechaInit.focus();
      });
    }

    if (btnRegenSku) {
      btnRegenSku.addEventListener('click', async function () {
        var linea = document.getElementById('ficha-linea')?.value || 'Vajilla Artesanal';
        var sublinea = document.getElementById('ficha-sublinea')?.value || 'Tazas & Mugs';
        var res = await apiFetch('/inventario/generar-codigos', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ linea: linea, sublinea: sublinea })
        });
        var data = await res.json();
        if (data && data.success) {
          document.getElementById('ficha-sku').value = data.sku;
          if (!document.getElementById('ficha-ean').value) {
            document.getElementById('ficha-ean').value = data.ean;
          }
          document.getElementById('ficha-badge-sku').textContent = 'SKU: ' + data.sku;
        }
      });
    }

    if (btnEtiqueta) {
      btnEtiqueta.addEventListener('click', function () {
        var prodId = document.getElementById('ficha-prod-id')?.value;
        var prod = (inventarioCache || []).find(function (x) { return String(x.id) === String(prodId); });
        if (prod) abrirModalEtiquetaEan(prod);
      });
    }

    if (btnAplicarMov) {
      btnAplicarMov.addEventListener('click', async function () {
        var prodId = document.getElementById('ficha-prod-id')?.value;
        var tipo = document.getElementById('ficha-mov-tipo')?.value || 'entrada_mercaderia';
        var cant = parseInt(document.getElementById('ficha-mov-cant')?.value || '0', 10);
        var motivo = (document.getElementById('ficha-mov-motivo')?.value || '').trim();
        if (!prodId || Number.isNaN(cant) || cant < 0) {
          await window.LpsModal.alert('Ingresa una cantidad válida para el movimiento de almacén.', 'warning');
          return;
        }
        var origTxt = btnAplicarMov.textContent;
        btnAplicarMov.disabled = true;
        btnAplicarMov.textContent = '...';
        try {
          var res = await apiFetch('/inventario/movimiento', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              producto_id: prodId,
              tipo_movimiento: tipo,
              cantidad: cant,
              motivo_referencia: motivo || ('Movimiento rápido desde Ficha 360° (' + tipo + ')')
            })
          });
          var d = await res.json();
          if (res.ok && d.success) {
            var movMot = document.getElementById('ficha-mov-motivo');
            if (movMot) movMot.value = '';
            await loadInventario();
            await loadProductos();
            await abrirModalFichaProducto360(prodId);
          } else {
            await window.LpsModal.alert(d.message || 'No se pudo registrar el movimiento.', 'error');
          }
        } finally {
          btnAplicarMov.disabled = false;
          btnAplicarMov.textContent = origTxt;
        }
      });
    }

    if (form) {
      form.addEventListener('submit', async function (e) {
        e.preventDefault();
        var prodId = document.getElementById('ficha-prod-id')?.value;
        if (!prodId) return;
        var btnSave = document.getElementById('btn-ficha-guardar');
        var msgEl = document.getElementById('ficha-save-msg');
        var orig = btnSave.textContent;
        btnSave.disabled = true;
        btnSave.textContent = 'Guardando...';

        try {
          var fd = new FormData();
          fd.append('nombre', document.getElementById('ficha-nombre').value.trim());
          fd.append('sku', document.getElementById('ficha-sku').value.trim());
          fd.append('ean', document.getElementById('ficha-ean').value.trim());
          fd.append('linea', document.getElementById('ficha-linea').value);
          fd.append('sublinea', document.getElementById('ficha-sublinea').value.trim());
          fd.append('coleccion', document.getElementById('ficha-coleccion').value.trim());
          fd.append('ubicacion_almacen', document.getElementById('ficha-ubicacion').value.trim());
          fd.append('tamano_dimensiones', document.getElementById('ficha-dimensiones').value.trim());
          fd.append('color', document.getElementById('ficha-color').value.trim());
          fd.append('caracteristicas', document.getElementById('ficha-caracteristicas').value.trim());
          fd.append('descripcion', document.getElementById('ficha-descripcion').value.trim());
          fd.append('costo_artesano', document.getElementById('ficha-costo').value);
          fd.append('precio', document.getElementById('ficha-precio').value);
          fd.append('precio_oferta', document.getElementById('ficha-oferta').value);
          var stockMinInp = document.getElementById('ficha-stock-minimo');
          if (stockMinInp) fd.append('stock_minimo', stockMinInp.value || '1');
          var vssChkVal = Boolean(document.getElementById('ficha-vender-sin-stock')?.checked);
          var vssFechaVal = (document.getElementById('ficha-fecha-entrega')?.value || '').trim();
          if (vssChkVal && !vssFechaVal) {
            await window.LpsModal.alert('Por favor indica la fecha de entrega estimada cuando activas "Vender sin stock".', 'warning');
            document.getElementById('ficha-fecha-entrega')?.focus();
            btnSave.disabled = false;
            btnSave.textContent = orig;
            return;
          }
          fd.append('vender_sin_stock', vssChkVal ? 'true' : 'false');
          fd.append('fecha_entrega_estimada', vssChkVal ? vssFechaVal : '');
          fd.append('activo', document.getElementById('ficha-activo').value);

          fd.append('imagenes_existentes', JSON.stringify(fichaImagenesExistentes));
          for (var fIdx = 0; fIdx < fichaNuevosArchivos.length; fIdx++) {
            var optFile = await comprimirImagenWeb(fichaNuevosArchivos[fIdx]);
            fd.append('imagenes', optFile);
          }

          var res = await apiFetch('/productos/' + encodeURIComponent(prodId), {
            method: 'PATCH',
            body: fd
          });
          var data = await res.json().catch(function () { return {}; });
          if (res.ok && data.success) {
            if (msgEl) {
              msgEl.classList.remove('hidden');
              setTimeout(function () { msgEl.classList.add('hidden'); }, 2500);
            }
            window.LpsModal.toast('Ficha técnica e imágenes actualizadas.', 'success');
            document.getElementById('ficha-badge-sku').textContent = 'SKU: ' + (data.producto.sku || '');
            document.getElementById('ficha-badge-ean').textContent = 'EAN: ' + (data.producto.ean || '');
            fichaImagenesExistentes = Array.isArray(data.producto.imagenes) ? data.producto.imagenes.slice() : [];
            fichaNuevosArchivos = [];
            renderFichaGaleria();
            await loadInventario();
            await loadProductos();
          } else {
            await window.LpsModal.alert(data.message || 'Error al actualizar la ficha del producto (' + res.status + ').', 'error');
          }
        } catch (err) {
          console.error('Error guardando Ficha 360:', err);
          await window.LpsModal.alert((err && err.message) || 'Error inesperado al guardar la ficha técnica.', 'error');
        } finally {
          btnSave.disabled = false;
          btnSave.textContent = orig;
        }
      });
    }
  }

  // Lector de Código de Barras EAN-13 con Cámara (delegado a public/js/erp/wms-scanner.module.js)
  function initCamaraScannerWMS() {
    if (window.LpsErp && window.LpsErp.wmsScanner) {
      window.LpsErp.wmsScanner.initCamaraScannerWMS();
    }
  }

  // ============================================================================
  // Modal Packing Slip / Guía de Despacho & Embalaje Artesanitas (Shopify WMS)
  // ============================================================================
  function initGuiaDespachoLogic() {
    var modal = document.getElementById('modal-guia-despacho');
    var btnCerrar = document.getElementById('btn-cerrar-guia-despacho');
    var btnPrint = document.getElementById('btn-imprimir-guia-doc');

    if (!modal) return;

    btnCerrar && btnCerrar.addEventListener('click', function () {
      modal.classList.add('hidden');
    });

    btnPrint && btnPrint.addEventListener('click', function () {
      var printable = document.getElementById('guia-despacho-printable');
      if (!printable) return;
      var printWin = window.open('', '_blank', 'width=800,height=900');
      printWin.document.write('<html><head><title>Packing Slip Artesanitas</title>');
      printWin.document.write('<style>');
      printWin.document.write('body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; padding: 24px; color: #4A3C31; }');
      printWin.document.write('table { width: 100%; border-collapse: collapse; margin-top: 12px; }');
      printWin.document.write('th, td { border: 1px solid #D5C9BD; padding: 8px; text-align: left; font-size: 12px; }');
      printWin.document.write('th { background-color: #F1EDE7; font-weight: bold; }');
      printWin.document.write('.text-right { text-align: right; }');
      printWin.document.write('.font-mono { font-family: monospace; }');
      printWin.document.write('@media print { body { padding: 0; } }');
      printWin.document.write('</style></head><body>');
      printWin.document.write(printable.innerHTML);
      printWin.document.write('</body></html>');
      printWin.document.close();
      printWin.focus();
      setTimeout(function () {
        printWin.print();
        printWin.close();
      }, 350);
    });
  }

  function abrirPackingSlipPedido(pedidoId) {
    var p = (pedidosCache || []).find(function (item) { return String(item.id) === String(pedidoId); });
    if (!p) return;

    var modal = document.getElementById('modal-guia-despacho');
    if (!modal) return;

    document.getElementById('guia-codigo-pedido').textContent = p.codigo_pedido || ('ART-' + p.id);
    document.getElementById('guia-fecha-emision').textContent = 'Emisión: ' + new Date().toLocaleDateString('es-PE', { day: '2-digit', month: 'short', year: 'numeric' });
    document.getElementById('guia-destinatario-nombre').textContent = p.nombre || '--';
    document.getElementById('guia-destinatario-dni').textContent = 'DNI: ' + (p.dni || 'No registrado');
    document.getElementById('guia-destinatario-tel').textContent = 'WhatsApp: ' + (p.whatsapp || p.telefono || '--');
    document.getElementById('guia-courier-empresa').textContent = 'Courier: ' + (p.empresa_envio || 'Shalom (Agencia)');
    document.getElementById('guia-courier-ciudad').textContent = 'Ciudad Destino: ' + (p.ciudad_destino || (p.tipo_entrega === 'provincia' ? (p.sede_shalom || 'Por definir') : 'Recojo en Taller Trujillo'));
    document.getElementById('guia-courier-nro-guia').textContent = 'N° Guía: ' + (p.guia_envio || 'Pendiente de emisión');

    var tbody = document.getElementById('guia-items-tbody');
    tbody.innerHTML = '';

    var items = [];
    try {
      if (p.items) {
        items = typeof p.items === 'string' ? JSON.parse(p.items) : p.items;
      } else if (p.items_json) {
        items = typeof p.items_json === 'string' ? JSON.parse(p.items_json) : p.items_json;
      }
    } catch (e) {}

    if (!items || items.length === 0) {
      items = [{
        nombre: p.producto_nombre || 'Pieza Artesanal',
        cantidad: Number(p.cantidad || 1),
        sku: '1001',
        ean: '7752601000018'
      }];
    }

    items.forEach(function (item) {
      var tr = document.createElement('tr');
      tr.innerHTML = '<td class="p-2 font-medium">' + escapeHtml(item.nombre || item.producto_nombre || 'Pieza Artesanal') + '</td>' +
        '<td class="p-2 font-mono text-[11px] text-[#8C7A6B]">' + escapeHtml(item.sku || '1001') + ' / ' + escapeHtml(item.ean || '775...') + '</td>' +
        '<td class="p-2 font-bold text-center">' + (item.cantidad || 1) + ' und.</td>' +
        '<td class="p-2 text-right font-mono font-bold text-[#007A78]">[ ✓ OK ]</td>';
      tbody.appendChild(tr);
    });

    modal.classList.remove('hidden');
  }

  function actualizarDiferenciaConteoModal() {
    var sisEl = document.getElementById('cf-stock-sistema');
    var fisEl = document.getElementById('cf-stock-fisico');
    var diffEl = document.getElementById('cf-diferencia-badge');
    var lblBtn = document.getElementById('cf-confirmar-label');
    if (!sisEl || !fisEl) return;

    var sistema = parseInt(sisEl.textContent || '0', 10) || 0;
    var fisicaRaw = parseInt(fisEl.value || '0', 10);
    var fisica = Number.isNaN(fisicaRaw) ? 0 : Math.max(0, fisicaRaw);
    var delta = fisica - sistema;

    if (diffEl) {
      if (delta > 0) {
        diffEl.className = 'font-extrabold px-3 py-1 rounded-full bg-green-100 text-green-800 border border-green-200';
        diffEl.textContent = '+' + delta + ' und. (Sobrante / Ingreso)';
      } else if (delta < 0) {
        diffEl.className = 'font-extrabold px-3 py-1 rounded-full bg-red-100 text-red-700 border border-red-200';
        diffEl.textContent = delta + ' und. (Faltante / Merma)';
      } else {
        diffEl.className = 'font-extrabold px-3 py-1 rounded-full bg-[#F1EDE7] text-[#4A3C31]';
        diffEl.textContent = '0 und. (Sin diferencia)';
      }
    }
    if (lblBtn) {
      lblBtn.textContent = 'Confirmar Conteo (Establecer en ' + fisica + ' und.)';
    }
  }

  function abrirModalConteoFisico(prodId, cantidadPropuesta) {
    var prod = (inventarioCache || []).find(function (x) { return String(x.id) === String(prodId); });
    var modal = document.getElementById('modal-conteo-fisico');
    if (!prod || !modal) return;

    var stockSis = Math.max(0, Number(prod.stock_actual || 0));
    var stockFis = (cantidadPropuesta !== undefined && !Number.isNaN(Number(cantidadPropuesta)))
      ? Math.max(0, Number(cantidadPropuesta))
      : stockSis;
    var foto = (Array.isArray(prod.imagenes) && prod.imagenes[0]) || '/imagenes/Artesanitas/logo_artesanitas.peru.jpg';

    document.getElementById('cf-prod-id').value = String(prod.id);
    document.getElementById('cf-img').src = foto;
    document.getElementById('cf-nombre').textContent = String(prod.nombre || 'Producto');
    document.getElementById('cf-sku').textContent = 'SKU: ' + (prod.sku || '----');
    document.getElementById('cf-ubicacion').textContent = prod.ubicacion_almacen || 'Almacén Principal Trujillo';
    document.getElementById('cf-stock-sistema').textContent = String(stockSis);

    var fisEl = document.getElementById('cf-stock-fisico');
    if (fisEl) fisEl.value = String(stockFis);
    var motEl = document.getElementById('cf-motivo');
    if (motEl) motEl.value = '';

    actualizarDiferenciaConteoModal();
    modal.classList.remove('hidden');
    if (fisEl) {
      fisEl.focus();
      fisEl.select();
    }
  }

  function initModalConteoFisico() {
    var modal = document.getElementById('modal-conteo-fisico');
    var form = document.getElementById('form-conteo-fisico');
    var btnCerrar = document.getElementById('btn-cf-cerrar');
    var btnCancelar = document.getElementById('btn-cf-cancelar');
    var fisEl = document.getElementById('cf-stock-fisico');
    var btnMenos = document.getElementById('cf-btn-menos');
    var btnMas = document.getElementById('cf-btn-mas');
    var motEl = document.getElementById('cf-motivo');

    function cerrar() {
      if (modal) modal.classList.add('hidden');
    }

    if (btnCerrar) btnCerrar.addEventListener('click', cerrar);
    if (btnCancelar) btnCancelar.addEventListener('click', cerrar);
    if (modal) {
      modal.addEventListener('click', function (e) {
        if (e.target === modal || e.target === modal.firstElementChild) cerrar();
      });
    }
    if (fisEl) fisEl.addEventListener('input', actualizarDiferenciaConteoModal);
    if (btnMenos && fisEl) {
      btnMenos.addEventListener('click', function () {
        var cur = parseInt(fisEl.value || '0', 10) || 0;
        fisEl.value = String(Math.max(0, cur - 1));
        actualizarDiferenciaConteoModal();
      });
    }
    if (btnMas && fisEl) {
      btnMas.addEventListener('click', function () {
        var cur = parseInt(fisEl.value || '0', 10) || 0;
        fisEl.value = String(Math.max(0, cur + 1));
        actualizarDiferenciaConteoModal();
      });
    }
    document.querySelectorAll('.cf-motivo-chip').forEach(function (chip) {
      chip.addEventListener('click', function () {
        if (motEl) motEl.value = chip.getAttribute('data-cf-motivo') || '';
      });
    });

    if (form) {
      form.addEventListener('submit', async function (e) {
        e.preventDefault();
        var prodId = document.getElementById('cf-prod-id')?.value;
        var sistema = parseInt(document.getElementById('cf-stock-sistema')?.textContent || '0', 10) || 0;
        var fisicaRaw = parseInt(fisEl?.value || '0', 10);
        if (!prodId || Number.isNaN(fisicaRaw) || fisicaRaw < 0) {
          await window.LpsModal.alert('Ingresa una cantidad física válida (0 o mayor).', 'warning');
          return;
        }
        var fisica = Math.max(0, fisicaRaw);
        var prodNom = document.getElementById('cf-nombre')?.textContent || 'Producto';
        var motivo = (motEl?.value || '').trim() || ('Conteo físico en panel (' + sistema + ' → ' + fisica + ')');
        var btnConfirm = document.getElementById('btn-cf-confirmar');
        if (btnConfirm) btnConfirm.disabled = true;

        try {
          var res = await apiFetch('/inventario/movimiento', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              producto_id: prodId,
              tipo_movimiento: 'conteo_fisico',
              cantidad: fisica,
              motivo_referencia: motivo
            })
          });
          var data = await res.json().catch(function () { return {}; });
          if (!res.ok || !data.success) {
            await window.LpsModal.alert(data.message || 'No se pudo actualizar el conteo físico.', 'error');
            return;
          }
          lastUpdatedInvProdId = prodId;
          cerrar();
          await loadInventario();
          await loadProductos();
          window.LpsModal.toast('Stock de "' + prodNom + '" actualizado: ' + sistema + ' → ' + fisica + ' und.', 'success');
          var rowEl = document.querySelector('#inventario-tbody tr[data-inv-row-id="' + prodId + '"]');
          if (rowEl && typeof rowEl.scrollIntoView === 'function') {
            rowEl.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
          }
          setTimeout(function () {
            if (String(lastUpdatedInvProdId) === String(prodId)) {
              lastUpdatedInvProdId = null;
              var curRow = document.querySelector('#inventario-tbody tr[data-inv-row-id="' + prodId + '"]');
              if (curRow) curRow.classList.remove('bg-emerald-50/90', 'ring-1', 'ring-inset', 'ring-[#007A78]/35');
            }
          }, 2800);
        } catch {
          await window.LpsModal.alert('Error de conexión al guardar el conteo físico.', 'error');
        } finally {
          if (btnConfirm) btnConfirm.disabled = false;
        }
      });
    }
  }

  async function eliminarProductoDefinitivo(prodId) {
    var prod = (inventarioCache || []).find(function (x) { return String(x.id) === String(prodId); });
    if (!prod) return;

    var nom = String(prod.nombre || 'Producto');
    var sku = String(prod.sku || '----');
    var stock = Number(prod.stock_actual || 0);

    var paso1 = await window.LpsModal.confirm(
      '¿Seguro que deseas eliminar "' + nom + '" (SKU ' + sku + ', Stock actual: ' + stock + ' und.)?\n\n' +
      'El sistema verificará primero si tiene pedidos registrados. Si tiene pedidos, no se eliminará y deberás ocultarlo en Ficha 360°.',
      {
        title: 'Aviso 1/2 · Eliminar producto',
        confirmText: 'Continuar',
        cancelText: 'Cancelar',
        danger: true
      }
    );
    if (!paso1) return;

    var confirmWord = await window.LpsModal.prompt({
      title: 'Aviso 2/2 · Confirmación definitiva',
      message: 'Esta acción eliminará "' + nom + '" de forma permanente del catálogo, fotos y Kardex.\n\nEscribe ELIMINAR para confirmar:',
      placeholder: 'Escribe ELIMINAR',
      confirmText: 'Eliminar Definitivamente',
      cancelText: 'Cancelar',
      maxLength: 20
    });
    if (String(confirmWord || '').trim().toUpperCase() !== 'ELIMINAR') {
      if (confirmWord !== null) {
        window.LpsModal.toast('Eliminación cancelada: debes escribir ELIMINAR exactamente.', 'warning');
      }
      return;
    }

    try {
      var res = await apiFetch('/productos/' + encodeURIComponent(prodId), { method: 'DELETE' });
      var data = await res.json().catch(function () { return {}; });
      if (!res.ok || !data.success) {
        await window.LpsModal.alert(
          data.message || 'No se pudo eliminar el producto.',
          res.status === 409 ? 'warning' : 'error'
        );
        return;
      }
      window.LpsModal.toast('Producto "' + nom + '" eliminado definitivamente.', 'success');
      await loadInventario();
      await loadProductos();
    } catch {
      await window.LpsModal.alert('Error de conexión al intentar eliminar el producto.', 'error');
    }
  }

  function actualizarPreviewAbonoNotas() {
    var totalEl = document.getElementById('an-total');
    var abonadoEl = document.getElementById('an-abonado');
    var extraEl = document.getElementById('an-monto-extra');
    var sumarChk = document.getElementById('an-sumar-total');
    var prevEl = document.getElementById('an-preview-calculo');
    if (!totalEl || !abonadoEl || !prevEl) return;

    var totalNum = parseFloat(String(totalEl.dataset.val || '0')) || 0;
    var abonadoNum = parseFloat(String(abonadoEl.dataset.val || '0')) || 0;
    var extraNum = Math.max(0, parseFloat(extraEl?.value || '0') || 0);
    var sumar = !sumarChk || sumarChk.checked;
    var nuevoAbonado = sumar ? (abonadoNum + extraNum) : abonadoNum;
    var nuevoSaldo = Math.max(0, totalNum - nuevoAbonado);

    prevEl.innerHTML = 'Nuevo total abonado: <strong class="text-[#008f6b]">S/ ' + nuevoAbonado.toFixed(2) +
      '</strong> · Nuevo saldo: <strong class="' + (nuevoSaldo <= 0.01 ? 'text-[#008f6b]' : 'text-[#B87352]') + '">S/ ' + nuevoSaldo.toFixed(2) + '</strong>' +
      (nuevoSaldo <= 0.01 && totalNum > 0 ? ' <span class="ml-1 font-bold text-emerald-800">(Pagado 100%)</span>' : '');
  }

  async function cargarHistorialPagosModal(p) {
    var box = document.getElementById('an-pagos-historial');
    if (!box || !p) return;

    var pago1Monto = Number(p.monto_reserva || (Number(p.monto_pagado || 0) > 0 ? p.monto_pagado : 0));
    var htmlPago1 = '<div class="flex items-center justify-between gap-2 bg-[#F9F6F0] px-3 py-2 rounded-xl border border-[#EBE5DE]">' +
      '<div class="min-w-0">' +
      '<span class="font-bold text-[#4A3C31] block">1° Pago · Reserva Inicial</span>' +
      '<span class="text-[11px] text-[#8C7A6B]">S/ ' + pago1Monto.toFixed(2) + ' · ' + escapeHtml(p.metodo_pago || 'Plin / Yape') +
      (p.voucher_nro_operacion ? ' · Op #' + escapeHtml(p.voucher_nro_operacion) : '') + '</span>' +
      '</div>' +
      (p.tiene_comprobante
        ? '<button type="button" data-ver-pago1="' + p.id + '" class="btn-an-ver-pago1 shrink-0 text-[11px] font-bold text-[#007A78] bg-[#007A78]/10 hover:bg-[#007A78]/20 px-2.5 py-1 rounded-lg cursor-pointer">Ver Voucher</button>'
        : '<span class="text-[10px] text-[#8C7A6B] shrink-0">Sin captura</span>') +
      '</div>';

    box.innerHTML = htmlPago1 + '<div class="text-[11px] text-[#8C7A6B] px-1">Cargando pagos adicionales...</div>';

    try {
      var res = await apiFetch('/pedidos/' + encodeURIComponent(p.id) + '/pagos');
      var data = await res.json().catch(function () { return {}; });
      var extras = (res.ok && data.success && Array.isArray(data.pagos)) ? data.pagos : [];

      var extrasHtml = extras.map(function (pg) {
        var fechaStr = pg.created_at ? new Date(pg.created_at).toLocaleDateString('es-PE', { day: '2-digit', month: 'short' }) : '';
        return '<div class="flex items-center justify-between gap-2 bg-white px-3 py-2 rounded-xl border border-[#EBE5DE]">' +
          '<div class="min-w-0">' +
          '<span class="font-bold text-[#4A3C31] block">' + escapeHtml(pg.etiqueta || ('Pago #' + pg.numero_pago)) +
          (fechaStr ? ' <span class="text-[10px] font-normal text-[#8C7A6B]">(' + escapeHtml(fechaStr) + ')</span>' : '') + '</span>' +
          '<span class="text-[11px] text-[#008f6b] font-semibold">S/ ' + Number(pg.monto || 0).toFixed(2) +
          ' <span class="text-[#8C7A6B] font-normal">· ' + escapeHtml(pg.metodo_pago || 'Yape / Plin') + '</span></span>' +
          '</div>' +
          '<div class="flex items-center gap-1.5 shrink-0">' +
          (pg.tiene_comprobante
            ? '<button type="button" data-ver-pago-extra="' + pg.id + '" data-pago-label="' + escapeHtml(pg.etiqueta || 'Comprobante') + '" class="btn-an-ver-pago-extra text-[11px] font-bold text-[#007A78] bg-[#007A78]/10 hover:bg-[#007A78]/20 px-2.5 py-1 rounded-lg cursor-pointer">Ver Voucher</button>'
            : '<span class="text-[10px] text-[#8C7A6B]">Sin captura</span>') +
          '<button type="button" data-del-pago-extra="' + pg.id + '" class="btn-an-del-pago-extra text-[10px] font-bold text-[#8C7A6B] hover:text-red-600 px-1.5 py-1 cursor-pointer" title="Eliminar registro">×</button>' +
          '</div>' +
          '</div>';
      }).join('');

      box.innerHTML = htmlPago1 + (extrasHtml || '<div class="text-[11px] text-[#8C7A6B] px-1">Aún no se han cargado comprobantes de 2° o 3° pago.</div>');

      var btnP1 = box.querySelector('.btn-an-ver-pago1');
      if (btnP1) {
        btnP1.addEventListener('click', function () {
          abrirModalVisorVoucher(p.id);
        });
      }
      box.querySelectorAll('.btn-an-ver-pago-extra').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var pgId = btn.getAttribute('data-ver-pago-extra');
          var lbl = btn.getAttribute('data-pago-label') || 'Comprobante';
          abrirModalVisorVoucherUrl(
            '/pedidos/' + encodeURIComponent(p.id) + '/pagos/' + encodeURIComponent(pgId) + '/comprobante',
            lbl + ' · ' + (p.codigo_pedido || ('DAP-' + p.id)),
            p.nombre || 'Cliente'
          );
        });
      });
      box.querySelectorAll('.btn-an-del-pago-extra').forEach(function (btn) {
        btn.addEventListener('click', async function () {
          var pgId = btn.getAttribute('data-del-pago-extra');
          var ok = await window.LpsModal.confirm('¿Quitar este registro del historial de pagos? (El total abonado se ajusta manualmente si es necesario).', { title: 'Quitar registro', confirmText: 'Quitar', danger: true });
          if (!ok) return;
          var delRes = await apiFetch('/pedidos/' + encodeURIComponent(p.id) + '/pagos/' + encodeURIComponent(pgId), { method: 'DELETE' });
          if (delRes.ok) {
            cargarHistorialPagosModal(p);
            loadPedidos();
          }
        });
      });

      var numSel = document.getElementById('an-numero-pago');
      if (numSel) {
        var tienePago2 = extras.some(function (pg) { return Number(pg.numero_pago) === 2; }) ||
          Number(p.monto_pagado || 0) > (Number(p.monto_reserva || 30) + 1);
        numSel.value = tienePago2 ? '3' : '2';
      }
    } catch {
      box.innerHTML = htmlPago1;
    }
  }

  function abrirModalAbonoNotas(pedidoId) {
    var p = (pedidosCache || []).find(function (item) { return String(item.id) === String(pedidoId); });
    var modal = document.getElementById('modal-abono-notas');
    if (!p || !modal) return;

    var total = Number(p.producto_precio || 0);
    var abonado = Number(p.monto_pagado || 0);
    var saldo = Math.max(0, total - abonado);

    document.getElementById('an-prod-id').value = String(p.id);
    document.getElementById('an-codigo').textContent = p.codigo_pedido || ('DAP-' + p.id);
    document.getElementById('an-cliente').textContent = p.nombre || 'Cliente';

    var totalEl = document.getElementById('an-total');
    var abonadoEl = document.getElementById('an-abonado');
    var saldoEl = document.getElementById('an-saldo');
    totalEl.dataset.val = String(total);
    totalEl.textContent = 'S/ ' + total.toFixed(2);
    abonadoEl.dataset.val = String(abonado);
    abonadoEl.textContent = 'S/ ' + abonado.toFixed(2);
    saldoEl.dataset.val = String(saldo);
    saldoEl.textContent = 'S/ ' + saldo.toFixed(2);

    var extraEl = document.getElementById('an-monto-extra');
    if (extraEl) extraEl.value = '';
    var notasEl = document.getElementById('an-notas');
    if (notasEl) notasEl.value = p.notas || '';
    var fileEl = document.getElementById('an-comprobante');
    if (fileEl) fileEl.value = '';
    var fileLbl = document.getElementById('an-file-label');
    if (fileLbl) fileLbl.textContent = 'Adjuntar captura de comprobante (2° o 3° pago)';
    var sumarChk = document.getElementById('an-sumar-total');
    if (sumarChk) sumarChk.checked = true;
    var btnSal = document.getElementById('btn-an-llenar-saldo');
    if (btnSal) btnSal.classList.toggle('hidden', saldo <= 0.01);

    actualizarPreviewAbonoNotas();
    modal.classList.remove('hidden');
    cargarHistorialPagosModal(p);
  }

  function initModalAbonoNotas() {
    var modal = document.getElementById('modal-abono-notas');
    var form = document.getElementById('form-abono-notas');
    var btnCerrar = document.getElementById('btn-an-cerrar');
    var btnCancelar = document.getElementById('btn-an-cancelar');
    var extraEl = document.getElementById('an-monto-extra');
    var sumarChk = document.getElementById('an-sumar-total');
    var fileEl = document.getElementById('an-comprobante');
    var fileLbl = document.getElementById('an-file-label');
    var btnLlenarSaldo = document.getElementById('btn-an-llenar-saldo');

    function cerrar() {
      if (modal) modal.classList.add('hidden');
    }

    if (btnCerrar) btnCerrar.addEventListener('click', cerrar);
    if (btnCancelar) btnCancelar.addEventListener('click', cerrar);
    if (modal) {
      modal.addEventListener('click', function (e) {
        if (e.target === modal || e.target === modal.firstElementChild) cerrar();
      });
    }
    if (extraEl) extraEl.addEventListener('input', actualizarPreviewAbonoNotas);
    if (sumarChk) sumarChk.addEventListener('change', actualizarPreviewAbonoNotas);
    if (fileEl) {
      fileEl.addEventListener('change', function () {
        var f = fileEl.files && fileEl.files[0];
        if (fileLbl) {
          fileLbl.textContent = f ? ('✓ ' + f.name) : 'Adjuntar captura de comprobante (2° o 3° pago)';
        }
      });
    }
    if (btnLlenarSaldo) {
      btnLlenarSaldo.addEventListener('click', async function () {
        var saldoVal = parseFloat(document.getElementById('an-saldo')?.dataset.val || '0') || 0;
        if (saldoVal <= 0.01) return;

        var c1 = await window.LpsModal.confirm(
          '¿Deseas preparar el 3° Pago Final para completar el saldo pendiente de S/ ' + saldoVal.toFixed(2) + '?',
          {
            title: 'Aviso 1/2 · Completar saldo pendiente',
            confirmText: 'Continuar',
            cancelText: 'Cancelar'
          }
        );
        if (!c1) return;

        var c2 = await window.LpsModal.confirm(
          'Confirmación final: se cargará S/ ' + saldoVal.toFixed(2) + ' como 3° Pago Final (marcado para sumar al total).\n\nLuego adjunta la captura (si aplica) y presiona "Guardar Pago / Notas".',
          {
            title: 'Aviso 2/2 · Confirmar 3° Pago Final',
            confirmText: 'Sí, preparar 3° Pago Final',
            cancelText: 'Cancelar',
            danger: true
          }
        );
        if (!c2) return;

        var numSel = document.getElementById('an-numero-pago');
        if (numSel) numSel.value = '3';
        if (extraEl) extraEl.value = saldoVal.toFixed(2);
        if (sumarChk) sumarChk.checked = true;
        actualizarPreviewAbonoNotas();
        if (window.LpsModal && window.LpsModal.toast) {
          window.LpsModal.toast('Monto de 3° Pago Final preparado. Revisa y presiona Guardar.', 'info');
        }
      });
    }

    if (form) {
      form.addEventListener('submit', async function (e) {
        e.preventDefault();
        var pedId = document.getElementById('an-prod-id')?.value;
        if (!pedId) return;

        var numeroPago = document.getElementById('an-numero-pago')?.value || '2';
        var etiqueta = numeroPago === '3' ? '3° Pago Final' : '2° Pago (Abono)';
        var extraNum = Math.max(0, parseFloat(extraEl?.value || '0') || 0);
        var metodo = document.getElementById('an-metodo')?.value || 'Yape / Plin';
        var notasText = (document.getElementById('an-notas')?.value || '').trim();
        var sumar = !sumarChk || sumarChk.checked;
        var archivo = fileEl && fileEl.files ? fileEl.files[0] : null;

        var btnSave = document.getElementById('btn-an-guardar');
        if (btnSave) btnSave.disabled = true;

        try {
          var res;
          var data;
          if (extraNum > 0 || archivo) {
            var fd = new FormData();
            fd.append('numero_pago', numeroPago);
            fd.append('etiqueta', etiqueta);
            fd.append('monto', String(extraNum));
            fd.append('metodo_pago', metodo);
            fd.append('sumar_al_total', sumar ? 'true' : 'false');
            fd.append('notas_pedido', notasText);
            if (archivo) {
              var optImg = typeof comprimirImagenWeb === 'function' ? await comprimirImagenWeb(archivo) : archivo;
              fd.append('comprobante', optImg);
            }
            res = await apiFetch('/pedidos/' + encodeURIComponent(pedId) + '/pagos', {
              method: 'POST',
              body: fd
            });
            data = await res.json().catch(function () { return {}; });
          } else {
            res = await apiFetch('/pedidos/' + encodeURIComponent(pedId), {
              method: 'PATCH',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ notas: notasText })
            });
            data = await res.json().catch(function () { return {}; });
          }

          if (!res.ok || !data.success) {
            await window.LpsModal.alert(data.message || 'No se pudo guardar el pago o las notas.', 'error');
            return;
          }
          cerrar();
          window.LpsModal.toast(
            (extraNum > 0 || archivo)
              ? (etiqueta + ' registrado correctamente.')
              : 'Notas del pedido actualizadas.',
            'success'
          );
          await loadPedidos();
          loadBiResumen();
        } catch {
          await window.LpsModal.alert('Error de conexión al guardar pago/notas.', 'error');
        } finally {
          if (btnSave) btnSave.disabled = false;
        }
      });
    }
  }

  function renderOverviewDashboard() {
    const validos = pedidosCache.filter(p => String(p.estado_pedido || '').toLowerCase() !== 'cancelado');
    const porEntregar = pedidosCache.filter(p => !esPedidoArchivado(p));
    const despachadas = pedidosCache.filter(p => esPedidoArchivado(p)).length;

    const elPorEntregar = document.getElementById('ov-kpi-por-entregar');
    if (elPorEntregar) elPorEntregar.textContent = `${porEntregar.length} órdenes`;
    const elPorEntregarSub = document.getElementById('ov-kpi-por-entregar-sub');
    if (elPorEntregarSub) elPorEntregarSub.textContent = `${validos.length} totales · ${despachadas} despachadas`;

    const agotados = inventarioCache.filter(p => Number(p.stock_actual || 0) <= 0).length;
    const bajoMin = inventarioCache.filter(p => Number(p.stock_actual || 0) > 0 && Number(p.stock_actual || 0) <= Number(p.stock_minimo || 1)).length;
    const totalAlertasWms = agotados + bajoMin;
    const elStockAlert = document.getElementById('ov-kpi-stock-alertas');
    if (elStockAlert) elStockAlert.textContent = `${totalAlertasWms} SKUs`;
    const elStockSub = document.getElementById('ov-kpi-stock-sub');
    if (elStockSub) elStockSub.textContent = `${agotados} agotados · ${bajoMin} bajo mínimo`;

    const iaValidados = validos.filter(p => p.voucher_verificacion_ia === 'verificado').length;
    const iaPendientes = validos.filter(p => !p.voucher_verificacion_ia || p.voucher_verificacion_ia === 'pendiente').length;
    const iaAlertas = validos.filter(p => p.voucher_verificacion_ia === 'duplicado' || p.voucher_verificacion_ia === 'monto_difiere').length;
    const iaTotal = iaValidados + iaPendientes + iaAlertas;
    const iaPct = iaTotal > 0 ? Math.round((iaValidados / iaTotal) * 100) : 100;
    const elIaPct = document.getElementById('ov-kpi-ia-pct');
    if (elIaPct) elIaPct.textContent = `${iaPct}% OK`;
    const elIaSub = document.getElementById('ov-kpi-ia-sub');
    if (elIaSub) elIaSub.textContent = `${iaValidados} validados · ${iaPendientes + iaAlertas} por revisar`;

    const recaudado = validos.reduce((acc, p) => acc + Number(p.monto_pagado || 0), 0);
    const biPctTxt = document.getElementById('bi-kpi-margen-pct')?.textContent || '—';
    const elVentas = document.getElementById('ov-kpi-ventas');
    if (elVentas) elVentas.textContent = `S/ ${recaudado.toFixed(0)}`;
    const elRentSub = document.getElementById('ov-kpi-rentabilidad-sub');
    if (elRentSub) elRentSub.textContent = `Margen ${biPctTxt} · ${artesanosAdminCache.length} talleres`;

    const bOms = document.getElementById('ov-mod-oms-badge');
    if (bOms) bOms.textContent = `${porEntregar.length} activas`;
    const bWms = document.getElementById('ov-mod-wms-badge');
    if (bWms) bWms.textContent = `${totalAlertasWms} alertas`;
    const bPim = document.getElementById('ov-mod-pim-badge');
    if (bPim) bPim.textContent = `${inventarioCache.length} SKUs`;
    const bBi = document.getElementById('ov-mod-bi-badge');
    if (bBi) bBi.textContent = biPctTxt;
    const bTal = document.getElementById('ov-mod-talleres-badge');
    if (bTal) bTal.textContent = `${artesanosAdminCache.filter(a => a.activo !== false).length} activos`;
    const bIns = document.getElementById('ov-mod-inscripciones-sub');
    if (bIns) bIns.textContent = `${registrosCache.length} inscritos registrados`;
    const recBadgeVal = document.getElementById('badge-reclamaciones-count')?.textContent || '0';
    const bRecSub = document.getElementById('ov-mod-reclamaciones-sub');
    if (bRecSub) bRecSub.textContent = `${recBadgeVal} casos pendientes`;
    const bRecBadge = document.getElementById('ov-mod-reclamaciones-badge');
    if (bRecBadge) bRecBadge.textContent = recBadgeVal;

    const actIa = document.getElementById('ov-action-pendientes-ia');
    if (actIa) actIa.textContent = String(iaPendientes);

    const feedEl = document.getElementById('ov-actividad-lista');
    if (feedEl) {
      const rows = [];
      porEntregar.slice(0, 2).forEach(p => {
        const cod = p.codigo_pedido || ('DAP-' + p.id);
        const fecha = new Date(p.created_at).toLocaleDateString('es-PE', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
        const itemTxt = (p.items && p.items[0]) ? `${p.items[0].cantidad || 1}x ${p.items[0].nombre}` : (p.producto_nombre || 'Pieza');
        const destTxt = p.tipo_entrega === 'recojo_local' ? 'Taller Trujillo' : (p.sede_shalom || 'Agencia Shalom');
        const badge = getEstadoBadgeMinimal(p.estado_pedido);
        rows.push(`
          <div class="px-lg py-md flex items-center justify-between gap-md hover:bg-light-surface-container-low transition-colors cursor-pointer" data-ov-go="pedidos">
            <div class="flex flex-col gap-xs min-w-0">
              <div class="flex items-center gap-sm">
                <span class="font-mono text-mono-md text-light-primary">${escapeHtml(cod)}</span>
                <span class="font-body text-body-sm text-light-on-surface-variant tabular-nums">${fecha}</span>
              </div>
              <span class="font-title text-title-sm text-light-on-surface truncate">${escapeHtml(p.nombre)}</span>
              <span class="font-body text-body-sm text-light-on-surface-variant truncate">${escapeHtml(itemTxt)} · ${escapeHtml(destTxt)}</span>
            </div>
            <div class="flex flex-col items-end gap-xs shrink-0">
              <span class="px-sm py-0.5 rounded-full ${badge.cls} font-label text-label-sm">${badge.label}</span>
              <span class="font-mono text-mono-sm text-success tabular-nums">S/ ${Number(p.producto_precio || 0).toFixed(2)}</span>
            </div>
          </div>
        `);
      });

      const critItem = inventarioCache.find(p => Number(p.stock_actual || 0) <= Number(p.stock_minimo || 1));
      if (critItem) {
        const stockNum = Number(critItem.stock_actual || 0);
        rows.push(`
          <div class="px-lg py-md flex items-center justify-between gap-md hover:bg-light-surface-container-low transition-colors cursor-pointer" data-ov-go="inventario">
            <div class="flex flex-col gap-xs min-w-0">
              <div class="flex items-center gap-sm">
                <span class="font-mono text-mono-md text-light-primary">${escapeHtml(critItem.sku || '----')}</span>
                <span class="font-body text-body-sm text-light-on-surface-variant">${escapeHtml(critItem.coleccion || 'Catálogo General')}</span>
              </div>
              <span class="font-title text-title-sm text-light-on-surface truncate">${escapeHtml(critItem.nombre)}</span>
              <span class="font-body text-body-sm text-light-on-surface-variant">${stockNum} disponibles · Mínimo ${Number(critItem.stock_minimo || 1)}</span>
            </div>
            <div class="flex flex-col items-end gap-xs shrink-0">
              <span class="px-sm py-0.5 rounded-full ${stockNum <= 0 ? 'bg-light-error-container text-light-on-error-container' : 'bg-warning-container text-on-warning-container'} font-label text-label-sm">${stockNum <= 0 ? 'Agotado' : 'Bajo Mínimo'}</span>
              <span class="font-mono text-mono-sm text-light-on-surface-variant">Requiere reposición</span>
            </div>
          </div>
        `);
      }

      const artTop = artesanosAdminCache.find(a => a.activo !== false);
      if (artTop) {
        const magicUrl = `${window.location.origin}/taller-artesano?token=${encodeURIComponent(artTop.access_token)}`;
        rows.push(`
          <div class="px-lg py-md flex items-center justify-between gap-md hover:bg-light-surface-container-low transition-colors">
            <div class="flex flex-col gap-xs min-w-0">
              <div class="flex items-center gap-sm">
                <span class="font-mono text-mono-md text-light-secondary">MAGIC LINK</span>
                <span class="font-body text-body-sm text-light-on-surface-variant">Portal Privado (Sin DNI/Precios)</span>
              </div>
              <span class="font-title text-title-sm text-light-on-surface truncate">${escapeHtml(artTop.nombre)}</span>
              <span class="font-body text-body-sm text-light-on-surface-variant">${Number(artTop.pedidos_activos || 0)} órdenes activas · ${Number(artTop.total_pedidos || 0)} hist.</span>
            </div>
            <button type="button" data-ov-copy="${escapeHtml(magicUrl)}"
              class="inline-flex items-center gap-xs px-md py-xs rounded border border-light-outline-variant bg-light-surface-container-lowest font-label text-label-md text-light-on-surface hover:bg-light-surface-container cursor-pointer shrink-0">
              <span class="material-symbols-outlined text-title-sm text-light-on-surface-variant" aria-hidden="true">content_copy</span>
              <span>Copiar Link</span>
            </button>
          </div>
        `);
      }

      feedEl.innerHTML = rows.length > 0
        ? rows.join('')
        : `<div class="px-lg py-xl text-center text-body-sm text-light-on-surface-variant">Sin actividad pendiente por ahora.</div>`;

      feedEl.querySelectorAll('[data-ov-go]').forEach(el => {
        el.addEventListener('click', () => {
          const target = el.getAttribute('data-ov-go');
          if (target === 'pedidos' && tabBtnPedidos) tabBtnPedidos.click();
          if (target === 'inventario' && tabBtnInventario) tabBtnInventario.click();
        });
      });
      feedEl.querySelectorAll('[data-ov-copy]').forEach(btn => {
        btn.addEventListener('click', async () => {
          const url = btn.getAttribute('data-ov-copy');
          if (navigator.clipboard && url) {
            await navigator.clipboard.writeText(url);
            window.LpsModal.toast('Magic Link copiado al portapapeles.', 'success');
          }
        });
      });
    }

    const magicLinksEl = document.getElementById('ov-magic-links-list');
    if (magicLinksEl) {
      const activosArt = artesanosAdminCache.filter(a => a.activo !== false).slice(0, 6);
      if (activosArt.length === 0) {
        magicLinksEl.innerHTML = '<div class="col-span-full text-body-sm text-light-on-surface-variant py-sm">Aún no hay talleres activos registrados.</div>';
      } else {
        magicLinksEl.innerHTML = activosArt.map(a => {
          const magicUrl = `${window.location.origin}/taller-artesano?token=${encodeURIComponent(a.access_token)}`;
          return `
            <div class="p-md rounded-md border border-light-outline-variant bg-light-surface flex items-center justify-between gap-sm">
              <div class="min-w-0">
                <div class="font-mono text-mono-sm text-light-primary">TALLER ALIADO</div>
                <div class="font-title text-title-sm text-light-on-surface truncate">${escapeHtml(a.nombre)}</div>
                <div class="font-body text-body-sm text-light-on-surface-variant">${Number(a.pedidos_activos || 0)} OTs activas · Magic Link</div>
              </div>
              <button type="button" data-ov-quick-copy="${escapeHtml(magicUrl)}"
                class="shrink-0 inline-flex items-center gap-1 px-sm py-xs rounded border border-light-outline-variant bg-white hover:bg-light-surface-container font-label text-label-sm text-light-on-surface cursor-pointer">
                <span class="material-symbols-outlined text-body-sm" aria-hidden="true">content_copy</span>
                <span>Copiar</span>
              </button>
            </div>
          `;
        }).join('');
        magicLinksEl.querySelectorAll('[data-ov-quick-copy]').forEach(btn => {
          btn.addEventListener('click', async () => {
            const url = btn.getAttribute('data-ov-quick-copy');
            if (navigator.clipboard && url) {
              await navigator.clipboard.writeText(url);
              window.LpsModal.toast('Magic Link copiado al portapapeles.', 'success');
            }
          });
        });
      }
    }
  }

  // Acciones rápidas del Entorno General
  const ovBtnAuditar = document.getElementById('ov-btn-auditar-ia');
  const ovActAuditar = document.getElementById('ov-action-auditar');
  [ovBtnAuditar, ovActAuditar].forEach(el => {
    if (el) el.addEventListener('click', () => { if (btnAuditarPendientes) btnAuditarPendientes.click(); });
  });
  const ovActExcel = document.getElementById('ov-action-excel-oms');
  if (ovActExcel) {
    ovActExcel.addEventListener('click', () => {
      const btn = document.getElementById('btn-exportar-pedidos-xlsx');
      if (btn) btn.click();
    });
  }
  const btnExpVentasXlsx = document.getElementById('btn-exportar-ventas-xlsx');
  const ovActExcelVentas = document.getElementById('ov-action-excel-ventas');
  [btnExpVentasXlsx, ovActExcelVentas].forEach(el => {
    if (el) {
      el.addEventListener('click', () => {
        descargarExport('/ventas/export.xlsx', 'artesanitas-reporte-ventas.xlsx');
      });
    }
  });
  const ovActMagic = document.getElementById('ov-action-magic-link');
  const ovBtnGestArt = document.getElementById('ov-btn-gestionar-artesanos');
  [ovActMagic, ovBtnGestArt].forEach(el => {
    if (el) {
      el.addEventListener('click', () => {
        if (tabBtnPedidos) tabBtnPedidos.click();
        if (omsPanelFiltros) omsPanelFiltros.classList.remove('hidden');
        const na = document.getElementById('na-nombre');
        if (na) setTimeout(() => na.focus(), 60);
      });
    }
  });
  const ovBtnClave = document.getElementById('ov-btn-cambiar-clave');
  if (ovBtnClave) {
    ovBtnClave.addEventListener('click', () => {
      const btn = document.getElementById('btn-cambiar-password');
      if (btn) btn.click();
    });
  }
  const erpGlobalSearch = document.getElementById('erp-global-search');
  const erpGlobalSearchBtn = document.getElementById('erp-global-search-btn');
  function runGlobalErpSearch() {
    if (!erpGlobalSearch) return;
    const val = erpGlobalSearch.value.trim();
    if (!val) return;
    const isSku = /^\d{4,13}$/.test(val) || /^art-/i.test(val);
    if (isSku && tabBtnInventario) {
      tabBtnInventario.click();
      const invSearch = document.getElementById('filtro-inv-search');
      if (invSearch) { invSearch.value = val; invSearch.dispatchEvent(new Event('input')); }
    } else if (tabBtnPedidos) {
      tabBtnPedidos.click();
      const pedSearch = document.getElementById('filtro-pedido-search');
      if (pedSearch) { pedSearch.value = val; pedSearch.dispatchEvent(new Event('input')); }
    }
  }
  if (erpGlobalSearch) {
    erpGlobalSearch.addEventListener('keydown', (ev) => {
      if (ev.key === 'Enter') {
        ev.preventDefault();
        runGlobalErpSearch();
      }
    });
  }
  if (erpGlobalSearchBtn) {
    erpGlobalSearchBtn.addEventListener('click', runGlobalErpSearch);
  }

  initFichaProducto360();
  initModalConteoFisico();
  initModalAbonoNotas();
  initCamaraScannerWMS();
  initGuiaDespachoLogic();
  if (window.LpsErp && window.LpsErp.getModule) {
    const recMod = window.LpsErp.getModule('reclamaciones');
    if (recMod && typeof recMod.init === 'function') {
      recMod.init({ apiFetch: apiFetch, storageKey: STORAGE_KEY });
    }
  }

  // Auto-entrada si ya hay una sesión guardada
  if (localStorage.getItem(STORAGE_KEY)) {
    mostrarPanel();
  }
})();
