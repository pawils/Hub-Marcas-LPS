// server/utils/email.service.js — Notificaciones por correo (Resend API opcional)
const logger = require('./logger');

function escapeHtml(str) {
  return String(str == null ? '' : str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function fmtFechaLima(value) {
  if (!value) return '—';
  return new Date(value).toLocaleString('es-PE', {
    timeZone: 'America/Lima',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
}

function fmtFechaSoloLima(ymd) {
  if (!ymd) return '—';
  const str = String(ymd).slice(0, 10);
  const parts = str.split('-');
  if (parts.length !== 3) return str;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

async function sendResendEmail(payload) {
  if (!process.env.RESEND_API_KEY) {
    return { sent: false, mode: 'skipped_no_api_key' };
  }
  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(payload)
    });
    if (!res.ok) {
      const txt = await res.text().catch(() => '');
      logger.error('Error en respuesta de Resend API', { status: res.status, body: txt.slice(0, 200) });
      return { sent: false, mode: 'resend_http_error' };
    }
    return { sent: true, mode: 'resend' };
  } catch (err) {
    logger.error('Error enviando correo con Resend', { error: err.message });
    return { sent: false, mode: 'network_error' };
  }
}

async function sendNegocioInscripcionEmail(payload) {
  if (!process.env.RESEND_API_KEY) {
    logger.info('Email omitido (RESEND_API_KEY no configurada)', { to: payload.to, taller: payload.tallerNombre });
    return { sent: false, mode: 'skipped_no_api_key' };
  }
  return sendResendEmail({
    from: process.env.EMAIL_FROM || 'notificaciones@lospilares.pe',
    to: [payload.to],
    subject: `Nueva inscripción a taller: ${payload.tallerNombre}`,
    html: `<p><strong>Participante:</strong> ${escapeHtml(payload.nombre)} (${escapeHtml(payload.edad)} años)</p>
           <p><strong>WhatsApp:</strong> ${escapeHtml(payload.whatsapp)}</p>
           <p><strong>Taller:</strong> ${escapeHtml(payload.tallerNombre)}</p>`
  });
}

async function sendHojaReclamacionRegistradaEmail({ consumidorEmail, adminEmail, negocioNombre, hoja }) {
  if (!process.env.RESEND_API_KEY) {
    logger.info('Email Libro de Reclamaciones omitido (RESEND_API_KEY no configurada)', {
      numero_hoja: hoja?.numero_hoja,
      consumidorEmail
    });
    return { sent: false, mode: 'skipped_no_api_key' };
  }

  const fromEmail = process.env.EMAIL_FROM || 'notificaciones@lospilares.pe';
  const marca = escapeHtml(negocioNombre || hoja.proveedor_razon_social || 'Artesanitas Perú');
  const tipoBien = hoja.tipo_bien === 'servicio' ? 'SERVICIO' : 'PRODUCTO';
  const tipoRec = hoja.tipo_reclamacion === 'queja' ? 'QUEJA (2)' : 'RECLAMO (1)';
  const fechaReg = fmtFechaLima(hoja.created_at || new Date());
  const fechaLim = fmtFechaSoloLima(hoja.fecha_limite_respuesta);

  const htmlAnexo = `
    <div style="font-family:Arial,Helvetica,sans-serif;max-width:680px;margin:0 auto;color:#2D241E;border:1px solid #D5C9BD;border-radius:12px;overflow:hidden;">
      <div style="background:#4A3C31;color:#FFFFFF;padding:18px 22px;">
        <div style="font-size:11px;letter-spacing:1px;text-transform:uppercase;color:#F2B899;">Libro de Reclamaciones Virtual · Anexo I Indecopi</div>
        <h2 style="margin:4px 0 0;font-size:20px;">Hoja de Reclamación N° ${escapeHtml(hoja.numero_hoja)}</h2>
        <div style="font-size:12px;margin-top:4px;opacity:0.9;">Fecha y hora de registro: ${escapeHtml(fechaReg)} · Plazo máximo de respuesta (15 días hábiles improrrogables): <strong>${escapeHtml(fechaLim)}</strong></div>
      </div>
      <div style="padding:20px 22px;font-size:13px;line-height:1.5;background:#FFFFFF;">
        <h3 style="margin:0 0 8px;font-size:13px;text-transform:uppercase;color:#4A3C31;border-bottom:1px solid #EBE5DE;padding-bottom:4px;">1. Identificación del Proveedor</h3>
        <p style="margin:4px 0;"><strong>Razón Social / Titular:</strong> ${escapeHtml(hoja.proveedor_razon_social)}</p>
        <p style="margin:4px 0;"><strong>RUC:</strong> ${escapeHtml(hoja.proveedor_ruc || 'No especificado')} · <strong>Establecimiento:</strong> ${escapeHtml(hoja.proveedor_codigo_est || '0001-VIRTUAL')}</p>
        <p style="margin:4px 0 14px;"><strong>Domicilio / Canal:</strong> ${escapeHtml(hoja.proveedor_direccion)}</p>

        <h3 style="margin:0 0 8px;font-size:13px;text-transform:uppercase;color:#4A3C31;border-bottom:1px solid #EBE5DE;padding-bottom:4px;">2. Identificación del Consumidor Reclamante</h3>
        <p style="margin:4px 0;"><strong>Nombre:</strong> ${escapeHtml(hoja.consumidor_nombre)}</p>
        <p style="margin:4px 0;"><strong>Documento:</strong> ${escapeHtml(hoja.consumidor_tipo_doc)} ${escapeHtml(hoja.consumidor_num_doc)} · <strong>Teléfono:</strong> ${escapeHtml(hoja.consumidor_telefono)}</p>
        <p style="margin:4px 0;"><strong>Correo:</strong> ${escapeHtml(hoja.consumidor_email)} · <strong>Domicilio:</strong> ${escapeHtml(hoja.consumidor_domicilio)}</p>
        ${hoja.es_menor_edad ? `<p style="margin:4px 0;"><strong>Padre / Madre / Apoderado:</strong> ${escapeHtml(hoja.apoderado_nombre || '')} (${escapeHtml(hoja.apoderado_documento || '—')})</p>` : ''}
        ${hoja.codigo_pedido_ref ? `<p style="margin:4px 0;"><strong>Pedido de referencia:</strong> ${escapeHtml(hoja.codigo_pedido_ref)}</p>` : ''}

        <h3 style="margin:14px 0 8px;font-size:13px;text-transform:uppercase;color:#4A3C31;border-bottom:1px solid #EBE5DE;padding-bottom:4px;">3. Identificación del Bien Contratado</h3>
        <p style="margin:4px 0;"><strong>Tipo:</strong> ${tipoBien} · <strong>Monto reclamado:</strong> S/ ${Number(hoja.monto_reclamado || 0).toFixed(2)}</p>
        <p style="margin:4px 0 14px;"><strong>Descripción:</strong> ${escapeHtml(hoja.descripcion_bien)}</p>

        <h3 style="margin:0 0 8px;font-size:13px;text-transform:uppercase;color:#4A3C31;border-bottom:1px solid #EBE5DE;padding-bottom:4px;">4. Detalle de la Reclamación y Pedido del Consumidor</h3>
        <p style="margin:4px 0;"><strong>Tipo de registro:</strong> ${tipoRec}</p>
        <p style="margin:4px 0;"><strong>Detalle:</strong> ${escapeHtml(hoja.detalle_reclamacion)}</p>
        <p style="margin:4px 0 14px;"><strong>Pedido:</strong> ${escapeHtml(hoja.pedido_consumidor)}</p>

        <div style="background:#F9F6F0;border:1px solid #D5C9BD;border-radius:8px;padding:12px;font-size:11px;color:#5A4B3E;">
          <p style="margin:0 0 4px;"><strong>(1) RECLAMO:</strong> Disconformidad relacionada a los productos o servicios.</p>
          <p style="margin:0 0 4px;"><strong>(2) QUEJA:</strong> Disconformidad no relacionada a los productos o servicios; o, malestar o descontento respecto a la atención al público.</p>
          <p style="margin:0 0 4px;">• La formulación del reclamo no impide acudir a otras vías de solución de controversias ni es requisito previo para interponer una denuncia ante el INDECOPI.</p>
          <p style="margin:0;">• El proveedor debe dar respuesta al reclamo o queja en un plazo no mayor a quince (15) días hábiles, el cual es improrrogable.</p>
        </div>
      </div>
    </div>`;

  const consumidorResult = consumidorEmail
    ? await sendResendEmail({
        from: fromEmail,
        to: [consumidorEmail],
        reply_to: adminEmail || undefined,
        subject: `Constancia de Hoja de Reclamación Virtual N° ${hoja.numero_hoja} - ${negocioNombre || 'Artesanitas Perú'}`,
        html: `<p style="font-family:Arial,sans-serif;font-size:13px;color:#4A3C31;">Estimado(a) ${escapeHtml(hoja.consumidor_nombre)}, adjuntamos la copia automática de su Hoja de Reclamación registrada ante <strong>${marca}</strong>.</p>${htmlAnexo}`
      })
    : { sent: false, mode: 'missing_consumer_email' };

  if (adminEmail) {
    await sendResendEmail({
      from: fromEmail,
      to: [adminEmail],
      reply_to: consumidorEmail || undefined,
      subject: `[URGENTE INDECOPI] Nueva Hoja de Reclamación ${hoja.numero_hoja} (${hoja.tipo_reclamacion.toUpperCase()})`,
      html: `<p style="font-family:Arial,sans-serif;font-size:13px;color:#991B1B;"><strong>Alerta legal (15 días hábiles improrrogables):</strong> Se ha registrado una nueva hoja en el Libro de Reclamaciones Virtual. Fecha límite de respuesta: <strong>${escapeHtml(fechaLim)}</strong>.</p>${htmlAnexo}`
    });
  }

  return consumidorResult;
}

async function sendRespuestaReclamacionEmail({ consumidorEmail, adminEmail, negocioNombre, hoja }) {
  if (!process.env.RESEND_API_KEY) {
    logger.info('Email de respuesta Libro de Reclamaciones omitido (RESEND_API_KEY no configurada)', {
      numero_hoja: hoja?.numero_hoja,
      consumidorEmail
    });
    return { sent: false, mode: 'skipped_no_api_key' };
  }
  if (!consumidorEmail) {
    return { sent: false, mode: 'missing_consumer_email' };
  }

  const fromEmail = process.env.EMAIL_FROM || 'notificaciones@lospilares.pe';
  const fechaResp = fmtFechaLima(hoja.fecha_respuesta || new Date());

  return sendResendEmail({
    from: fromEmail,
    to: [consumidorEmail],
    reply_to: adminEmail || undefined,
    subject: `Respuesta a Hoja de Reclamación N° ${hoja.numero_hoja} - ${negocioNombre || 'Artesanitas Perú'}`,
    html: `
      <div style="font-family:Arial,Helvetica,sans-serif;max-width:660px;margin:0 auto;color:#2D241E;border:1px solid #D5C9BD;border-radius:12px;overflow:hidden;">
        <div style="background:#007A78;color:#FFFFFF;padding:18px 22px;">
          <div style="font-size:11px;letter-spacing:1px;text-transform:uppercase;opacity:0.9;">Respuesta Formal del Proveedor · Ley N° 31435</div>
          <h2 style="margin:4px 0 0;font-size:20px;">Hoja de Reclamación N° ${escapeHtml(hoja.numero_hoja)}</h2>
          <div style="font-size:12px;margin-top:4px;">Fecha de comunicación de la respuesta: ${escapeHtml(fechaResp)}</div>
        </div>
        <div style="padding:20px 22px;font-size:13px;line-height:1.6;background:#FFFFFF;">
          <p style="margin:0 0 12px;">Estimado(a) <strong>${escapeHtml(hoja.consumidor_nombre)}</strong>,</p>
          <p style="margin:0 0 12px;">En atención a su ${escapeHtml(hoja.tipo_reclamacion || 'reclamo')} registrado en nuestro Libro de Reclamaciones Virtual de <strong>${escapeHtml(hoja.proveedor_razon_social || negocioNombre || 'Artesanitas Perú')}</strong>, remitimos las acciones adoptadas y respuesta formal:</p>
          <div style="background:#F9F6F0;border-left:4px solid #007A78;padding:14px 16px;border-radius:6px;white-space:pre-line;margin-bottom:16px;">${escapeHtml(hoja.respuesta_proveedor || '')}</div>
          <p style="font-size:12px;color:#6B5D50;margin:0;">También puede consultar e imprimir su Hoja de Reclamación completa con esta respuesta en nuestro portal ingresando su número de hoja (${escapeHtml(hoja.numero_hoja)}) y su documento (${escapeHtml(hoja.consumidor_num_doc)}).</p>
        </div>
      </div>`
  });
}

module.exports = {
  sendNegocioInscripcionEmail,
  sendHojaReclamacionRegistradaEmail,
  sendRespuestaReclamacionEmail
};
