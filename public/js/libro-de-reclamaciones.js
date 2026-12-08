/* public/js/libro-de-reclamaciones.js
 * Libro de Reclamaciones Virtual (Normativa Indecopi: Ley N° 29571, D.S. N° 011-2011-PCM, Ley N° 31435 y D.S. N° 101-2022-PCM)
 */
(function () {
  'use strict';

  var NEGOCIO = 'artesanitas';
  var proveedorActual = {
    razon_social: 'Artesanitas Perú',
    ruc: '',
    direccion_fiscal: 'Trujillo, La Libertad, Perú · Establecimiento Virtual: https://artesanitas.lospilares.pe',
    codigo_establecimiento: '0001-VIRTUAL'
  };
  var ultimaHojaGenerada = null;

  function escapeHtml(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
    });
  }

  function fmtFechaHoraPeru(val) {
    if (!val) return '—';
    return new Date(val).toLocaleString('es-PE', {
      timeZone: 'America/Lima',
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  }

  function fmtFechaSolo(ymd) {
    if (!ymd) return '—';
    var parts = String(ymd).slice(0, 10).split('-');
    if (parts.length !== 3) return String(ymd);
    return parts[2] + '/' + parts[1] + '/' + parts[0];
  }

  function imprimirHojaAnexoIPdf(hoja) {
    if (!hoja) return;
    var win = window.open('', '_blank', 'width=860,height=960');
    if (!win) {
      if (window.LpsModal && window.LpsModal.alert) {
        window.LpsModal.alert('Tu navegador bloqueó la ventana emergente. Puedes usar el botón de impresión del navegador o tomar captura de esta constancia.', 'info');
      }
      return;
    }

    var esProd = hoja.tipo_bien === 'producto';
    var esReclamo = hoja.tipo_reclamacion === 'reclamo';
    var fechaReg = fmtFechaHoraPeru(hoja.created_at);
    var fechaLim = fmtFechaSolo(hoja.fecha_limite_respuesta);
    var fechaResp = hoja.fecha_respuesta ? fmtFechaHoraPeru(hoja.fecha_respuesta) : 'Pendiente (plazo máx. ' + fechaLim + ')';

    win.document.write('<!DOCTYPE html><html lang="es"><head><meta charset="UTF-8">');
    win.document.write('<title>Hoja de Reclamación ' + escapeHtml(hoja.numero_hoja) + ' - Artesanitas Perú</title>');
    win.document.write('<style>');
    win.document.write('body{font-family:Arial,Helvetica,sans-serif;color:#222;background:#f5f5f5;margin:0;padding:20px;font-size:12px;}');
    win.document.write('.sheet{max-width:780px;margin:0 auto;background:#fff;border:2px solid #222;padding:20px;}');
    win.document.write('table{width:100%;border-collapse:collapse;margin-bottom:10px;}');
    win.document.write('th,td{border:1px solid #333;padding:7px 9px;vertical-align:top;text-align:left;}');
    win.document.write('.sec-title{background:#4A3C31;color:#fff;font-weight:bold;font-size:11px;text-transform:uppercase;letter-spacing:0.4px;}');
    win.document.write('.box-chk{display:inline-block;width:12px;height:12px;border:1px solid #222;text-align:center;line-height:11px;font-weight:bold;margin-right:4px;}');
    win.document.write('.legal{font-size:10px;line-height:1.45;background:#f9f6f0;border:1px solid #ccc;padding:8px 10px;}');
    win.document.write('.no-print{text-align:center;margin-top:16px;}');
    win.document.write('@media print{body{background:#fff;padding:0;}.sheet{border:2px solid #000;}.no-print{display:none!important;}}');
    win.document.write('</style></head><body>');
    win.document.write('<div class="sheet">');

    win.document.write('<table><tr>');
    win.document.write('<td style="width:65%;"><strong>LIBRO DE RECLAMACIONES VIRTUAL</strong><br><span style="font-size:11px;">Anexo I · Código de Protección y Defensa del Consumidor (Ley N° 29571 · D.S. N° 011-2011-PCM · D.S. N° 101-2022-PCM)</span></td>');
    win.document.write('<td style="width:35%;text-align:center;background:#F9F6F0;"><strong>HOJA DE RECLAMACIÓN</strong><br><span style="font-size:15px;font-family:monospace;font-weight:bold;color:#B87352;">N° ' + escapeHtml(hoja.numero_hoja) + '</span></td>');
    win.document.write('</tr><tr>');
    win.document.write('<td><strong>FECHA Y HORA DE REGISTRO:</strong> ' + escapeHtml(fechaReg) + '</td>');
    win.document.write('<td><strong>PLAZO MÁX. RESPUESTA:</strong> ' + escapeHtml(fechaLim) + '</td>');
    win.document.write('</tr></table>');

    win.document.write('<table><tr><th colspan="2" class="sec-title">1. Identificación del Proveedor</th></tr>');
    win.document.write('<tr><td style="width:60%;"><strong>RAZÓN SOCIAL / TITULAR:</strong> ' + escapeHtml(hoja.proveedor_razon_social) + '</td><td><strong>RUC:</strong> ' + escapeHtml(hoja.proveedor_ruc || 'No especificado') + ' · <strong>CÓD. EST.:</strong> ' + escapeHtml(hoja.proveedor_codigo_est || '0001-VIRTUAL') + '</td></tr>');
    win.document.write('<tr><td colspan="2"><strong>DOMICILIO / ESTABLECIMIENTO VIRTUAL:</strong> ' + escapeHtml(hoja.proveedor_direccion) + '</td></tr></table>');

    win.document.write('<table><tr><th colspan="2" class="sec-title">2. Identificación del Consumidor Reclamante</th></tr>');
    win.document.write('<tr><td><strong>NOMBRE:</strong> ' + escapeHtml(hoja.consumidor_nombre) + '</td><td><strong>' + escapeHtml(hoja.consumidor_tipo_doc) + ':</strong> ' + escapeHtml(hoja.consumidor_num_doc) + '</td></tr>');
    win.document.write('<tr><td colspan="2"><strong>DOMICILIO:</strong> ' + escapeHtml(hoja.consumidor_domicilio) + '</td></tr>');
    win.document.write('<tr><td><strong>TELÉFONO:</strong> ' + escapeHtml(hoja.consumidor_telefono) + '</td><td><strong>E-MAIL:</strong> ' + escapeHtml(hoja.consumidor_email) + '</td></tr>');
    if (hoja.es_menor_edad) {
      win.document.write('<tr><td colspan="2"><strong>PADRE O MADRE / APODERADO (MENOR DE EDAD):</strong> ' + escapeHtml(hoja.apoderado_nombre || '') + (hoja.apoderado_documento ? ' (' + escapeHtml(hoja.apoderado_documento) + ')' : '') + '</td></tr>');
    }
    if (hoja.codigo_pedido_ref) {
      win.document.write('<tr><td colspan="2"><strong>PEDIDO DE REFERENCIA:</strong> ' + escapeHtml(hoja.codigo_pedido_ref) + '</td></tr>');
    }
    win.document.write('</table>');

    win.document.write('<table><tr><th colspan="2" class="sec-title">3. Identificación del Bien Contratado</th></tr>');
    win.document.write('<tr><td style="width:55%;"><span class="box-chk">' + (esProd ? 'X' : '&nbsp;') + '</span> PRODUCTO &nbsp;&nbsp;&nbsp; <span class="box-chk">' + (!esProd ? 'X' : '&nbsp;') + '</span> SERVICIO</td><td><strong>MONTO RECLAMADO:</strong> S/ ' + Number(hoja.monto_reclamado || 0).toFixed(2) + '</td></tr>');
    win.document.write('<tr><td colspan="2"><strong>DESCRIPCIÓN:</strong> ' + escapeHtml(hoja.descripcion_bien) + '</td></tr></table>');

    win.document.write('<table><tr><th colspan="2" class="sec-title">4. Detalle de la Reclamación y Pedido del Consumidor</th></tr>');
    win.document.write('<tr><td colspan="2"><span class="box-chk">' + (esReclamo ? 'X' : '&nbsp;') + '</span> RECLAMO (1) &nbsp;&nbsp;&nbsp; <span class="box-chk">' + (!esReclamo ? 'X' : '&nbsp;') + '</span> QUEJA (2)</td></tr>');
    win.document.write('<tr><td colspan="2"><strong>DETALLE:</strong><br>' + escapeHtml(hoja.detalle_reclamacion).replace(/\n/g, '<br>') + '</td></tr>');
    win.document.write('<tr><td colspan="2"><strong>PEDIDO:</strong><br>' + escapeHtml(hoja.pedido_consumidor).replace(/\n/g, '<br>') + '</td></tr>');
    win.document.write('<tr><td colspan="2"><strong>CONFORMIDAD DEL CONSUMIDOR:</strong> Registrado electrónicamente mediante aceptación expresa en Libro de Reclamaciones Virtual.</td></tr></table>');

    win.document.write('<table><tr><th colspan="2" class="sec-title">5. Observaciones y Acciones Adoptadas por el Proveedor</th></tr>');
    win.document.write('<tr><td style="width:60%;"><strong>ESTADO:</strong> ' + escapeHtml(String(hoja.estado || 'pendiente').toUpperCase()) + '</td><td><strong>FECHA DE COMUNICACIÓN DE LA RESPUESTA:</strong> ' + escapeHtml(fechaResp) + '</td></tr>');
    win.document.write('<tr><td colspan="2"><strong>DETALLE / RESPUESTA:</strong><br>' + (hoja.respuesta_proveedor ? escapeHtml(hoja.respuesta_proveedor).replace(/\n/g, '<br>') : 'En espera de atención dentro del plazo legal de 15 días hábiles improrrogables.') + '</td></tr></table>');

    win.document.write('<div class="legal">');
    win.document.write('<strong>(1) RECLAMO:</strong> Disconformidad relacionada a los productos o servicios.<br>');
    win.document.write('<strong>(2) QUEJA:</strong> Disconformidad no relacionada a los productos o servicios; o, malestar o descontento respecto a la atención al público.<br>');
    win.document.write('• La formulación del reclamo no impide acudir a otras vías de solución de controversias ni es requisito previo para interponer una denuncia ante el INDECOPI.<br>');
    win.document.write('• El proveedor debe dar respuesta al reclamo o queja en un plazo no mayor a quince (15) días hábiles, el cual es improrrogable.');
    win.document.write('</div>');

    win.document.write('<div class="no-print"><button onclick="window.print()" style="background:#4A3C31;color:#fff;border:none;padding:11px 22px;border-radius:10px;font-weight:bold;cursor:pointer;">Imprimir / Guardar como PDF</button></div>');
    win.document.write('</div></body></html>');
    win.document.close();
  }

  function renderHojaCardHtml(hoja) {
    var estadoLabel = hoja.estado === 'respondido'
      ? '<span class="bg-[#e6f4ea] text-[#137333] text-[11px] font-extrabold px-2.5 py-1 rounded-full">Respondido</span>'
      : (hoja.estado === 'en_proceso'
        ? '<span class="bg-amber-100 text-amber-800 text-[11px] font-extrabold px-2.5 py-1 rounded-full">En Revisión</span>'
        : '<span class="bg-[#F4EDE4] text-[#8F4E30] text-[11px] font-extrabold px-2.5 py-1 rounded-full">Pendiente de Respuesta</span>');

    return '' +
      '<div class="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#EBE5DE]">' +
        '<div>' +
          '<span class="text-[10px] font-bold uppercase text-[#8C7A6B] block">Hoja de Reclamación Virtual</span>' +
          '<strong class="font-mono text-base text-[#4A3C31]">N° ' + escapeHtml(hoja.numero_hoja) + '</strong>' +
        '</div>' +
        estadoLabel +
      '</div>' +
      '<div class="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">' +
        '<div><span class="text-[#8C7A6B] block">Fecha y hora de registro:</span><strong>' + escapeHtml(fmtFechaHoraPeru(hoja.created_at)) + '</strong></div>' +
        '<div><span class="text-[#8C7A6B] block">Plazo límite (15 días hábiles improrrogables):</span><strong class="text-[#B87352]">' + escapeHtml(fmtFechaSolo(hoja.fecha_limite_respuesta)) + '</strong></div>' +
        '<div><span class="text-[#8C7A6B] block">Consumidor:</span><strong>' + escapeHtml(hoja.consumidor_nombre) + ' (' + escapeHtml(hoja.consumidor_tipo_doc) + ': ' + escapeHtml(hoja.consumidor_num_doc) + ')</strong></div>' +
        '<div><span class="text-[#8C7A6B] block">Bien / Tipo:</span><strong>' + escapeHtml(String(hoja.tipo_bien || '').toUpperCase()) + ' · ' + escapeHtml(String(hoja.tipo_reclamacion || '').toUpperCase()) + (Number(hoja.monto_reclamado) > 0 ? ' (S/ ' + Number(hoja.monto_reclamado).toFixed(2) + ')' : '') + '</strong></div>' +
      '</div>' +
      '<div class="text-xs space-y-2 bg-white rounded-xl p-3.5 border border-[#EBE5DE]">' +
        '<p><strong>Descripción del bien:</strong> ' + escapeHtml(hoja.descripcion_bien) + '</p>' +
        '<p><strong>Detalle:</strong> ' + escapeHtml(hoja.detalle_reclamacion) + '</p>' +
        '<p><strong>Pedido:</strong> ' + escapeHtml(hoja.pedido_consumidor) + '</p>' +
      '</div>' +
      (hoja.respuesta_proveedor
        ? '<div class="text-xs bg-[#007A78]/5 border border-[#007A78]/25 rounded-xl p-4 space-y-1">' +
            '<div class="flex flex-wrap items-center justify-between gap-2">' +
              '<strong class="text-[#007A78] uppercase text-[11px]">Respuesta Oficial del Proveedor</strong>' +
              '<span class="text-[11px] text-[#6B5D50]">' + escapeHtml(fmtFechaHoraPeru(hoja.fecha_respuesta)) + '</span>' +
            '</div>' +
            '<p class="text-[#4A3C31] whitespace-pre-line leading-relaxed">' + escapeHtml(hoja.respuesta_proveedor) + '</p>' +
          '</div>'
        : '');
  }

  async function cargarProveedor() {
    var fechaEl = document.getElementById('lr-fecha-hoy');
    if (fechaEl) {
      fechaEl.textContent = new Date().toLocaleDateString('es-PE', {
        timeZone: 'America/Lima',
        day: '2-digit',
        month: '2-digit',
        year: 'numeric'
      });
    }
    try {
      var res = await fetch('/api/negocios/' + NEGOCIO + '/reclamaciones/proveedor');
      var data = await res.json();
      if (data && data.success && data.proveedor) {
        proveedorActual = data.proveedor;
      }
    } catch {
      // Mantiene valores base seguros
    }
    var razonEl = document.getElementById('prov-razon');
    var rucEl = document.getElementById('prov-ruc');
    var dirEl = document.getElementById('prov-direccion');
    if (razonEl) razonEl.textContent = proveedorActual.razon_social || 'Artesanitas Perú';
    if (rucEl) {
      rucEl.textContent = (proveedorActual.ruc ? 'RUC ' + proveedorActual.ruc : 'RUC pendiente de registro') +
        ' · ' + (proveedorActual.codigo_establecimiento || '0001-VIRTUAL');
    }
    if (dirEl) dirEl.textContent = proveedorActual.direccion_fiscal || 'Trujillo, La Libertad, Perú';
  }

  function initTabs() {
    var tabReg = document.getElementById('lr-tab-registrar');
    var tabCns = document.getElementById('lr-tab-consultar');
    var formView = document.getElementById('lr-form');
    var successView = document.getElementById('lr-success-view');
    var consultView = document.getElementById('lr-consult-view');

    function setTab(mode) {
      var isConsult = mode === 'consultar';
      if (tabReg) {
        tabReg.className = !isConsult
          ? 'flex-1 sm:flex-none px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold bg-[#4A3C31] text-white shadow-xs transition-all cursor-pointer'
          : 'flex-1 sm:flex-none px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold text-[#6B5D50] hover:text-[#4A3C31] hover:bg-white transition-all cursor-pointer';
      }
      if (tabCns) {
        tabCns.className = isConsult
          ? 'flex-1 sm:flex-none px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold bg-[#4A3C31] text-white shadow-xs transition-all cursor-pointer'
          : 'flex-1 sm:flex-none px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold text-[#6B5D50] hover:text-[#4A3C31] hover:bg-white transition-all cursor-pointer';
      }
      if (consultView) consultView.classList.toggle('hidden', !isConsult);
      if (isConsult) {
        if (formView) formView.classList.add('hidden');
        if (successView) successView.classList.add('hidden');
      } else {
        if (successView && !successView.classList.contains('hidden')) {
          if (formView) formView.classList.add('hidden');
        } else if (formView) {
          formView.classList.remove('hidden');
        }
      }
    }

    if (tabReg) tabReg.addEventListener('click', function () { setTab('registrar'); });
    if (tabCns) tabCns.addEventListener('click', function () { setTab('consultar'); });

    var params = new URLSearchParams(window.location.search);
    if (params.get('hoja')) {
      setTab('consultar');
      var hEl = document.getElementById('cns-numero-hoja');
      if (hEl) hEl.value = params.get('hoja');
    }
    if (params.get('pedido')) {
      var pedEl = document.getElementById('lr-codigo-pedido');
      if (pedEl) pedEl.value = params.get('pedido');
    }
  }

  function initRadioVisuals() {
    function bindGroup(name, mapPairs) {
      document.querySelectorAll('input[name="' + name + '"]').forEach(function (inp) {
        inp.addEventListener('change', function () {
          Object.keys(mapPairs).forEach(function (val) {
            var lbl = document.getElementById(mapPairs[val]);
            if (!lbl) return;
            var active = inp.value === val && inp.checked;
            lbl.className = active
              ? 'flex items-start gap-3 p-4 rounded-2xl border-2 border-[#4A3C31] bg-[#F9F6F0]/70 cursor-pointer transition-all'
              : 'flex items-start gap-3 p-4 rounded-2xl border-2 border-[#EBE5DE] bg-white cursor-pointer transition-all';
          });
        });
      });
    }
    bindGroup('tipo_bien', { producto: 'lbl-bien-producto', servicio: 'lbl-bien-servicio' });
    bindGroup('tipo_reclamacion', { reclamo: 'lbl-tipo-reclamo', queja: 'lbl-tipo-queja' });
  }

  function initForm() {
    var form = document.getElementById('lr-form');
    var successView = document.getElementById('lr-success-view');
    var errorBox = document.getElementById('lr-error');
    var menorChk = document.getElementById('lr-menor-edad');
    var apoderadoBox = document.getElementById('lr-apoderado-box');
    var apoderadoNombre = document.getElementById('lr-apoderado-nombre');
    var tipoDocSel = document.getElementById('lr-tipo-doc');
    var numDocInp = document.getElementById('lr-num-doc');
    var evInp = document.getElementById('lr-evidencia');
    var evLbl = document.getElementById('lr-evidencia-label');

    if (menorChk && apoderadoBox) {
      menorChk.addEventListener('change', function () {
        apoderadoBox.classList.toggle('hidden', !menorChk.checked);
        if (apoderadoNombre) apoderadoNombre.required = menorChk.checked;
      });
    }

    if (tipoDocSel && numDocInp) {
      tipoDocSel.addEventListener('change', function () {
        if (tipoDocSel.value === 'DNI') {
          numDocInp.maxLength = 8;
          numDocInp.placeholder = 'Ej: 71234567';
        } else {
          numDocInp.maxLength = 20;
          numDocInp.placeholder = 'N° de documento';
        }
      });
    }

    if (evInp && evLbl) {
      evInp.addEventListener('change', function () {
        var f = evInp.files && evInp.files[0];
        evLbl.textContent = f ? ('Archivo adjunto: ' + f.name) : 'Adjuntar captura o foto de evidencia (Opcional)';
      });
    }

    var btnPdf = document.getElementById('btn-suc-pdf');
    if (btnPdf) {
      btnPdf.addEventListener('click', function () {
        imprimirHojaAnexoIPdf(ultimaHojaGenerada);
      });
    }

    var btnNueva = document.getElementById('btn-suc-nueva');
    if (btnNueva && form && successView) {
      btnNueva.addEventListener('click', function () {
        form.reset();
        if (apoderadoBox) apoderadoBox.classList.add('hidden');
        if (evLbl) evLbl.textContent = 'Adjuntar captura o foto de evidencia (Opcional)';
        successView.classList.add('hidden');
        form.classList.remove('hidden');
        window.scrollTo({ top: 0, behavior: 'smooth' });
      });
    }

    if (!form) return;
    form.addEventListener('submit', async function (e) {
      e.preventDefault();
      if (errorBox) errorBox.classList.add('hidden');

      var btn = document.getElementById('lr-submit-btn');
      var txt = document.getElementById('lr-submit-text');
      if (btn) btn.disabled = true;
      if (txt) txt.textContent = 'Registrando Hoja de Reclamación...';

      try {
        var fd = new FormData();
        fd.append('consumidor_nombre', document.getElementById('lr-nombre')?.value.trim() || '');
        fd.append('consumidor_tipo_doc', document.getElementById('lr-tipo-doc')?.value || 'DNI');
        fd.append('consumidor_num_doc', document.getElementById('lr-num-doc')?.value.trim() || '');
        fd.append('consumidor_telefono', document.getElementById('lr-telefono')?.value.trim() || '');
        fd.append('consumidor_email', document.getElementById('lr-email')?.value.trim() || '');
        fd.append('consumidor_domicilio', document.getElementById('lr-domicilio')?.value.trim() || '');
        fd.append('codigo_pedido_ref', document.getElementById('lr-codigo-pedido')?.value.trim() || '');
        fd.append('es_menor_edad', menorChk && menorChk.checked ? 'true' : 'false');
        fd.append('apoderado_nombre', apoderadoNombre ? apoderadoNombre.value.trim() : '');
        fd.append('apoderado_documento', document.getElementById('lr-apoderado-doc')?.value.trim() || '');

        var tipoBien = document.querySelector('input[name="tipo_bien"]:checked')?.value || 'producto';
        var tipoRec = document.querySelector('input[name="tipo_reclamacion"]:checked')?.value || 'reclamo';
        fd.append('tipo_bien', tipoBien);
        fd.append('monto_reclamado', document.getElementById('lr-monto')?.value || '0');
        fd.append('descripcion_bien', document.getElementById('lr-descripcion-bien')?.value.trim() || '');
        fd.append('tipo_reclamacion', tipoRec);
        fd.append('detalle_reclamacion', document.getElementById('lr-detalle')?.value.trim() || '');
        fd.append('pedido_consumidor', document.getElementById('lr-pedido')?.value.trim() || '');
        fd.append('acepta_declaracion', document.getElementById('lr-acepta')?.checked ? 'true' : 'false');

        if (evInp && evInp.files && evInp.files[0]) {
          fd.append('evidencia', evInp.files[0]);
        }

        var res = await fetch('/api/negocios/' + NEGOCIO + '/reclamaciones', {
          method: 'POST',
          body: fd
        });
        var data = await res.json().catch(function () { return {}; });
        if (!res.ok || !data.success || !data.hoja) {
          if (errorBox) {
            errorBox.textContent = data.message || 'No se pudo registrar tu Hoja de Reclamación.';
            errorBox.classList.remove('hidden');
          }
          return;
        }

        ultimaHojaGenerada = data.hoja;
        var numSpan = document.getElementById('suc-numero-hoja');
        if (numSpan) numSpan.textContent = data.hoja.numero_hoja;
        var resBox = document.getElementById('suc-resumen-box');
        if (resBox) resBox.innerHTML = renderHojaCardHtml(data.hoja);

        form.classList.add('hidden');
        if (successView) successView.classList.remove('hidden');
        window.scrollTo({ top: 0, behavior: 'smooth' });
      } catch {
        if (errorBox) {
          errorBox.textContent = 'Error de conexión al enviar tu Hoja de Reclamación. Intenta nuevamente.';
          errorBox.classList.remove('hidden');
        }
      } finally {
        if (btn) btn.disabled = false;
        if (txt) txt.textContent = 'Enviar Hoja de Reclamación';
      }
    });
  }

  function initConsulta() {
    var cnsForm = document.getElementById('cns-form');
    var cnsErr = document.getElementById('cns-error');
    var cnsRes = document.getElementById('cns-result');
    if (!cnsForm) return;

    cnsForm.addEventListener('submit', async function (e) {
      e.preventDefault();
      if (cnsErr) cnsErr.classList.add('hidden');
      if (cnsRes) cnsRes.classList.add('hidden');

      var hoja = document.getElementById('cns-numero-hoja')?.value.trim() || '';
      var doc = document.getElementById('cns-num-doc')?.value.trim() || '';
      var btn = document.getElementById('cns-submit-btn');
      if (btn) btn.disabled = true;

      try {
        var url = '/api/negocios/' + NEGOCIO + '/reclamaciones/consulta?numero_hoja=' + encodeURIComponent(hoja) + '&num_doc=' + encodeURIComponent(doc);
        var res = await fetch(url);
        var data = await res.json().catch(function () { return {}; });
        if (!res.ok || !data.success || !data.hoja) {
          if (cnsErr) {
            cnsErr.textContent = data.message || 'No se encontró ninguna hoja con esos datos.';
            cnsErr.classList.remove('hidden');
          }
          return;
        }
        if (cnsRes) {
          cnsRes.innerHTML = renderHojaCardHtml(data.hoja) +
            '<div class="pt-2"><button type="button" id="btn-cns-pdf" class="bg-[#4A3C31] hover:bg-[#322821] text-white font-bold px-5 py-3 rounded-xl text-xs transition-colors cursor-pointer">Imprimir / Guardar Hoja Oficial (PDF)</button></div>';
          cnsRes.classList.remove('hidden');
          var btnCnsPdf = document.getElementById('btn-cns-pdf');
          if (btnCnsPdf) {
            btnCnsPdf.addEventListener('click', function () {
              imprimirHojaAnexoIPdf(data.hoja);
            });
          }
        }
      } catch {
        if (cnsErr) {
          cnsErr.textContent = 'Error de conexión al consultar la Hoja de Reclamación.';
          cnsErr.classList.remove('hidden');
        }
      } finally {
        if (btn) btn.disabled = false;
      }
    });
  }

  cargarProveedor();
  initTabs();
  initRadioVisuals();
  initForm();
  initConsulta();
})();
