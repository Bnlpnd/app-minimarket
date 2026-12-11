-- =====================================================================
-- Motor de campañas comerciales + canastas navideñas (Santa Ana).
-- Escalable: una campaña ('canasta-navidad') agrupa canastas; cada canasta
-- tiene items (vinculables al catalogo productos). Los pedidos se registran
-- como solicitudes/leads antes de ir a WhatsApp.
-- =====================================================================

-- ---------- Tablas ----------
create table if not exists public.campanias (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  nombre text not null,
  descripcion text,
  activa boolean not null default true,
  orden int not null default 0,
  fecha_inicio date,
  fecha_fin date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.canastas (
  id uuid primary key default gen_random_uuid(),
  campania_id uuid not null references public.campanias(id) on delete cascade,
  slug text not null,
  nombre text not null,
  descripcion text,
  precio numeric(10,2),                         -- null => "Cotizar"
  precio_canasta numeric(10,2) not null default 0, -- ajuste/empaque (margen fijo)
  imagen_url text,
  disponible boolean not null default true,
  personalizable boolean not null default true,
  orden int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (campania_id, slug)
);

create index if not exists idx_canastas_campania on public.canastas (campania_id);

create table if not exists public.canasta_items (
  id uuid primary key default gen_random_uuid(),
  canasta_id uuid not null references public.canastas(id) on delete cascade,
  producto_id uuid references public.productos(id) on delete set null,
  nombre text not null,
  marca text,
  presentacion text,
  cantidad numeric(10,2) not null default 1,
  precio_unitario numeric(10,2),
  orden int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_canasta_items_canasta on public.canasta_items (canasta_id);

create table if not exists public.canasta_pedidos (
  id uuid primary key default gen_random_uuid(),
  campania_id uuid references public.campanias(id) on delete set null,
  cliente_id uuid references public.clientes(id) on delete set null,
  cliente_nombre text not null,
  cliente_telefono text not null,
  tipo text not null default 'precio' check (tipo in ('precio', 'cotizacion')),
  total numeric(10,2),
  cantidad_canastas int not null default 0,
  detalle jsonb not null default '[]'::jsonb,
  nota text,
  estado text not null default 'nuevo'
    check (estado in ('nuevo', 'contactado', 'confirmado', 'entregado', 'cancelado')),
  mensaje_whatsapp text,
  origen text not null default 'canasta-navidad',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_canasta_pedidos_estado on public.canasta_pedidos (estado);
create index if not exists idx_canasta_pedidos_created on public.canasta_pedidos (created_at desc);

-- ---------- Triggers updated_at ----------
drop trigger if exists set_campanias_updated_at on public.campanias;
create trigger set_campanias_updated_at before update on public.campanias
  for each row execute function public.set_updated_at();

drop trigger if exists set_canastas_updated_at on public.canastas;
create trigger set_canastas_updated_at before update on public.canastas
  for each row execute function public.set_updated_at();

drop trigger if exists set_canasta_items_updated_at on public.canasta_items;
create trigger set_canasta_items_updated_at before update on public.canasta_items
  for each row execute function public.set_updated_at();

drop trigger if exists set_canasta_pedidos_updated_at on public.canasta_pedidos;
create trigger set_canasta_pedidos_updated_at before update on public.canasta_pedidos
  for each row execute function public.set_updated_at();

-- ---------- Grants (consistente con el resto del sistema) ----------
grant select, insert, update, delete on public.campanias to anon, authenticated;
grant select, insert, update, delete on public.canastas to anon, authenticated;
grant select, insert, update, delete on public.canasta_items to anon, authenticated;
grant select, insert, update, delete on public.canasta_pedidos to anon, authenticated;

-- ---------- Storage: bucket de imágenes de campañas ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('campanias', 'campanias', true, 2097152,
  array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set
  public = true,
  file_size_limit = 2097152,
  allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp'];

do $$
begin
  if not exists (select 1 from pg_policies where schemaname='storage' and tablename='objects' and policyname='campanias_storage_public_read') then
    create policy "campanias_storage_public_read" on storage.objects
      for select to anon, authenticated using (bucket_id = 'campanias');
  end if;
  if not exists (select 1 from pg_policies where schemaname='storage' and tablename='objects' and policyname='campanias_storage_insert') then
    create policy "campanias_storage_insert" on storage.objects
      for insert to anon, authenticated with check (bucket_id = 'campanias');
  end if;
  if not exists (select 1 from pg_policies where schemaname='storage' and tablename='objects' and policyname='campanias_storage_update') then
    create policy "campanias_storage_update" on storage.objects
      for update to anon, authenticated using (bucket_id = 'campanias') with check (bucket_id = 'campanias');
  end if;
  if not exists (select 1 from pg_policies where schemaname='storage' and tablename='objects' and policyname='campanias_storage_delete') then
    create policy "campanias_storage_delete" on storage.objects
      for delete to anon, authenticated using (bucket_id = 'campanias');
  end if;
end $$;

-- ---------- Seed: campaña + 4 canastas + items ----------
do $$
declare
  v_campania uuid;
  v_estrella uuid;
  v_alegria uuid;
  v_noche uuid;
  v_gran uuid;
begin
  insert into public.campanias (slug, nombre, descripcion, activa, orden)
  values ('canasta-navidad', 'Canastas Navideñas',
    'Canastas navideñas Santa Ana: arma, personaliza y pide por WhatsApp.', true, 0)
  on conflict (slug) do update set nombre = excluded.nombre, descripcion = excluded.descripcion
  returning id into v_campania;

  insert into public.canastas (campania_id, slug, nombre, descripcion, precio, precio_canasta, orden)
  values (v_campania, 'estrella', 'Canasta Estrella',
    'Lo esencial para una Navidad cálida: panetón, chocolate y los infaltables de la mesa.', 40, 1.80, 1)
  on conflict (campania_id, slug) do update set
    precio = excluded.precio, precio_canasta = excluded.precio_canasta,
    descripcion = excluded.descripcion, nombre = excluded.nombre
  returning id into v_estrella;

  insert into public.canastas (campania_id, slug, nombre, descripcion, precio, precio_canasta, orden)
  values (v_campania, 'alegria', 'Canasta Alegría',
    'Un poco más para compartir: suma galletas, atún y lo necesario para cocinar en familia.', 50, 1.80, 2)
  on conflict (campania_id, slug) do update set
    precio = excluded.precio, precio_canasta = excluded.precio_canasta,
    descripcion = excluded.descripcion, nombre = excluded.nombre
  returning id into v_alegria;

  insert into public.canastas (campania_id, slug, nombre, descripcion, precio, precio_canasta, orden)
  values (v_campania, 'nochebuena', 'Canasta Nochebuena',
    'Para una cena especial: panetón Buon Natale, durazno en conserva y leche cremosa.', 80, 2.70, 3)
  on conflict (campania_id, slug) do update set
    precio = excluded.precio, precio_canasta = excluded.precio_canasta,
    descripcion = excluded.descripcion, nombre = excluded.nombre
  returning id into v_noche;

  insert into public.canastas (campania_id, slug, nombre, descripcion, precio, precio_canasta, orden)
  values (v_campania, 'gran-navidad', 'Canasta Gran Navidad',
    'Nuestra canasta más completa, con cesto, vino y durazno Aconcagua para celebrar en grande.', 130, 16.30, 4)
  on conflict (campania_id, slug) do update set
    precio = excluded.precio, precio_canasta = excluded.precio_canasta,
    descripcion = excluded.descripcion, nombre = excluded.nombre
  returning id into v_gran;

  -- Reset items (idempotente)
  delete from public.canasta_items where canasta_id in (v_estrella, v_alegria, v_noche, v_gran);

  insert into public.canasta_items (canasta_id, nombre, marca, presentacion, cantidad, precio_unitario, orden) values
  -- Estrella (S/ 40)
  (v_estrella, 'Tina', null, null, 1, 5.00, 1),
  (v_estrella, 'Leche Bonlé rosada', 'Bonlé', 'tarro', 2, 2.50, 2),
  (v_estrella, 'Arroz', null, '1 kg', 1, 3.50, 3),
  (v_estrella, 'Azúcar', null, '1 kg', 1, 3.20, 4),
  (v_estrella, 'Gelatina', null, null, 1, 3.00, 5),
  (v_estrella, 'Chocolate para taza', null, null, 2, 1.50, 6),
  (v_estrella, 'Panetón', null, null, 1, 12.00, 7),
  (v_estrella, 'Atún', null, 'lata', 1, 3.50, 8),
  -- Alegría (S/ 50)
  (v_alegria, 'Tina', null, null, 1, 5.00, 1),
  (v_alegria, 'Arroz', null, '1 kg', 1, 3.50, 2),
  (v_alegria, 'Panetón', null, null, 1, 12.00, 3),
  (v_alegria, 'Azúcar', null, '1 kg', 1, 3.20, 4),
  (v_alegria, 'Leche Bonlé', 'Bonlé', 'tarro', 2, 2.50, 5),
  (v_alegria, 'Galletas', null, 'paquete', 1, 2.50, 6),
  (v_alegria, 'Atún', null, 'lata', 2, 3.50, 7),
  (v_alegria, 'Gelatina', null, null, 1, 3.00, 8),
  (v_alegria, 'Fideos cortados', null, 'paquete', 2, 1.00, 9),
  (v_alegria, 'Vinagre chico', null, null, 1, 1.50, 10),
  (v_alegria, 'Mayonesa', null, null, 1, 3.50, 11),
  -- Nochebuena (S/ 80)
  (v_noche, 'Tina', null, null, 1, 9.00, 1),
  (v_noche, 'Panetón Buon Natale', 'Buon Natale', null, 1, 18.50, 2),
  (v_noche, 'Azúcar', null, 'kg', 2, 3.20, 3),
  (v_noche, 'Aceite', null, null, 1, 7.00, 4),
  (v_noche, 'Menestra', null, '1 kg', 1, 5.00, 5),
  (v_noche, 'Arroz', null, 'kg', 2, 3.50, 6),
  (v_noche, 'Vinagre grande', null, null, 1, 3.50, 7),
  (v_noche, 'Durazno en conserva', null, null, 1, 7.50, 8),
  (v_noche, 'Gelatina', null, null, 2, 3.00, 9),
  (v_noche, 'Leche cremosa', null, 'tarro', 2, 3.70, 10),
  -- Gran Navidad (S/ 130)
  (v_gran, 'Cesto', null, null, 1, 18.00, 1),
  (v_gran, 'Arroz', null, 'kg', 3, 3.50, 2),
  (v_gran, 'Azúcar', null, 'kg', 3, 3.20, 3),
  (v_gran, 'Leche Gloria', 'Gloria', 'tarro', 3, 3.70, 4),
  (v_gran, 'Durazno en conserva Aconcagua', 'Aconcagua', null, 1, 8.50, 5),
  (v_gran, 'Galletas Ducales', 'Ducales', 'paquete', 1, 5.00, 6),
  (v_gran, 'Aceite', null, null, 1, 8.00, 7),
  (v_gran, 'Lenteja', null, '½ kg', 1, 2.50, 8),
  (v_gran, 'Menestra', null, '½ kg', 1, 2.50, 9),
  (v_gran, 'Fideos cortados', null, 'paquete', 2, 1.00, 10),
  (v_gran, 'Gelatina', null, null, 1, 3.00, 11),
  (v_gran, 'Atún', null, 'lata', 2, 4.00, 12),
  (v_gran, 'Mermelada Gloria', 'Gloria', null, 1, 6.50, 13),
  (v_gran, 'Vino', null, 'botella', 1, 14.00, 14),
  (v_gran, 'Chocolate', null, null, 3, 1.50, 15);
end $$;
