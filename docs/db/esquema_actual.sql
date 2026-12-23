\restrict pWra3j4y3SUw6bcYvcZNEPm5xcjgW0uND32WAcWWFkia8bhIJHxrBC7p7865dyf
CREATE TABLE public.negocio_artesanos (
    id integer NOT NULL,
    negocio_id integer NOT NULL,
    nombre character varying(120) NOT NULL,
    whatsapp character varying(25),
    especialidad character varying(120) DEFAULT 'Modelado y Pintura Cerámica'::character varying,
    access_token character varying(64) NOT NULL,
    activo boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);
CREATE SEQUENCE public.negocio_artesanos_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;
ALTER SEQUENCE public.negocio_artesanos_id_seq OWNED BY public.negocio_artesanos.id;
CREATE TABLE public.negocio_inscripciones (
    id integer NOT NULL,
    taller_id integer NOT NULL,
    nombre character varying(100) NOT NULL,
    edad integer NOT NULL,
    whatsapp character varying(20) NOT NULL,
    acompanantes jsonb DEFAULT '[]'::jsonb NOT NULL,
    origen character varying(20) DEFAULT 'formulario'::character varying NOT NULL,
    estado_pago character varying(20) DEFAULT 'pendiente'::character varying NOT NULL,
    monto_pagado numeric(10,2) DEFAULT 0 NOT NULL,
    created_at timestamp with time zone DEFAULT now()
);
CREATE SEQUENCE public.negocio_inscripciones_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;
ALTER SEQUENCE public.negocio_inscripciones_id_seq OWNED BY public.negocio_inscripciones.id;
CREATE TABLE public.negocio_inventario_movimientos (
    id integer NOT NULL,
    negocio_id integer NOT NULL,
    producto_id integer NOT NULL,
    tipo_movimiento character varying(40) DEFAULT 'entrada_mercaderia'::character varying NOT NULL,
    cantidad_anterior integer DEFAULT 0 NOT NULL,
    delta integer DEFAULT 0 NOT NULL,
    cantidad_nueva integer DEFAULT 0 NOT NULL,
    costo_unitario numeric(10,2),
    ubicacion character varying(80) DEFAULT 'Almacén Principal Trujillo'::character varying,
    motivo_referencia text,
    usuario character varying(80) DEFAULT 'admin'::character varying,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);
CREATE SEQUENCE public.negocio_inventario_movimientos_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;
ALTER SEQUENCE public.negocio_inventario_movimientos_id_seq OWNED BY public.negocio_inventario_movimientos.id;
CREATE TABLE public.negocio_migraciones_aplicadas (
    clave character varying(120) NOT NULL,
    applied_at timestamp with time zone DEFAULT now() NOT NULL
);
CREATE TABLE public.negocio_pedido_pagos (
    id integer NOT NULL,
    negocio_id integer NOT NULL,
    pedido_id integer NOT NULL,
    numero_pago integer DEFAULT 2 NOT NULL,
    etiqueta character varying(60) DEFAULT '2° Pago (Abono)'::character varying NOT NULL,
    monto numeric(10,2) DEFAULT 0.00 NOT NULL,
    metodo_pago character varying(50) DEFAULT 'Yape / Plin'::character varying NOT NULL,
    nota text,
    comprobante_mime character varying(50),
    comprobante_data bytea,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);
CREATE SEQUENCE public.negocio_pedido_pagos_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;
ALTER SEQUENCE public.negocio_pedido_pagos_id_seq OWNED BY public.negocio_pedido_pagos.id;
CREATE TABLE public.negocio_pedidos (
    id integer NOT NULL,
    negocio_id integer NOT NULL,
    codigo_pedido character varying(32),
    producto_slug character varying(120) NOT NULL,
    producto_nombre character varying(200) NOT NULL,
    producto_precio numeric(10,2) NOT NULL,
    cantidad integer DEFAULT 1 NOT NULL,
    items jsonb DEFAULT '[]'::jsonb NOT NULL,
    modalidad_pago character varying(20) DEFAULT 'reserva_20'::character varying NOT NULL,
    monto_pagado numeric(10,2) DEFAULT 0 NOT NULL,
    costo_envio numeric(10,2) DEFAULT 0 NOT NULL,
    saldo_pendiente numeric(10,2) DEFAULT 0 NOT NULL,
    estado_pago character varying(20) DEFAULT 'pendiente'::character varying NOT NULL,
    estado_pedido character varying(30) DEFAULT 'reservado'::character varying NOT NULL,
    tipo_entrega character varying(30) DEFAULT 'shalom_agencia'::character varying NOT NULL,
    empresa_envio character varying(40) DEFAULT 'Shalom'::character varying,
    guia_envio character varying(60),
    mp_preference_id character varying(120),
    mp_payment_id character varying(80),
    mp_status character varying(40),
    cliente_nombre character varying(150),
    cliente_dni character varying(15),
    cliente_whatsapp character varying(25),
    departamento character varying(80),
    provincia character varying(80),
    distrito character varying(80),
    sede_shalom character varying(200),
    notas text,
    origen character varying(30) DEFAULT 'web'::character varying NOT NULL,
    fecha_entrega date DEFAULT '2026-12-16'::date NOT NULL,
    artesano_nombre character varying(120),
    costo_artesano_total numeric(10,2) DEFAULT 0,
    fecha_encargo_artesano date,
    fecha_compromiso_artesano date,
    fecha_recepcion_taller date,
    fecha_despacho_courier date,
    fecha_entrega_final date,
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now(),
    nombre character varying(150),
    dni character varying(20),
    whatsapp character varying(25),
    direccion_adicional text,
    monto_reserva numeric(10,2) DEFAULT 20.00 NOT NULL,
    comprobante_mime character varying(50),
    comprobante_data bytea,
    metodo_pago character varying(30) DEFAULT 'plin_yape'::character varying,
    artesano_id integer,
    etapa_artesano character varying(40) DEFAULT 'recibido'::character varying,
    especificaciones_artesano text,
    qa_estado character varying(30) DEFAULT 'pendiente'::character varying,
    qa_checklist jsonb DEFAULT '{"logos": false, "onzas": false, "colores": false, "acabados": false}'::jsonb,
    qa_observaciones text,
    ciudad_destino character varying(120),
    meta_event_id character varying(64),
    voucher_nro_operacion character varying(40),
    voucher_monto_detectado numeric(10,2),
    voucher_entidad_detectada character varying(40),
    voucher_verificacion_ia character varying(30) DEFAULT 'pendiente'::character varying
);
CREATE SEQUENCE public.negocio_pedidos_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;
ALTER SEQUENCE public.negocio_pedidos_id_seq OWNED BY public.negocio_pedidos.id;
CREATE TABLE public.negocio_producto_fotos (
    id integer NOT NULL,
    producto_id integer NOT NULL,
    negocio_id integer NOT NULL,
    posicion integer DEFAULT 0 NOT NULL,
    mime_type character varying(40) DEFAULT 'image/webp'::character varying NOT NULL,
    foto_data bytea NOT NULL,
    created_at timestamp with time zone DEFAULT now()
);
CREATE SEQUENCE public.negocio_producto_fotos_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;
ALTER SEQUENCE public.negocio_producto_fotos_id_seq OWNED BY public.negocio_producto_fotos.id;
CREATE TABLE public.negocio_producto_imagenes (
    id integer NOT NULL,
    producto_id integer NOT NULL,
    orden integer DEFAULT 0 NOT NULL,
    mime_type character varying(40) NOT NULL,
    data bytea NOT NULL,
    created_at timestamp with time zone DEFAULT now()
);
CREATE SEQUENCE public.negocio_producto_imagenes_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;
ALTER SEQUENCE public.negocio_producto_imagenes_id_seq OWNED BY public.negocio_producto_imagenes.id;
CREATE TABLE public.negocio_productos (
    id integer NOT NULL,
    negocio_id integer NOT NULL,
    slug character varying(120) NOT NULL,
    nombre character varying(150) NOT NULL,
    precio numeric(10,2) NOT NULL,
    precio_oferta numeric(10,2),
    etiqueta_promo character varying(40),
    costo_artesano numeric(10,2) DEFAULT 0 NOT NULL,
    moneda character varying(10) DEFAULT 'PEN'::character varying NOT NULL,
    sku character varying(60),
    ean character varying(30),
    stock_actual integer DEFAULT 0 NOT NULL,
    stock_minimo integer DEFAULT 2 NOT NULL,
    politica_sin_stock character varying(20) DEFAULT 'preventa'::character varying NOT NULL,
    linea character varying(80) DEFAULT 'Hogar y Decoración'::character varying NOT NULL,
    sublinea character varying(80) DEFAULT 'Vajilla Artesanal'::character varying NOT NULL,
    sub_sublinea character varying(80) DEFAULT 'Tazas Escultóricas'::character varying NOT NULL,
    coleccion character varying(80) DEFAULT 'Colección General'::character varying,
    tipo_producto character varying(60) DEFAULT 'Cerámica Esmaltada'::character varying,
    modelo character varying(80),
    color character varying(60),
    tamano_dimensiones character varying(80),
    caracteristicas text,
    descripcion text,
    imagenes jsonb DEFAULT '[]'::jsonb NOT NULL,
    orden integer DEFAULT 0 NOT NULL,
    activo boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now(),
    ubicacion_almacen character varying(80) DEFAULT 'Almacén Principal Trujillo'::character varying,
    unidad_medida character varying(20) DEFAULT 'UND'::character varying,
    ultimo_conteo_at timestamp with time zone,
    vender_sin_stock boolean DEFAULT false NOT NULL,
    fecha_entrega_estimada date
);
CREATE TABLE public.negocio_productos_estaticos (
    negocio_id integer NOT NULL,
    slug character varying(120) NOT NULL,
    activo boolean DEFAULT true NOT NULL,
    updated_at timestamp with time zone DEFAULT now(),
    nombre character varying(150) DEFAULT ''::character varying NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);
CREATE SEQUENCE public.negocio_productos_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;
ALTER SEQUENCE public.negocio_productos_id_seq OWNED BY public.negocio_productos.id;
CREATE TABLE public.negocio_push_subscriptions (
    id integer NOT NULL,
    negocio_id integer NOT NULL,
    rol character varying(20) DEFAULT 'comprador'::character varying NOT NULL,
    codigo_pedido character varying(32),
    endpoint text NOT NULL,
    p256dh text NOT NULL,
    auth text NOT NULL,
    user_agent text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT negocio_push_subscriptions_rol_check CHECK (((rol)::text = ANY (ARRAY[('admin'::character varying)::text, ('comprador'::character varying)::text, ('artesano'::character varying)::text])))
);
CREATE SEQUENCE public.negocio_push_subscriptions_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;
ALTER SEQUENCE public.negocio_push_subscriptions_id_seq OWNED BY public.negocio_push_subscriptions.id;
CREATE TABLE public.negocio_reclamaciones (
    id integer NOT NULL,
    negocio_id integer NOT NULL,
    numero_hoja character varying(24) NOT NULL,
    anio integer NOT NULL,
    correlativo integer NOT NULL,
    proveedor_razon_social character varying(180) NOT NULL,
    proveedor_ruc character varying(20),
    proveedor_direccion character varying(240) NOT NULL,
    proveedor_codigo_est character varying(40) DEFAULT '0001-VIRTUAL'::character varying,
    consumidor_nombre character varying(160) NOT NULL,
    consumidor_domicilio character varying(240) NOT NULL,
    consumidor_tipo_doc character varying(20) DEFAULT 'DNI'::character varying NOT NULL,
    consumidor_num_doc character varying(25) NOT NULL,
    consumidor_telefono character varying(30) NOT NULL,
    consumidor_email character varying(160) NOT NULL,
    es_menor_edad boolean DEFAULT false NOT NULL,
    apoderado_nombre character varying(160),
    apoderado_documento character varying(40),
    codigo_pedido_ref character varying(40),
    tipo_bien character varying(20) NOT NULL,
    monto_reclamado numeric(10,2) DEFAULT 0.00,
    descripcion_bien text NOT NULL,
    tipo_reclamacion character varying(20) NOT NULL,
    detalle_reclamacion text NOT NULL,
    pedido_consumidor text NOT NULL,
    acepta_declaracion boolean DEFAULT true NOT NULL,
    evidencia_mime character varying(50),
    evidencia_data bytea,
    estado character varying(25) DEFAULT 'pendiente'::character varying NOT NULL,
    fecha_limite_respuesta date NOT NULL,
    respuesta_proveedor text,
    fecha_respuesta timestamp with time zone,
    respondido_por character varying(80),
    ip_origen character varying(64),
    user_agent character varying(255),
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT negocio_reclamaciones_estado_check CHECK (((estado)::text = ANY (ARRAY[('pendiente'::character varying)::text, ('en_proceso'::character varying)::text, ('respondido'::character varying)::text]))),
    CONSTRAINT negocio_reclamaciones_tipo_bien_check CHECK (((tipo_bien)::text = ANY (ARRAY[('producto'::character varying)::text, ('servicio'::character varying)::text]))),
    CONSTRAINT negocio_reclamaciones_tipo_reclamacion_check CHECK (((tipo_reclamacion)::text = ANY (ARRAY[('reclamo'::character varying)::text, ('queja'::character varying)::text])))
);
CREATE SEQUENCE public.negocio_reclamaciones_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;
ALTER SEQUENCE public.negocio_reclamaciones_id_seq OWNED BY public.negocio_reclamaciones.id;
CREATE TABLE public.negocio_talleres (
    id integer NOT NULL,
    negocio_id integer NOT NULL,
    nombre character varying(150) NOT NULL,
    fecha date NOT NULL,
    hora character varying(60),
    ubicacion character varying(150),
    precio numeric(10,2),
    moneda character varying(10) DEFAULT 'PEN'::character varying,
    es_para_ninos boolean DEFAULT false,
    activo boolean DEFAULT true,
    created_at timestamp with time zone DEFAULT now()
);
CREATE SEQUENCE public.negocio_talleres_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;
ALTER SEQUENCE public.negocio_talleres_id_seq OWNED BY public.negocio_talleres.id;
CREATE TABLE public.negocio_usuarios (
    id integer NOT NULL,
    username character varying(60) NOT NULL,
    password_hash character varying(100) NOT NULL,
    role character varying(20) NOT NULL,
    negocio_id integer,
    created_at timestamp with time zone DEFAULT now(),
    CONSTRAINT negocio_usuarios_role_check CHECK (((role)::text = ANY (ARRAY[('superadmin'::character varying)::text, ('negocio'::character varying)::text])))
);
CREATE SEQUENCE public.negocio_usuarios_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;
ALTER SEQUENCE public.negocio_usuarios_id_seq OWNED BY public.negocio_usuarios.id;
CREATE TABLE public.negocios (
    id integer NOT NULL,
    slug character varying(60) NOT NULL,
    nombre character varying(120) NOT NULL,
    access_key character varying(64) NOT NULL,
    email_notif character varying(150),
    meta_pixel_id character varying(40),
    plan_tier character varying(30) DEFAULT 'aliado_free'::character varying,
    subdominio character varying(80),
    mp_public_key text,
    mp_access_token text,
    mp_webhook_secret text,
    mp_descriptor character varying(30),
    whatsapp_contacto character varying(30) DEFAULT '51929938466'::character varying,
    activo boolean DEFAULT true,
    created_at timestamp with time zone DEFAULT now(),
    meta_capi_token text,
    razon_social character varying(180),
    ruc character varying(20),
    direccion_fiscal character varying(240),
    codigo_establecimiento character varying(40) DEFAULT '0001-VIRTUAL'::character varying
);
CREATE SEQUENCE public.negocios_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;
ALTER SEQUENCE public.negocios_id_seq OWNED BY public.negocios.id;
ALTER TABLE ONLY public.negocio_artesanos ALTER COLUMN id SET DEFAULT nextval('public.negocio_artesanos_id_seq'::regclass);
ALTER TABLE ONLY public.negocio_inscripciones ALTER COLUMN id SET DEFAULT nextval('public.negocio_inscripciones_id_seq'::regclass);
ALTER TABLE ONLY public.negocio_inventario_movimientos ALTER COLUMN id SET DEFAULT nextval('public.negocio_inventario_movimientos_id_seq'::regclass);
ALTER TABLE ONLY public.negocio_pedido_pagos ALTER COLUMN id SET DEFAULT nextval('public.negocio_pedido_pagos_id_seq'::regclass);
ALTER TABLE ONLY public.negocio_pedidos ALTER COLUMN id SET DEFAULT nextval('public.negocio_pedidos_id_seq'::regclass);
ALTER TABLE ONLY public.negocio_producto_fotos ALTER COLUMN id SET DEFAULT nextval('public.negocio_producto_fotos_id_seq'::regclass);
ALTER TABLE ONLY public.negocio_producto_imagenes ALTER COLUMN id SET DEFAULT nextval('public.negocio_producto_imagenes_id_seq'::regclass);
ALTER TABLE ONLY public.negocio_productos ALTER COLUMN id SET DEFAULT nextval('public.negocio_productos_id_seq'::regclass);
ALTER TABLE ONLY public.negocio_push_subscriptions ALTER COLUMN id SET DEFAULT nextval('public.negocio_push_subscriptions_id_seq'::regclass);
ALTER TABLE ONLY public.negocio_reclamaciones ALTER COLUMN id SET DEFAULT nextval('public.negocio_reclamaciones_id_seq'::regclass);
ALTER TABLE ONLY public.negocio_talleres ALTER COLUMN id SET DEFAULT nextval('public.negocio_talleres_id_seq'::regclass);
ALTER TABLE ONLY public.negocio_usuarios ALTER COLUMN id SET DEFAULT nextval('public.negocio_usuarios_id_seq'::regclass);
ALTER TABLE ONLY public.negocios ALTER COLUMN id SET DEFAULT nextval('public.negocios_id_seq'::regclass);
ALTER TABLE ONLY public.negocio_artesanos
    ADD CONSTRAINT negocio_artesanos_access_token_key UNIQUE (access_token);
ALTER TABLE ONLY public.negocio_artesanos
    ADD CONSTRAINT negocio_artesanos_negocio_id_nombre_key UNIQUE (negocio_id, nombre);
ALTER TABLE ONLY public.negocio_artesanos
    ADD CONSTRAINT negocio_artesanos_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.negocio_inscripciones
    ADD CONSTRAINT negocio_inscripciones_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.negocio_inscripciones
    ADD CONSTRAINT negocio_inscripciones_taller_id_whatsapp_key UNIQUE (taller_id, whatsapp);
ALTER TABLE ONLY public.negocio_inventario_movimientos
    ADD CONSTRAINT negocio_inventario_movimientos_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.negocio_migraciones_aplicadas
    ADD CONSTRAINT negocio_migraciones_aplicadas_pkey PRIMARY KEY (clave);
ALTER TABLE ONLY public.negocio_pedido_pagos
    ADD CONSTRAINT negocio_pedido_pagos_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.negocio_pedidos
    ADD CONSTRAINT negocio_pedidos_codigo_pedido_key UNIQUE (codigo_pedido);
ALTER TABLE ONLY public.negocio_pedidos
    ADD CONSTRAINT negocio_pedidos_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.negocio_producto_fotos
    ADD CONSTRAINT negocio_producto_fotos_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.negocio_producto_imagenes
    ADD CONSTRAINT negocio_producto_imagenes_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.negocio_productos_estaticos
    ADD CONSTRAINT negocio_productos_estaticos_pkey PRIMARY KEY (negocio_id, slug);
ALTER TABLE ONLY public.negocio_productos
    ADD CONSTRAINT negocio_productos_negocio_id_slug_key UNIQUE (negocio_id, slug);
ALTER TABLE ONLY public.negocio_productos
    ADD CONSTRAINT negocio_productos_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.negocio_push_subscriptions
    ADD CONSTRAINT negocio_push_subscriptions_endpoint_key UNIQUE (endpoint);
ALTER TABLE ONLY public.negocio_push_subscriptions
    ADD CONSTRAINT negocio_push_subscriptions_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.negocio_reclamaciones
    ADD CONSTRAINT negocio_reclamaciones_negocio_id_anio_correlativo_key UNIQUE (negocio_id, anio, correlativo);
ALTER TABLE ONLY public.negocio_reclamaciones
    ADD CONSTRAINT negocio_reclamaciones_negocio_id_numero_hoja_key UNIQUE (negocio_id, numero_hoja);
ALTER TABLE ONLY public.negocio_reclamaciones
    ADD CONSTRAINT negocio_reclamaciones_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.negocio_talleres
    ADD CONSTRAINT negocio_talleres_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.negocio_usuarios
    ADD CONSTRAINT negocio_usuarios_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.negocio_usuarios
    ADD CONSTRAINT negocio_usuarios_username_key UNIQUE (username);
ALTER TABLE ONLY public.negocios
    ADD CONSTRAINT negocios_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.negocios
    ADD CONSTRAINT negocios_slug_key UNIQUE (slug);
CREATE INDEX idx_negocio_artesanos_token ON public.negocio_artesanos USING btree (access_token);
CREATE INDEX idx_negocio_inv_mov_negocio ON public.negocio_inventario_movimientos USING btree (negocio_id, created_at DESC);
CREATE INDEX idx_negocio_inv_mov_prod ON public.negocio_inventario_movimientos USING btree (producto_id, created_at DESC);
CREATE INDEX idx_negocio_pedido_pagos_pedido ON public.negocio_pedido_pagos USING btree (pedido_id, numero_pago);
CREATE UNIQUE INDEX idx_negocio_pedidos_codigo_unique ON public.negocio_pedidos USING btree (codigo_pedido) WHERE (codigo_pedido IS NOT NULL);
CREATE INDEX idx_negocio_pedidos_dni ON public.negocio_pedidos USING btree (negocio_id, dni);
CREATE INDEX idx_negocio_pedidos_negocio ON public.negocio_pedidos USING btree (negocio_id, created_at DESC);
CREATE INDEX idx_negocio_pedidos_voucher_op ON public.negocio_pedidos USING btree (negocio_id, voucher_nro_operacion) WHERE (voucher_nro_operacion IS NOT NULL);
CREATE INDEX idx_negocio_producto_fotos_prod ON public.negocio_producto_fotos USING btree (producto_id, posicion);
CREATE INDEX idx_negocio_productos_ean ON public.negocio_productos USING btree (negocio_id, ean);
CREATE INDEX idx_negocio_productos_sku ON public.negocio_productos USING btree (negocio_id, sku);
CREATE INDEX idx_negocio_push_codigo ON public.negocio_push_subscriptions USING btree (negocio_id, codigo_pedido);
CREATE INDEX idx_negocio_push_negocio_rol ON public.negocio_push_subscriptions USING btree (negocio_id, rol);
CREATE INDEX idx_negocio_reclamaciones_doc ON public.negocio_reclamaciones USING btree (negocio_id, consumidor_num_doc);
CREATE INDEX idx_negocio_reclamaciones_negocio ON public.negocio_reclamaciones USING btree (negocio_id, created_at DESC);
ALTER TABLE ONLY public.negocio_artesanos
    ADD CONSTRAINT negocio_artesanos_negocio_id_fkey FOREIGN KEY (negocio_id) REFERENCES public.negocios(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.negocio_inscripciones
    ADD CONSTRAINT negocio_inscripciones_taller_id_fkey FOREIGN KEY (taller_id) REFERENCES public.negocio_talleres(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.negocio_inventario_movimientos
    ADD CONSTRAINT negocio_inventario_movimientos_negocio_id_fkey FOREIGN KEY (negocio_id) REFERENCES public.negocios(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.negocio_inventario_movimientos
    ADD CONSTRAINT negocio_inventario_movimientos_producto_id_fkey FOREIGN KEY (producto_id) REFERENCES public.negocio_productos(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.negocio_pedido_pagos
    ADD CONSTRAINT negocio_pedido_pagos_negocio_id_fkey FOREIGN KEY (negocio_id) REFERENCES public.negocios(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.negocio_pedido_pagos
    ADD CONSTRAINT negocio_pedido_pagos_pedido_id_fkey FOREIGN KEY (pedido_id) REFERENCES public.negocio_pedidos(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.negocio_pedidos
    ADD CONSTRAINT negocio_pedidos_negocio_id_fkey FOREIGN KEY (negocio_id) REFERENCES public.negocios(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.negocio_producto_fotos
    ADD CONSTRAINT negocio_producto_fotos_negocio_id_fkey FOREIGN KEY (negocio_id) REFERENCES public.negocios(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.negocio_producto_fotos
    ADD CONSTRAINT negocio_producto_fotos_producto_id_fkey FOREIGN KEY (producto_id) REFERENCES public.negocio_productos(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.negocio_producto_imagenes
    ADD CONSTRAINT negocio_producto_imagenes_producto_id_fkey FOREIGN KEY (producto_id) REFERENCES public.negocio_productos(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.negocio_productos_estaticos
    ADD CONSTRAINT negocio_productos_estaticos_negocio_id_fkey FOREIGN KEY (negocio_id) REFERENCES public.negocios(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.negocio_productos
    ADD CONSTRAINT negocio_productos_negocio_id_fkey FOREIGN KEY (negocio_id) REFERENCES public.negocios(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.negocio_push_subscriptions
    ADD CONSTRAINT negocio_push_subscriptions_negocio_id_fkey FOREIGN KEY (negocio_id) REFERENCES public.negocios(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.negocio_reclamaciones
    ADD CONSTRAINT negocio_reclamaciones_negocio_id_fkey FOREIGN KEY (negocio_id) REFERENCES public.negocios(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.negocio_talleres
    ADD CONSTRAINT negocio_talleres_negocio_id_fkey FOREIGN KEY (negocio_id) REFERENCES public.negocios(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.negocio_usuarios
    ADD CONSTRAINT negocio_usuarios_negocio_id_fkey FOREIGN KEY (negocio_id) REFERENCES public.negocios(id) ON DELETE CASCADE;
\unrestrict pWra3j4y3SUw6bcYvcZNEPm5xcjgW0uND32WAcWWFkia8bhIJHxrBC7p7865dyf
