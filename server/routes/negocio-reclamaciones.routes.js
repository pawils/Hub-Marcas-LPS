// server/routes/negocio-reclamaciones.routes.js
// Libro de Reclamaciones Virtual (Normativa Indecopi: Ley N° 29571, D.S. N° 011-2011-PCM, Ley N° 31435 y D.S. N° 101-2022-PCM)
const express = require('express');
const router = express.Router({ mergeParams: true });
const multer = require('multer');
const ExcelJS = require('exceljs');
const { rateLimit, ipKeyGenerator } = require('express-rate-limit');
const pool = require('../db.config');
const logger = require('../utils/logger');
const emailService = require('../utils/email.service');
const { notifyPushSubscribers } = require('../utils/web-push.service');
const { resolveNegocioSlug, requireNegocioAuth } = require('../middleware/negocio-auth.middleware');
const { isSafeImageMime, setSafeBinaryHeaders } = require('../utils/security');

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (!isSafeImageMime(file.mimetype)) {
      return cb(new Error('La evidencia debe ser una imagen válida (JPG, PNG, WEBP, GIF o HEIC).'));
    }
    cb(null, true);
  }
});

function uploadEvidencia(req, res, next) {
  upload.single('evidencia')(req, res, (err) => {
    if (err) {
      const message = err.code === 'LIMIT_FILE_SIZE'
        ? 'La imagen de evidencia no debe pesar más de 5MB.'
        : err.message || 'Error al adjuntar la imagen.';
      return res.status(400).json({ success: false, message });
    }
    next();
  });
}

const createClaimLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 8,
  message: { success: false, message: 'Demasiados registros de reclamo desde esta IP. Intenta en 15 minutos.' },
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: ipKeyGenerator
});

const consultClaimLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  message: { success: false, message: 'Demasiadas consultas. Intenta en unos minutos.' },
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: ipKeyGenerator
});

router.param('negocioSlug', resolveNegocioSlug);

// Feriados nacionales fijos del Perú (MM-DD) para cómputo de 15 días hábiles improrrogables (Ley N° 31435)
const FERIADOS_PERU_MMDD = new Set([
  '01-01', // Año Nuevo
  '05-01', // Día del Trabajo
  '06-07', // Batalla de Arica y Día de la Bandera
  '06-29', // San Pedro y San Pablo
  '07-23', // Día de la Fuerza Aérea del Perú
  '07-28', // Fiestas Patrias
  '07-29', // Fiestas Patrias
  '08-06', // Batalla de Junín
  '08-30', // Santa Rosa de Lima
  '10-08', // Combate de Angamos
  '11-01', // Todos los Santos
  '12-08', // Inmaculada Concepción
  '12-09', // Batalla de Ayacucho
  '12-25'  // Navidad
]);

function getLimaYmd(date = new Date()) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Lima',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).formatToParts(date);
  const y = parts.find((p) => p.type === 'year')?.value || '2026';
  const m = parts.find((p) => p.type === 'month')?.value || '01';
  const d = parts.find((p) => p.type === 'day')?.value || '01';
  return `${y}-${m}-${d}`;
}

function esDiaHabilPeru(utcMidnightDate) {
  const dow = utcMidnightDate.getUTCDay();
  if (dow === 0 || dow === 6) return false;
  const mmdd = utcMidnightDate.toISOString().slice(5, 10);
  return !FERIADOS_PERU_MMDD.has(mmdd);
}

// El plazo de 15 días hábiles se computa a partir del día siguiente de la presentación
function calcularFechaLimite15DiasHabiles(baseDate = new Date()) {
  const startYmd = getLimaYmd(baseDate);
  const cursor = new Date(`${startYmd}T00:00:00Z`);
  let counted = 0;
  let guard = 0;
  while (counted < 15 && guard < 60) {
    cursor.setUTCDate(cursor.getUTCDate() + 1);
    if (esDiaHabilPeru(cursor)) {
      counted++;
    }
    guard++;
  }
  return cursor.toISOString().slice(0, 10);
}

function calcularDiasHabilesRestantes(fechaLimiteYmd, refDate = new Date()) {
  if (!fechaLimiteYmd) return 0;
  const limStr = String(fechaLimiteYmd).slice(0, 10);
  const todayStr = getLimaYmd(refDate);
  if (todayStr === limStr) return 0;

  const today = new Date(`${todayStr}T00:00:00Z`);
  const limit = new Date(`${limStr}T00:00:00Z`);
  if (Number.isNaN(limit.getTime())) return 0;

  let count = 0;
  let guard = 0;
  if (limit > today) {
    const cursor = new Date(today);
    while (cursor < limit && guard < 60) {
      cursor.setUTCDate(cursor.getUTCDate() + 1);
      if (esDiaHabilPeru(cursor)) count++;
      guard++;
    }
    return count;
  }

  const cursor = new Date(limit);
  while (cursor < today && guard < 365) {
    cursor.setUTCDate(cursor.getUTCDate() + 1);
    if (esDiaHabilPeru(cursor)) count--;
    guard++;
  }
  return count;
}

// node-postgres entrega las columnas DATE como objetos Date a medianoche LOCAL:
// String(date).slice(0, 10) producía "Fri Jan 15" (sin año) y 0 días restantes.
function toYmd(value) {
  if (!value) return '';
  if (value instanceof Date) {
    if (Number.isNaN(value.getTime())) return '';
    const y = value.getFullYear();
    const m = String(value.getMonth() + 1).padStart(2, '0');
    const d = String(value.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }
  return String(value).slice(0, 10);
}

function sanitizeText(val) {
  return String(val == null ? '' : val).trim();
}

function neutralizeFormula(val) {
  const s = val === null || val === undefined ? '' : String(val);
  return /^[=+\-@\t]/.test(s) ? `'${s}` : s;
}

function normalizeNumeroHoja(input) {
  const raw = sanitizeText(input).toUpperCase().replace(/\s+/g, '');
  if (!raw) return '';
  const matchFull = raw.match(/^0*(\d+)-(\d{4})$/);
  if (matchFull) {
    return `${matchFull[1].padStart(9, '0')}-${matchFull[2]}`;
  }
  const matchNumOnly = raw.match(/^0*(\d+)$/);
  if (matchNumOnly) {
    const year = getLimaYmd().slice(0, 4);
    return `${matchNumOnly[1].padStart(9, '0')}-${year}`;
  }
  return raw;
}

async function fetchProveedorPublico(negocioId, client = pool) {
  const { rows } = await client.query(
    `SELECT id, slug, nombre, razon_social, ruc, direccion_fiscal, codigo_establecimiento, email_notif, whatsapp_contacto, subdominio
     FROM negocios
     WHERE id = $1`,
    [negocioId]
  );
  const n = rows[0] || {};
  return {
    nombre_comercial: n.nombre || 'Artesanitas Perú',
    razon_social: sanitizeText(n.razon_social) || n.nombre || 'Artesanitas Perú',
    ruc: sanitizeText(n.ruc),
    direccion_fiscal:
      sanitizeText(n.direccion_fiscal) ||
      'Trujillo, La Libertad, Perú · Establecimiento Virtual: https://artesanitas.lospilares.pe',
    codigo_establecimiento: sanitizeText(n.codigo_establecimiento) || '0001-VIRTUAL',
    email_notif: sanitizeText(n.email_notif) || 'artesanitas.pe@gmail.com',
    whatsapp_contacto: sanitizeText(n.whatsapp_contacto) || '51929938466',
    subdominio: sanitizeText(n.subdominio) || 'artesanitas.lospilares.pe'
  };
}

function mapHojaPublic(row) {
  return {
    id: row.id,
    numero_hoja: row.numero_hoja,
    anio: row.anio,
    correlativo: row.correlativo,
    proveedor_razon_social: row.proveedor_razon_social,
    proveedor_ruc: row.proveedor_ruc || '',
    proveedor_direccion: row.proveedor_direccion,
    proveedor_codigo_est: row.proveedor_codigo_est || '0001-VIRTUAL',
    consumidor_nombre: row.consumidor_nombre,
    consumidor_domicilio: row.consumidor_domicilio,
    consumidor_tipo_doc: row.consumidor_tipo_doc,
    consumidor_num_doc: row.consumidor_num_doc,
    consumidor_telefono: row.consumidor_telefono,
    consumidor_email: row.consumidor_email,
    es_menor_edad: Boolean(row.es_menor_edad),
    apoderado_nombre: row.apoderado_nombre || '',
    apoderado_documento: row.apoderado_documento || '',
    codigo_pedido_ref: row.codigo_pedido_ref || '',
    tipo_bien: row.tipo_bien,
    monto_reclamado: Number(row.monto_reclamado || 0),
    descripcion_bien: row.descripcion_bien,
    tipo_reclamacion: row.tipo_reclamacion,
    detalle_reclamacion: row.detalle_reclamacion,
    pedido_consumidor: row.pedido_consumidor,
    acepta_declaracion: Boolean(row.acepta_declaracion),
    tiene_evidencia: Boolean(row.tiene_evidencia),
    estado: row.estado,
    fecha_limite_respuesta: toYmd(row.fecha_limite_respuesta),
    dias_habiles_restantes: calcularDiasHabilesRestantes(toYmd(row.fecha_limite_respuesta)),
    respuesta_proveedor: row.respuesta_proveedor || '',
    fecha_respuesta: row.fecha_respuesta || null,
    respondido_por: row.respondido_por || '',
    created_at: row.created_at,
    updated_at: row.updated_at
  };
}

// 1. GET /:negocioSlug/reclamaciones/proveedor — Datos fiscales del proveedor (Anexo I)
router.get('/:negocioSlug/reclamaciones/proveedor', async (req, res) => {
  try {
    const proveedor = await fetchProveedorPublico(req.negocio.id);
    return res.json({ success: true, proveedor });
  } catch (error) {
    logger.error('Libro Reclamaciones: error cargando datos de proveedor', { error: error.message });
    return res.status(500).json({ success: false, message: 'No se pudo cargar la información del proveedor.' });
  }
});

// 2. POST /:negocioSlug/reclamaciones — Registrar Hoja de Reclamación Virtual (Público)
router.post('/:negocioSlug/reclamaciones', createClaimLimiter, uploadEvidencia, async (req, res) => {
  const b = req.body || {};
  const consumidorNombre = sanitizeText(b.consumidor_nombre).slice(0, 160);
  const consumidorDomicilio = sanitizeText(b.consumidor_domicilio).slice(0, 240);
  const consumidorTipoDoc = sanitizeText(b.consumidor_tipo_doc || 'DNI').toUpperCase();
  const consumidorNumDoc = sanitizeText(b.consumidor_num_doc).slice(0, 25);
  const consumidorTelefono = sanitizeText(b.consumidor_telefono).slice(0, 30);
  const consumidorEmail = sanitizeText(b.consumidor_email).toLowerCase().slice(0, 160);
  const esMenorEdad = b.es_menor_edad === true || b.es_menor_edad === 'true' || b.es_menor_edad === '1';
  const apoderadoNombre = sanitizeText(b.apoderado_nombre).slice(0, 160);
  const apoderadoDocumento = sanitizeText(b.apoderado_documento).slice(0, 40);
  const codigoPedidoRef = sanitizeText(b.codigo_pedido_ref).toUpperCase().slice(0, 40);
  const tipoBien = sanitizeText(b.tipo_bien).toLowerCase();
  const montoRaw = b.monto_reclamado === '' || b.monto_reclamado == null ? 0 : Number(b.monto_reclamado);
  const descripcionBien = sanitizeText(b.descripcion_bien).slice(0, 1500);
  const tipoReclamacion = sanitizeText(b.tipo_reclamacion).toLowerCase();
  const detalleReclamacion = sanitizeText(b.detalle_reclamacion).slice(0, 4000);
  const pedidoConsumidor = sanitizeText(b.pedido_consumidor).slice(0, 2500);
  const aceptaDeclaracion = b.acepta_declaracion === true || b.acepta_declaracion === 'true' || b.acepta_declaracion === '1';

  if (consumidorNombre.length < 3) {
    return res.status(400).json({ success: false, message: 'Ingresa tus nombres y apellidos completos.' });
  }
  if (!['DNI', 'CE', 'PASAPORTE', 'RUC'].includes(consumidorTipoDoc)) {
    return res.status(400).json({ success: false, message: 'Tipo de documento inválido.' });
  }
  if (consumidorTipoDoc === 'DNI' && !/^\d{8}$/.test(consumidorNumDoc)) {
    return res.status(400).json({ success: false, message: 'El número de DNI debe tener exactamente 8 dígitos.' });
  }
  if (!/^[A-Za-z0-9-]{5,20}$/.test(consumidorNumDoc)) {
    return res.status(400).json({ success: false, message: 'Ingresa un número de documento válido.' });
  }
  if (consumidorDomicilio.length < 5) {
    return res.status(400).json({ success: false, message: 'Ingresa tu domicilio completo (dirección, distrito, provincia).' });
  }
  if (!/^[\d+\s()-]{6,25}$/.test(consumidorTelefono)) {
    return res.status(400).json({ success: false, message: 'Ingresa un número de teléfono o celular válido.' });
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(consumidorEmail)) {
    return res.status(400).json({ success: false, message: 'Ingresa un correo electrónico válido para enviarte la constancia.' });
  }
  if (esMenorEdad && apoderadoNombre.length < 3) {
    return res.status(400).json({ success: false, message: 'Para menores de edad es obligatorio consignar el nombre del padre, madre o representante.' });
  }
  if (!['producto', 'servicio'].includes(tipoBien)) {
    return res.status(400).json({ success: false, message: 'Selecciona si el bien contratado es Producto o Servicio.' });
  }
  if (!Number.isFinite(montoRaw) || montoRaw < 0 || montoRaw > 999999) {
    return res.status(400).json({ success: false, message: 'El monto reclamado es inválido.' });
  }
  if (descripcionBien.length < 3) {
    return res.status(400).json({ success: false, message: 'Describe brevemente el producto o servicio adquirido.' });
  }
  if (!['reclamo', 'queja'].includes(tipoReclamacion)) {
    return res.status(400).json({ success: false, message: 'Selecciona si estás presentando un Reclamo o una Queja.' });
  }
  if (detalleReclamacion.length < 10) {
    return res.status(400).json({ success: false, message: 'Detalla claramente los hechos de tu reclamo o queja (mínimo 10 caracteres).' });
  }
  if (pedidoConsumidor.length < 5) {
    return res.status(400).json({ success: false, message: 'Indica cuál es tu pedido o solución esperada.' });
  }
  if (!aceptaDeclaracion) {
    return res.status(400).json({ success: false, message: 'Debes confirmar la conformidad y veracidad de los datos registrados.' });
  }

  let client;
  try {
    client = await pool.connect();
    await client.query('BEGIN');

    // Bloqueo de fila del negocio para asignar correlativo anual sin colisiones
    const { rows: negRows } = await client.query(
      `SELECT id, nombre, razon_social, ruc, direccion_fiscal, codigo_establecimiento, email_notif
       FROM negocios
       WHERE id = $1
       FOR UPDATE`,
      [req.negocio.id]
    );
    const neg = negRows[0] || req.negocio;
    const proveedorRazon = sanitizeText(neg.razon_social) || neg.nombre || 'Artesanitas Perú';
    const proveedorRuc = sanitizeText(neg.ruc);
    const proveedorDir =
      sanitizeText(neg.direccion_fiscal) ||
      'Trujillo, La Libertad, Perú · Establecimiento Virtual: https://artesanitas.lospilares.pe';
    const proveedorCodEst = sanitizeText(neg.codigo_establecimiento) || '0001-VIRTUAL';

    const now = new Date();
    const anio = Number(getLimaYmd(now).slice(0, 4)) || 2026;
    const { rows: seqRows } = await client.query(
      `SELECT COALESCE(MAX(correlativo), 0)::int + 1 AS next_seq
       FROM negocio_reclamaciones
       WHERE negocio_id = $1 AND anio = $2`,
      [req.negocio.id, anio]
    );
    const correlativo = Number(seqRows[0]?.next_seq || 1);
    const numeroHoja = `${String(correlativo).padStart(9, '0')}-${anio}`;
    const fechaLimite = calcularFechaLimite15DiasHabiles(now);

    const ipOrigen = String(req.ip || '').slice(0, 64);
    const userAgent = String(req.headers['user-agent'] || '').slice(0, 255);
    const evMime = req.file ? req.file.mimetype : null;
    const evData = req.file ? req.file.buffer : null;

    const { rows: inserted } = await client.query(
      `INSERT INTO negocio_reclamaciones (
         negocio_id, numero_hoja, anio, correlativo,
         proveedor_razon_social, proveedor_ruc, proveedor_direccion, proveedor_codigo_est,
         consumidor_nombre, consumidor_domicilio, consumidor_tipo_doc, consumidor_num_doc,
         consumidor_telefono, consumidor_email, es_menor_edad, apoderado_nombre, apoderado_documento,
         codigo_pedido_ref, tipo_bien, monto_reclamado, descripcion_bien,
         tipo_reclamacion, detalle_reclamacion, pedido_consumidor, acepta_declaracion,
         evidencia_mime, evidencia_data, estado, fecha_limite_respuesta,
         ip_origen, user_agent
       ) VALUES (
         $1, $2, $3, $4,
         $5, $6, $7, $8,
         $9, $10, $11, $12,
         $13, $14, $15, $16, $17,
         $18, $19, $20, $21,
         $22, $23, $24, $25,
         $26, $27, 'pendiente', $28,
         $29, $30
       )
       RETURNING id, numero_hoja, anio, correlativo,
                 proveedor_razon_social, proveedor_ruc, proveedor_direccion, proveedor_codigo_est,
                 consumidor_nombre, consumidor_domicilio, consumidor_tipo_doc, consumidor_num_doc,
                 consumidor_telefono, consumidor_email, es_menor_edad, apoderado_nombre, apoderado_documento,
                 codigo_pedido_ref, tipo_bien, monto_reclamado, descripcion_bien,
                 tipo_reclamacion, detalle_reclamacion, pedido_consumidor, acepta_declaracion,
                 (evidencia_data IS NOT NULL) AS tiene_evidencia,
                 estado, fecha_limite_respuesta, respuesta_proveedor, fecha_respuesta, respondido_por,
                 created_at, updated_at`,
      [
        req.negocio.id,
        numeroHoja,
        anio,
        correlativo,
        proveedorRazon,
        proveedorRuc || null,
        proveedorDir,
        proveedorCodEst,
        consumidorNombre,
        consumidorDomicilio,
        consumidorTipoDoc,
        consumidorNumDoc,
        consumidorTelefono,
        consumidorEmail,
        esMenorEdad,
        esMenorEdad ? apoderadoNombre : null,
        esMenorEdad ? (apoderadoDocumento || null) : null,
        codigoPedidoRef || null,
        tipoBien,
        montoRaw.toFixed(2),
        descripcionBien,
        tipoReclamacion,
        detalleReclamacion,
        pedidoConsumidor,
        aceptaDeclaracion,
        evMime,
        evData,
        fechaLimite,
        ipOrigen,
        userAgent
      ]
    );

    await client.query('COMMIT');
    const hoja = mapHojaPublic(inserted[0]);

    emailService
      .sendHojaReclamacionRegistradaEmail({
        consumidorEmail,
        adminEmail: neg.email_notif || req.negocio.email_notif,
        negocioNombre: req.negocio.nombre,
        hoja
      })
      .catch(() => {});

    notifyPushSubscribers({
      negocioId: req.negocio.id,
      rol: 'admin',
      title: `Libro de Reclamaciones · ${hoja.numero_hoja}`,
      body: `${hoja.tipo_reclamacion.toUpperCase()} de ${hoja.consumidor_nombre}. Plazo 15 días hábiles: ${hoja.fecha_limite_respuesta}`,
      url: '/registros#reclamaciones'
    }).catch(() => {});

    logger.info('Libro Reclamaciones: hoja registrada', {
      negocio: req.negocio.slug,
      numero_hoja: hoja.numero_hoja,
      tipo: hoja.tipo_reclamacion
    });

    return res.status(201).json({ success: true, hoja });
  } catch (error) {
    if (client) await client.query('ROLLBACK').catch(() => {});
    logger.error('Libro Reclamaciones: error registrando hoja', { error: error.message });
    return res.status(500).json({ success: false, message: 'No se pudo registrar la Hoja de Reclamación. Intenta nuevamente.' });
  } finally {
    if (client) client.release();
  }
});

// 3. GET /:negocioSlug/reclamaciones/consulta — Consultar Hoja de Reclamación por N° de Hoja + Documento
router.get('/:negocioSlug/reclamaciones/consulta', consultClaimLimiter, async (req, res) => {
  const numHoja = normalizeNumeroHoja(req.query.numero_hoja);
  const numDoc = sanitizeText(req.query.num_doc);

  if (!numHoja || !numDoc) {
    return res.status(400).json({ success: false, message: 'Ingresa el N° de Hoja de Reclamación y tu número de documento.' });
  }

  try {
    const { rows } = await pool.query(
      `SELECT id, numero_hoja, anio, correlativo,
              proveedor_razon_social, proveedor_ruc, proveedor_direccion, proveedor_codigo_est,
              consumidor_nombre, consumidor_domicilio, consumidor_tipo_doc, consumidor_num_doc,
              consumidor_telefono, consumidor_email, es_menor_edad, apoderado_nombre, apoderado_documento,
              codigo_pedido_ref, tipo_bien, monto_reclamado, descripcion_bien,
              tipo_reclamacion, detalle_reclamacion, pedido_consumidor, acepta_declaracion,
              (evidencia_data IS NOT NULL) AS tiene_evidencia,
              estado, fecha_limite_respuesta, respuesta_proveedor, fecha_respuesta, respondido_por,
              created_at, updated_at
       FROM negocio_reclamaciones
       WHERE negocio_id = $1
         AND UPPER(numero_hoja) = $2
         AND LOWER(TRIM(consumidor_num_doc)) = LOWER(TRIM($3))
       LIMIT 1`,
      [req.negocio.id, numHoja, numDoc]
    );

    if (rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'No encontramos ninguna Hoja de Reclamación con ese número y documento.'
      });
    }

    return res.json({ success: true, hoja: mapHojaPublic(rows[0]) });
  } catch (error) {
    logger.error('Libro Reclamaciones: error en consulta pública', { error: error.message });
    return res.status(500).json({ success: false, message: 'No se pudo consultar la Hoja de Reclamación.' });
  }
});

// 4. GET /:negocioSlug/reclamaciones/admin — Listado y KPIs para el Panel Administrativo
router.get('/:negocioSlug/reclamaciones/admin', requireNegocioAuth, async (req, res) => {
  try {
    const proveedor = await fetchProveedorPublico(req.negocio.id);
    const { rows } = await pool.query(
      `SELECT id, numero_hoja, anio, correlativo,
              proveedor_razon_social, proveedor_ruc, proveedor_direccion, proveedor_codigo_est,
              consumidor_nombre, consumidor_domicilio, consumidor_tipo_doc, consumidor_num_doc,
              consumidor_telefono, consumidor_email, es_menor_edad, apoderado_nombre, apoderado_documento,
              codigo_pedido_ref, tipo_bien, monto_reclamado, descripcion_bien,
              tipo_reclamacion, detalle_reclamacion, pedido_consumidor, acepta_declaracion,
              (evidencia_data IS NOT NULL) AS tiene_evidencia,
              estado, fecha_limite_respuesta, respuesta_proveedor, fecha_respuesta, respondido_por,
              created_at, updated_at
       FROM negocio_reclamaciones
       WHERE negocio_id = $1
       ORDER BY created_at DESC`,
      [req.negocio.id]
    );

    const reclamaciones = rows.map(mapHojaPublic);
    const pendientes = reclamaciones.filter((r) => r.estado !== 'respondido').length;
    const porVencer = reclamaciones.filter((r) => r.estado !== 'respondido' && r.dias_habiles_restantes <= 5).length;
    const respondidos = reclamaciones.filter((r) => r.estado === 'respondido').length;

    return res.json({
      success: true,
      proveedor,
      resumen: {
        total: reclamaciones.length,
        pendientes,
        por_vencer: porVencer,
        respondidos
      },
      reclamaciones
    });
  } catch (error) {
    logger.error('Libro Reclamaciones: error listando admin', { error: error.message });
    return res.status(500).json({ success: false, message: 'Error cargando el Libro de Reclamaciones.' });
  }
});

// 5. PATCH /:negocioSlug/reclamaciones/config — Guardar Razón Social, RUC, Domicilio y Correo de Notificación
router.patch('/:negocioSlug/reclamaciones/config', requireNegocioAuth, async (req, res) => {
  const b = req.body || {};
  const razonSocial = sanitizeText(b.razon_social).slice(0, 180);
  const ruc = sanitizeText(b.ruc).slice(0, 20);
  const direccionFiscal = sanitizeText(b.direccion_fiscal).slice(0, 240);
  const codigoEstablecimiento = sanitizeText(b.codigo_establecimiento || '0001-VIRTUAL').slice(0, 40);
  const emailNotif = sanitizeText(b.email_notif).toLowerCase().slice(0, 150);

  if (razonSocial.length < 3) {
    return res.status(400).json({ success: false, message: 'La razón social o titular es obligatoria.' });
  }
  if (ruc && !/^\d{11}$/.test(ruc)) {
    return res.status(400).json({ success: false, message: 'El RUC debe tener exactamente 11 dígitos numéricos (o déjalo vacío si aún no lo configuras).' });
  }
  if (direccionFiscal.length < 5) {
    return res.status(400).json({ success: false, message: 'El domicilio fiscal o canal de atención es obligatorio.' });
  }
  if (emailNotif && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(emailNotif)) {
    return res.status(400).json({ success: false, message: 'El correo de notificaciones no tiene un formato válido.' });
  }

  try {
    await pool.query(
      `UPDATE negocios
       SET razon_social = $1,
           ruc = $2,
           direccion_fiscal = $3,
           codigo_establecimiento = $4,
           email_notif = COALESCE(NULLIF($5, ''), email_notif)
       WHERE id = $6`,
      [razonSocial, ruc || null, direccionFiscal, codigoEstablecimiento, emailNotif, req.negocio.id]
    );
    const proveedor = await fetchProveedorPublico(req.negocio.id);
    return res.json({ success: true, proveedor });
  } catch (error) {
    logger.error('Libro Reclamaciones: error guardando config fiscal', { error: error.message });
    return res.status(500).json({ success: false, message: 'No se pudo actualizar la configuración del proveedor.' });
  }
});

// 6. GET /:negocioSlug/reclamaciones/:id/evidencia — Servir imagen de evidencia al admin autenticado
router.get('/:negocioSlug/reclamaciones/:id/evidencia', requireNegocioAuth, async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ success: false, message: 'ID inválido.' });
  }
  try {
    const { rows } = await pool.query(
      `SELECT evidencia_mime, evidencia_data
       FROM negocio_reclamaciones
       WHERE id = $1 AND negocio_id = $2
       LIMIT 1`,
      [id, req.negocio.id]
    );
    if (rows.length === 0 || !rows[0].evidencia_data) {
      return res.status(404).json({ success: false, message: 'Evidencia no encontrada.' });
    }
    setSafeBinaryHeaders(res, rows[0].evidencia_mime);
    return res.send(rows[0].evidencia_data);
  } catch (error) {
    logger.error('Libro Reclamaciones: error leyendo evidencia', { error: error.message });
    return res.status(500).json({ success: false, message: 'No se pudo cargar la evidencia.' });
  }
});

// 7. PATCH /:negocioSlug/reclamaciones/:id/responder — Responder o actualizar estado de Hoja de Reclamación
router.patch('/:negocioSlug/reclamaciones/:id/responder', requireNegocioAuth, async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ success: false, message: 'ID inválido.' });
  }
  const b = req.body || {};
  const estado = sanitizeText(b.estado || 'respondido').toLowerCase();
  const respuesta = sanitizeText(b.respuesta_proveedor).slice(0, 4000);

  if (!['pendiente', 'en_proceso', 'respondido'].includes(estado)) {
    return res.status(400).json({ success: false, message: 'Estado de reclamación inválido.' });
  }
  if (estado === 'respondido' && respuesta.length < 5) {
    return res.status(400).json({ success: false, message: 'Para marcar como Respondido debes redactar la respuesta formal al consumidor.' });
  }

  try {
    const respondidoPor = req.negocioUser?.role || 'administracion';
    const { rows } = await pool.query(
      `UPDATE negocio_reclamaciones
       SET estado = $1::varchar,
           respuesta_proveedor = COALESCE(NULLIF($2, ''), respuesta_proveedor),
           fecha_respuesta = CASE
             WHEN $1::varchar = 'respondido' THEN COALESCE(fecha_respuesta, NOW())
             ELSE fecha_respuesta
           END,
           respondido_por = CASE
             WHEN $1::varchar = 'respondido' THEN $3
             ELSE respondido_por
           END,
           updated_at = NOW()
       WHERE id = $4 AND negocio_id = $5
       RETURNING id, numero_hoja, anio, correlativo,
                 proveedor_razon_social, proveedor_ruc, proveedor_direccion, proveedor_codigo_est,
                 consumidor_nombre, consumidor_domicilio, consumidor_tipo_doc, consumidor_num_doc,
                 consumidor_telefono, consumidor_email, es_menor_edad, apoderado_nombre, apoderado_documento,
                 codigo_pedido_ref, tipo_bien, monto_reclamado, descripcion_bien,
                 tipo_reclamacion, detalle_reclamacion, pedido_consumidor, acepta_declaracion,
                 (evidencia_data IS NOT NULL) AS tiene_evidencia,
                 estado, fecha_limite_respuesta, respuesta_proveedor, fecha_respuesta, respondido_por,
                 created_at, updated_at`,
      [estado, respuesta, respondidoPor, id, req.negocio.id]
    );

    if (rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Hoja de Reclamación no encontrada.' });
    }

    const hoja = mapHojaPublic(rows[0]);
    let emailResult = { sent: false, mode: 'not_requested' };
    if (estado === 'respondido' && hoja.consumidor_email) {
      emailResult = await emailService.sendRespuestaReclamacionEmail({
        consumidorEmail: hoja.consumidor_email,
        adminEmail: req.negocio.email_notif,
        negocioNombre: req.negocio.nombre,
        hoja
      });
    }

    return res.json({ success: true, hoja, emailResult });
  } catch (error) {
    logger.error('Libro Reclamaciones: error respondiendo hoja', { error: error.message });
    return res.status(500).json({ success: false, message: 'No se pudo guardar la respuesta.' });
  }
});

// 8. GET /:negocioSlug/reclamaciones/admin/export.xlsx — Exportación para fiscalizaciones de Indecopi
router.get('/:negocioSlug/reclamaciones/admin/export.xlsx', requireNegocioAuth, async (req, res) => {
  try {
    const { rows } = await pool.query(
      `SELECT numero_hoja, created_at, fecha_limite_respuesta, estado, tipo_reclamacion,
              tipo_bien, monto_reclamado, descripcion_bien, detalle_reclamacion, pedido_consumidor,
              consumidor_nombre, consumidor_tipo_doc, consumidor_num_doc, consumidor_telefono, consumidor_email, consumidor_domicilio,
              es_menor_edad, apoderado_nombre, apoderado_documento, codigo_pedido_ref,
              proveedor_razon_social, proveedor_ruc, proveedor_direccion,
              respuesta_proveedor, fecha_respuesta
       FROM negocio_reclamaciones
       WHERE negocio_id = $1
       ORDER BY created_at DESC`,
      [req.negocio.id]
    );

    const wb = new ExcelJS.Workbook();
    wb.creator = 'Hub Marcas LPS - Libro de Reclamaciones';
    const ws = wb.addWorksheet('Libro de Reclamaciones');

    ws.columns = [
      { header: 'N° Hoja', key: 'numero_hoja', width: 18 },
      { header: 'Fecha Registro', key: 'created_at', width: 20 },
      { header: 'Fecha Límite (15 d.h.)', key: 'fecha_limite', width: 18 },
      { header: 'Estado', key: 'estado', width: 14 },
      { header: 'Tipo Registro', key: 'tipo_reclamacion', width: 14 },
      { header: 'Bien Contratado', key: 'tipo_bien', width: 14 },
      { header: 'Monto (S/)', key: 'monto', width: 12 },
      { header: 'Descripción Bien', key: 'descripcion_bien', width: 32 },
      { header: 'Detalle', key: 'detalle', width: 42 },
      { header: 'Pedido Consumidor', key: 'pedido', width: 36 },
      { header: 'Consumidor', key: 'consumidor', width: 26 },
      { header: 'Tipo Doc', key: 'tipo_doc', width: 12 },
      { header: 'N° Doc', key: 'num_doc', width: 15 },
      { header: 'Teléfono', key: 'telefono', width: 15 },
      { header: 'Correo', key: 'email', width: 26 },
      { header: 'Domicilio', key: 'domicilio', width: 32 },
      { header: 'Menor de Edad', key: 'menor', width: 14 },
      { header: 'Apoderado', key: 'apoderado', width: 24 },
      { header: 'Pedido Ref.', key: 'codigo_pedido', width: 18 },
      { header: 'Proveedor Razón Social', key: 'prov_razon', width: 26 },
      { header: 'Proveedor RUC', key: 'prov_ruc', width: 15 },
      { header: 'Respuesta Proveedor', key: 'respuesta', width: 42 },
      { header: 'Fecha Respuesta', key: 'fecha_respuesta', width: 20 }
    ];

    ws.getRow(1).font = { bold: true };

    for (const r of rows) {
      ws.addRow({
        numero_hoja: neutralizeFormula(r.numero_hoja),
        created_at: r.created_at ? new Date(r.created_at).toLocaleString('es-PE', { timeZone: 'America/Lima' }) : '',
        fecha_limite: toYmd(r.fecha_limite_respuesta),
        estado: neutralizeFormula(String(r.estado || '').toUpperCase()),
        tipo_reclamacion: neutralizeFormula(String(r.tipo_reclamacion || '').toUpperCase()),
        tipo_bien: neutralizeFormula(String(r.tipo_bien || '').toUpperCase()),
        monto: Number(r.monto_reclamado || 0),
        descripcion_bien: neutralizeFormula(r.descripcion_bien),
        detalle: neutralizeFormula(r.detalle_reclamacion),
        pedido: neutralizeFormula(r.pedido_consumidor),
        consumidor: neutralizeFormula(r.consumidor_nombre),
        tipo_doc: neutralizeFormula(r.consumidor_tipo_doc),
        num_doc: neutralizeFormula(r.consumidor_num_doc),
        telefono: neutralizeFormula(r.consumidor_telefono),
        email: neutralizeFormula(r.consumidor_email),
        domicilio: neutralizeFormula(r.consumidor_domicilio),
        menor: r.es_menor_edad ? 'SI' : 'NO',
        apoderado: neutralizeFormula([r.apoderado_nombre, r.apoderado_documento].filter(Boolean).join(' · ')),
        codigo_pedido: neutralizeFormula(r.codigo_pedido_ref || ''),
        prov_razon: neutralizeFormula(r.proveedor_razon_social),
        prov_ruc: neutralizeFormula(r.proveedor_ruc || ''),
        respuesta: neutralizeFormula(r.respuesta_proveedor || ''),
        fecha_respuesta: r.fecha_respuesta ? new Date(r.fecha_respuesta).toLocaleString('es-PE', { timeZone: 'America/Lima' }) : ''
      });
    }

    const filename = `libro_reclamaciones_${req.negocio.slug}_${getLimaYmd()}.xlsx`;
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    await wb.xlsx.write(res);
    return res.end();
  } catch (error) {
    logger.error('Libro Reclamaciones: error exportando Excel', { error: error.message });
    return res.status(500).json({ success: false, message: 'Error generando el archivo Excel.' });
  }
});

module.exports = router;
