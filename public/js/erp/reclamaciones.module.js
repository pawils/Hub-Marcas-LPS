/* public/js/erp/reclamaciones.module.js
 * Módulo ERP · Libro de Reclamaciones Virtual (Indecopi · Ley N° 31435 · 15 días hábiles improrrogables)
 */
(function (global) {
  'use strict';

  var apiFetchRef = null;
  var tokenKeyRef = 'artesanitas_panel_token';
  var cacheReclamaciones = [];
  var proveedorCache = {};
  var initialized = false;
  var evidenciaBlobUrl = null;

  function esc(s) {
    return global.LpsErp && global.LpsErp.escapeHtml
      ? global.LpsErp.escapeHtml(s)
      : String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
          return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
        });
  }

  function fmtFechaHora(val) {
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

  function imprimirHojaPdfAdmin(hoja) {
    if (!hoja) return;
    var win = window.open('', '_blank', 'width=860,height=960');
    if (!win) {
      if (global.LpsModal && global.LpsModal.alert) {
        global.LpsModal.alert('Permite las ventanas emergentes para imprimir o guardar el PDF.', 'info');
      }
      return;
    }

    var esProd = hoja.tipo_bien === 'producto';
    var esReclamo = hoja.tipo_reclamacion === 'reclamo';
    var fechaReg = fmtFechaHora(hoja.created_at);
    var fechaLim = fmtFechaSolo(hoja.fecha_limite_respuesta);
    var fechaResp = hoja.fecha_respuesta ? fmtFechaHora(hoja.fecha_respuesta) : 'Pendiente (plazo máx. ' + fechaLim + ')';

    win.document.write('<!DOCTYPE html><html lang="es"><head><meta charset="UTF-8">');
    win.document.write('<title>Hoja de Reclamación ' + esc(hoja.numero_hoja) + ' - Indecopi</title>');
    win.document.write('<style>');
    win.document.write('body{font-family:Arial,Helvetica,sans-serif;color:#222;background:#f5f5f5;margin:0;padding:20px;font-size:12px;}');
    win.document.write('.sheet{max-width:780px;margin:0 auto;background:#fff;border:2px solid #222;padding:20px;}');
    win.document.write('table{width:100%;border-collapse:collapse;margin-bottom:10px;}');
    win.document.write('th,td{border:1px solid #333;padding:7px 9px;vertical-align:top;text-align:left;}');
    win.document.write('.sec-title{background:#4A3C31;color:#fff;font-weight:bold;font-size:11px;text-transform:uppercase;}');
    win.document.write('.box-chk{display:inline-block;width:12px;height:12px;border:1px solid #222;text-align:center;line-height:11px;font-weight:bold;margin-right:4px;}');
    win.document.write('.legal{font-size:10px;line-height:1.45;background:#f9f6f0;border:1px solid #ccc;padding:8px 10px;}');
    win.document.write('.no-print{text-align:center;margin-top:16px;}');
    win.document.write('@media print{body{background:#fff;padding:0;}.no-print{display:none!important;}}');
    win.document.write('</style></head><body><div class="sheet">');

    win.document.write('<table><tr>');
    win.document.write('<td style="width:65%;"><strong>LIBRO DE RECLAMACIONES VIRTUAL</strong><br><span style="font-size:11px;">Anexo I · Ley N° 29571 · D.S. N° 011-2011-PCM · D.S. N° 101-2022-PCM</span></td>');
    win.document.write('<td style="width:35%;text-align:center;background:#F9F6F0;"><strong>HOJA DE RECLAMACIÓN</strong><br><span style="font-size:15px;font-family:monospace;font-weight:bold;color:#B87352;">N° ' + esc(hoja.numero_hoja) + '</span></td>');
    win.document.write('</tr><tr>');
    win.document.write('<td><strong>FECHA Y HORA DE REGISTRO:</strong> ' + esc(fechaReg) + '</td>');
    win.document.write('<td><strong>PLAZO MÁX. RESPUESTA:</strong> ' + esc(fechaLim) + '</td>');
    win.document.write('</tr></table>');

    win.document.write('<table><tr><th colspan="2" class="sec-title">1. Identificación del Proveedor</th></tr>');
    win.document.write('<tr><td style="width:60%;"><strong>RAZÓN SOCIAL:</strong> ' + esc(hoja.proveedor_razon_social) + '</td><td><strong>RUC:</strong> ' + esc(hoja.proveedor_ruc || 'No especificado') + ' · <strong>EST.:</strong> ' + esc(hoja.proveedor_codigo_est || '0001-VIRTUAL') + '</td></tr>');
    win.document.write('<tr><td colspan="2"><strong>DOMICILIO / CANAL:</strong> ' + esc(hoja.proveedor_direccion) + '</td></tr></table>');

    win.document.write('<table><tr><th colspan="2" class="sec-title">2. Identificación del Consumidor Reclamante</th></tr>');
    win.document.write('<tr><td><strong>NOMBRE:</strong> ' + esc(hoja.consumidor_nombre) + '</td><td><strong>' + esc(hoja.consumidor_tipo_doc) + ':</strong> ' + esc(hoja.consumidor_num_doc) + '</td></tr>');
    win.document.write('<tr><td colspan="2"><strong>DOMICILIO:</strong> ' + esc(hoja.consumidor_domicilio) + '</td></tr>');
    win.document.write('<tr><td><strong>TELÉFONO:</strong> ' + esc(hoja.consumidor_telefono) + '</td><td><strong>E-MAIL:</strong> ' + esc(hoja.consumidor_email) + '</td></tr>');
    if (hoja.es_menor_edad) {
      win.document.write('<tr><td colspan="2"><strong>APODERADO (MENOR):</strong> ' + esc(hoja.apoderado_nombre || '') + (hoja.apoderado_documento ? ' (' + esc(hoja.apoderado_documento) + ')' : '') + '</td></tr>');
    }
    if (hoja.codigo_pedido_ref) {
      win.document.write('<tr><td colspan="2"><strong>PEDIDO REF.:</strong> ' + esc(hoja.codigo_pedido_ref) + '</td></tr>');
    }
    win.document.write('</table>');

    win.document.write('<table><tr><th colspan="2" class="sec-title">3. Identificación del Bien Contratado</th></tr>');
    win.document.write('<tr><td><span class="box-chk">' + (esProd ? 'X' : '&nbsp;') + '</span> PRODUCTO &nbsp;&nbsp; <span class="box-chk">' + (!esProd ? 'X' : '&nbsp;') + '</span> SERVICIO</td><td><strong>MONTO RECLAMADO:</strong> S/ ' + Number(hoja.monto_reclamado || 0).toFixed(2) + '</td></tr>');
    win.document.write('<tr><td colspan="2"><strong>DESCRIPCIÓN:</strong> ' + esc(hoja.descripcion_bien) + '</td></tr></table>');

    win.document.write('<table><tr><th colspan="2" class="sec-title">4. Detalle de la Reclamación y Pedido del Consumidor</th></tr>');
    win.document.write('<tr><td colspan="2"><span class="box-chk">' + (esReclamo ? 'X' : '&nbsp;') + '</span> RECLAMO (1) &nbsp;&nbsp; <span class="box-chk">' + (!esReclamo ? 'X' : '&nbsp;') + '</span> QUEJA (2)</td></tr>');
    win.document.write('<tr><td colspan="2"><strong>DETALLE:</strong><br>' + esc(hoja.detalle_reclamacion).replace(/\n/g, '<br>') + '</td></tr>');
    win.document.write('<tr><td colspan="2"><strong>PEDIDO:</strong><br>' + esc(hoja.pedido_consumidor).replace(/\n/g, '<br>') + '</td></tr></table>');

    win.document.write('<table><tr><th colspan="2" class="sec-title">5. Observaciones y Acciones Adoptadas por el Proveedor</th></tr>');
    win.document.write('<tr><td style="width:55%;"><strong>ESTADO:</strong> ' + esc(String(hoja.estado || '').toUpperCase()) + '</td><td><strong>FECHA RESPUESTA:</strong> ' + esc(fechaResp) + '</td></tr>');
    win.document.write('<tr><td colspan="2"><strong>RESPUESTA FORMAL:</strong><br>' + (hoja.respuesta_proveedor ? esc(hoja.respuesta_proveedor).replace(/\n/g, '<br>') : 'Pendiente de respuesta') + '</td></tr></table>');

    win.document.write('<div class="legal">');
    win.document.write('• La formulación del reclamo no impide acudir a otras vías de solución de controversias ni es requisito previo para interponer una denuncia ante el INDECOPI.<br>');
    win.document.write('• El proveedor debe dar respuesta al reclamo o queja en un plazo no mayor a quince (15) días hábiles, el cual es improrrogable.');
    win.document.write('</div>');
    win.document.write('<div class="no-print"><button onclick="window.print()" style="background:#4A3C31;color:#fff;border:none;padding:11px 22px;border-radius:10px;font-weight:bold;cursor:pointer;">Imprimir / Guardar PDF</button></div>');
    win.document.write('</div></body></html>');
    win.document.close();
  }

  function renderProveedorConfig(prov) {
    proveedorCache = prov || {};
    var razonInp = document.getElementById('rec-cfg-razon');
    var rucInp = document.getElementById('rec-cfg-ruc');
    var dirInp = document.getElementById('rec-cfg-direccion');
    var emailInp = document.getElementById('rec-cfg-email');
    var alertEl = document.getElementById('rec-ruc-alert');

    if (razonInp) razonInp.value = prov.razon_social || '';
    if (rucInp) rucInp.value = prov.ruc || '';
    if (dirInp) dirInp.value = prov.direccion_fiscal || '';
    if (emailInp) emailInp.value = prov.email_notif || '';
    if (alertEl) alertEl.classList.toggle('hidden', Boolean(prov.ruc && /^\d{11}$/.test(prov.ruc)));
  }

  function renderResumen(resumen) {
    var r = resumen || { total: 0, pendientes: 0, por_vencer: 0, respondidos: 0 };
    var elTot = document.getElementById('rec-kpi-total');
    var elPen = document.getElementById('rec-kpi-pendientes');
    var elVen = document.getElementById('rec-kpi-vencer');
    var elRes = document.getElementById('rec-kpi-respondidos');
    var badge = document.getElementById('badge-reclamaciones-count');

    if (elTot) elTot.textContent = String(r.total || 0);
    if (elPen) elPen.textContent = String(r.pendientes || 0);
    if (elVen) elVen.textContent = String(r.por_vencer || 0);
    if (elRes) elRes.textContent = String(r.respondidos || 0);

    if (badge) {
      var pend = Number(r.pendientes || 0);
      badge.textContent = String(pend);
      badge.classList.toggle('hidden', pend <= 0);
    }
  }

  function getFilteredReclamaciones() {
    var q = (document.getElementById('filtro-reclamacion-search')?.value || '').trim().toLowerCase();
    var est = document.getElementById('filtro-reclamacion-estado')?.value || '';
    var tipo = document.getElementById('filtro-reclamacion-tipo')?.value || '';

    return cacheReclamaciones.filter(function (r) {
      if (est && r.estado !== est) return false;
      if (tipo && r.tipo_reclamacion !== tipo) return false;
      if (q) {
        var hay = [
          r.numero_hoja,
          r.consumidor_nombre,
          r.consumidor_num_doc,
          r.consumidor_email,
          r.codigo_pedido_ref,
          r.descripcion_bien
        ].join(' ').toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }

  function semaforoPlazoBadge(r) {
    if (r.estado === 'respondido') {
      return '<span class="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#e6f4ea] text-[#137333]">Respondido</span>';
    }
    var dias = Number(r.dias_habiles_restantes || 0);
    if (dias < 0) {
      return '<span class="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-red-100 text-red-700">Vencido (' + Math.abs(dias) + ' d.h.)</span>';
    }
    if (dias <= 5) {
      return '<span class="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-100 text-amber-800">Urgente: ' + dias + ' d.h.</span>';
    }
    return '<span class="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#F4EDE4] text-[#4A3C31]">' + dias + ' d.h. rest.</span>';
  }

  function renderTabla() {
    var lista = getFilteredReclamaciones();
    var tbody = document.getElementById('reclamaciones-tbody');
    var empty = document.getElementById('reclamaciones-empty');
    if (empty) empty.classList.toggle('hidden', lista.length > 0);
    if (!tbody) return;

    tbody.innerHTML = lista.map(function (r) {
      var tipoBadge = r.tipo_reclamacion === 'queja'
        ? '<span class="inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-amber-100 text-amber-800">Queja</span>'
        : '<span class="inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-[#B87352]/15 text-[#B87352]">Reclamo</span>';

      var estadoTxt = r.estado === 'respondido'
        ? '<span class="text-xs font-bold text-[#137333]">Respondido</span>'
        : (r.estado === 'en_proceso'
          ? '<span class="text-xs font-bold text-amber-700">En revisión</span>'
          : '<span class="text-xs font-bold text-[#B87352]">Pendiente</span>');

      return '' +
        '<tr class="border-b border-[#F1EDE7] last:border-0 hover:bg-[#FAF7F2]">' +
          '<td data-label="Hoja / Fecha" class="px-4 py-3">' +
            '<span class="font-mono font-extrabold text-xs text-[#4A3C31] block">' + esc(r.numero_hoja) + '</span>' +
            '<span class="text-[11px] text-[#8C7A6B]">' + esc(fmtFechaHora(r.created_at)) + '</span>' +
          '</td>' +
          '<td data-label="Consumidor" class="px-4 py-3">' +
            '<span class="font-bold text-xs text-[#4A3C31] block">' + esc(r.consumidor_nombre) + '</span>' +
            '<span class="text-[11px] text-[#8C7A6B] font-mono">' + esc(r.consumidor_tipo_doc) + ': ' + esc(r.consumidor_num_doc) + ' · ' + esc(r.consumidor_telefono) + '</span>' +
          '</td>' +
          '<td data-label="Tipo / Bien" class="px-4 py-3">' +
            '<div class="flex items-center gap-1.5 flex-wrap">' + tipoBadge + '<span class="text-[11px] font-semibold uppercase text-[#6B5D50]">' + esc(r.tipo_bien) + '</span></div>' +
            '<span class="text-[11px] text-[#8C7A6B] block line-clamp-1 mt-0.5">' + esc(r.descripcion_bien) + '</span>' +
          '</td>' +
          '<td data-label="Plazo Legal" class="px-4 py-3">' +
            semaforoPlazoBadge(r) +
            '<span class="text-[10px] text-[#8C7A6B] block mt-0.5">Límite: ' + esc(fmtFechaSolo(r.fecha_limite_respuesta)) + '</span>' +
          '</td>' +
          '<td data-label="Estado" class="px-4 py-3">' + estadoTxt + '</td>' +
          '<td data-label="Acciones" class="px-4 py-3 text-right whitespace-nowrap">' +
            '<button type="button" data-rec-open="' + r.id + '" class="px-3 py-1.5 rounded-xl bg-[#4A3C31] hover:bg-[#B87352] text-white text-xs font-bold transition-colors cursor-pointer mr-1.5">Ver / Responder</button>' +
            '<button type="button" data-rec-pdf="' + r.id + '" class="px-2.5 py-1.5 rounded-xl border border-[#D5C9BD] bg-white hover:bg-[#F9F6F0] text-xs font-semibold text-[#4A3C31] cursor-pointer">PDF</button>' +
          '</td>' +
        '</tr>';
    }).join('');
  }

  async function abrirModalReclamacion(recId) {
    var r = cacheReclamaciones.find(function (item) { return Number(item.id) === Number(recId); });
    if (!r) return;

    var modal = document.getElementById('modal-reclamacion-respuesta');
    if (!modal) return;

    if (evidenciaBlobUrl) {
      URL.revokeObjectURL(evidenciaBlobUrl);
      evidenciaBlobUrl = null;
    }

    document.getElementById('mr-id').value = String(r.id);
    document.getElementById('mr-numero-hoja').textContent = 'N° ' + r.numero_hoja;
    document.getElementById('mr-consumidor').textContent = r.consumidor_nombre;
    document.getElementById('mr-consumidor-meta').textContent =
      r.consumidor_tipo_doc + ': ' + r.consumidor_num_doc + ' · Tel: ' + r.consumidor_telefono + ' · ' + r.consumidor_email;
    document.getElementById('mr-domicilio').textContent = r.consumidor_domicilio;
    document.getElementById('mr-bien').textContent =
      String(r.tipo_bien || '').toUpperCase() + ' (S/ ' + Number(r.monto_reclamado || 0).toFixed(2) + ') — ' + r.descripcion_bien;
    document.getElementById('mr-tipo-reg').textContent = String(r.tipo_reclamacion || '').toUpperCase();
    document.getElementById('mr-detalle').textContent = r.detalle_reclamacion;
    document.getElementById('mr-pedido').textContent = r.pedido_consumidor;
    document.getElementById('mr-plazo').textContent =
      'Límite 15 días hábiles: ' + fmtFechaSolo(r.fecha_limite_respuesta);

    var estSel = document.getElementById('mr-estado');
    if (estSel) estSel.value = r.estado === 'en_proceso' ? 'en_proceso' : 'respondido';
    var respTxt = document.getElementById('mr-respuesta');
    if (respTxt) respTxt.value = r.respuesta_proveedor || '';

    var btnMail = document.getElementById('btn-mr-mailto');
    if (btnMail) {
      btnMail.onclick = function () {
        var cuerpoResp = (document.getElementById('mr-respuesta')?.value || r.respuesta_proveedor || '').trim();
        var asunto = 'Respuesta a Hoja de Reclamación N° ' + r.numero_hoja + ' - Artesanitas Perú';
        var cuerpo = 'Estimado(a) ' + r.consumidor_nombre + ',\n\n' +
          'En atención a su Hoja de Reclamación Virtual N° ' + r.numero_hoja + ',\n\n' +
          'RESPUESTA DEL PROVEEDOR:\n' + (cuerpoResp || '[Redacta aquí la respuesta]') + '\n\n' +
          'Atentamente,\n' + (r.proveedor_razon_social || 'Artesanitas Perú');
        window.open('mailto:' + encodeURIComponent(r.consumidor_email) + '?subject=' + encodeURIComponent(asunto) + '&body=' + encodeURIComponent(cuerpo), '_blank');
      };
    }

    var btnWa = document.getElementById('btn-mr-whatsapp');
    if (btnWa) {
      var tel = String(r.consumidor_telefono || '').replace(/\D/g, '');
      var waNum = tel.length === 9 ? ('51' + tel) : tel;
      var msg = 'Hola ' + r.consumidor_nombre + ', te escribimos de Artesanitas Perú respecto a tu Hoja de Reclamación N° ' + r.numero_hoja + '.';
      btnWa.href = 'https://wa.me/' + encodeURIComponent(waNum) + '?text=' + encodeURIComponent(msg);
      btnWa.classList.toggle('hidden', !waNum);
    }

    var btnPdf = document.getElementById('btn-mr-pdf');
    if (btnPdf) {
      btnPdf.onclick = function () { imprimirHojaPdfAdmin(r); };
    }

    var evBox = document.getElementById('mr-evidencia-box');
    var evImg = document.getElementById('mr-evidencia-img');
    if (evBox && evImg) {
      if (r.tiene_evidencia && apiFetchRef) {
        evBox.classList.remove('hidden');
        evImg.src = '';
        try {
          var evRes = await apiFetchRef('/reclamaciones/' + encodeURIComponent(r.id) + '/evidencia');
          if (evRes.ok) {
            var blob = await evRes.blob();
            evidenciaBlobUrl = URL.createObjectURL(blob);
            evImg.src = evidenciaBlobUrl;
          } else {
            evBox.classList.add('hidden');
          }
        } catch {
          evBox.classList.add('hidden');
        }
      } else {
        evBox.classList.add('hidden');
      }
    }

    modal.classList.remove('hidden');
  }

  async function loadReclamaciones(apiFetch) {
    if (apiFetch) apiFetchRef = apiFetch;
    if (!apiFetchRef) return;
    try {
      var res = await apiFetchRef('/reclamaciones/admin');
      if (!res.ok) return;
      var data = await res.json();
      if (!data || !data.success) return;
      cacheReclamaciones = Array.isArray(data.reclamaciones) ? data.reclamaciones : [];
      renderProveedorConfig(data.proveedor || {});
      renderResumen(data.resumen || {});
      renderTabla();
    } catch (err) {
      console.error('Error cargando Libro de Reclamaciones:', err);
    }
  }

  function init(options) {
    if (options && options.apiFetch) apiFetchRef = options.apiFetch;
    if (options && options.storageKey) tokenKeyRef = options.storageKey;
    if (initialized) return;
    initialized = true;

    ['filtro-reclamacion-search', 'filtro-reclamacion-estado', 'filtro-reclamacion-tipo'].forEach(function (id) {
      var el = document.getElementById(id);
      if (el) {
        el.addEventListener(id === 'filtro-reclamacion-search' ? 'input' : 'change', renderTabla);
      }
    });

    var tbody = document.getElementById('reclamaciones-tbody');
    if (tbody) {
      tbody.addEventListener('click', function (ev) {
        var btnOpen = ev.target.closest('[data-rec-open]');
        if (btnOpen) {
          abrirModalReclamacion(btnOpen.dataset.recOpen);
          return;
        }
        var btnPdf = ev.target.closest('[data-rec-pdf]');
        if (btnPdf) {
          var found = cacheReclamaciones.find(function (x) { return Number(x.id) === Number(btnPdf.dataset.recPdf); });
          if (found) imprimirHojaPdfAdmin(found);
        }
      });
    }

    var cfgForm = document.getElementById('form-rec-config-fiscal');
    if (cfgForm) {
      cfgForm.addEventListener('submit', async function (ev) {
        ev.preventDefault();
        if (!apiFetchRef) return;
        var btn = document.getElementById('btn-rec-cfg-guardar');
        if (btn) btn.disabled = true;
        try {
          var res = await apiFetchRef('/reclamaciones/config', {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              razon_social: document.getElementById('rec-cfg-razon')?.value.trim() || '',
              ruc: document.getElementById('rec-cfg-ruc')?.value.trim() || '',
              direccion_fiscal: document.getElementById('rec-cfg-direccion')?.value.trim() || '',
              email_notif: document.getElementById('rec-cfg-email')?.value.trim() || ''
            })
          });
          var data = await res.json().catch(function () { return {}; });
          if (!res.ok || !data.success) {
            await global.LpsModal.alert(data.message || 'No se pudieron guardar los datos fiscales.', 'error');
            return;
          }
          renderProveedorConfig(data.proveedor || {});
          global.LpsModal.toast('Datos del proveedor actualizados en el Libro de Reclamaciones.', 'success');
        } catch {
          await global.LpsModal.alert('Error de conexión guardando datos fiscales.', 'error');
        } finally {
          if (btn) btn.disabled = false;
        }
      });
    }

    var btnExport = document.getElementById('btn-rec-export-xlsx');
    if (btnExport) {
      btnExport.addEventListener('click', async function () {
        try {
          var tok = localStorage.getItem(tokenKeyRef);
          if (!tok) return;
          var res = await fetch('/api/negocios/artesanitas/reclamaciones/admin/export.xlsx', {
            headers: { Authorization: 'Bearer ' + tok }
          });
          if (!res.ok) {
            await global.LpsModal.alert('No se pudo exportar el Excel del Libro de Reclamaciones.', 'error');
            return;
          }
          var blob = await res.blob();
          var url = URL.createObjectURL(blob);
          var a = document.createElement('a');
          a.href = url;
          a.download = 'libro_reclamaciones_artesanitas.xlsx';
          document.body.appendChild(a);
          a.click();
          a.remove();
          URL.revokeObjectURL(url);
        } catch {
          await global.LpsModal.alert('Error exportando archivo Excel.', 'error');
        }
      });
    }

    var modal = document.getElementById('modal-reclamacion-respuesta');
    function cerrarModal() {
      if (modal) modal.classList.add('hidden');
      if (evidenciaBlobUrl) {
        URL.revokeObjectURL(evidenciaBlobUrl);
        evidenciaBlobUrl = null;
      }
    }
    var btnCerrar = document.getElementById('btn-mr-cerrar');
    var btnCancelar = document.getElementById('btn-mr-cancelar');
    if (btnCerrar) btnCerrar.addEventListener('click', cerrarModal);
    if (btnCancelar) btnCancelar.addEventListener('click', cerrarModal);
    if (modal) {
      modal.addEventListener('click', function (ev) {
        if (ev.target === modal) cerrarModal();
      });
    }

    var respForm = document.getElementById('form-mr-respuesta');
    if (respForm) {
      respForm.addEventListener('submit', async function (ev) {
        ev.preventDefault();
        if (!apiFetchRef) return;
        var id = document.getElementById('mr-id')?.value;
        var estado = document.getElementById('mr-estado')?.value || 'respondido';
        var respuesta = document.getElementById('mr-respuesta')?.value.trim() || '';
        var btnSave = document.getElementById('btn-mr-guardar');
        if (btnSave) btnSave.disabled = true;

        try {
          var res = await apiFetchRef('/reclamaciones/' + encodeURIComponent(id) + '/responder', {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ estado: estado, respuesta_proveedor: respuesta })
          });
          var data = await res.json().catch(function () { return {}; });
          if (!res.ok || !data.success) {
            await global.LpsModal.alert(data.message || 'No se pudo guardar la respuesta.', 'error');
            return;
          }
          cerrarModal();
          var emailMsg = (data.emailResult && data.emailResult.sent)
            ? 'Respuesta guardada y enviada por correo al consumidor.'
            : 'Respuesta guardada. Recuerda enviarla también por Correo o WhatsApp si no usas Resend.';
          global.LpsModal.toast(emailMsg, 'success');
          await loadReclamaciones();
        } catch {
          await global.LpsModal.alert('Error de conexión al guardar la respuesta.', 'error');
        } finally {
          if (btnSave) btnSave.disabled = false;
        }
      });
    }
  }

  if (global.LpsErp && typeof global.LpsErp.registerModule === 'function') {
    global.LpsErp.registerModule('reclamaciones', {
      init: init,
      load: loadReclamaciones,
      getProveedor: function () { return proveedorCache; }
    });
  }
})(window);
