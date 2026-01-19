-- Base schema for uma loja única com estoque, pedidos e pagamento via Pix/Cartão.
-- Rode no SQL Editor do Supabase ou via CLI.

create extension if not exists "pgcrypto";

-- Tipos
create type user_role as enum ('buyer', 'seller', 'admin');
create type order_status as enum ('pending', 'paid', 'canceled', 'shipped', 'delivered');
create type payment_provider as enum ('stripe', 'mercadopago', 'pix');
create type product_condition as enum ('new', 'used');

-- Perfis (ligados ao auth.users)
create table if not exists public.profiles (
  id uuid primary key references auth.users on delete cascade,
  role user_role not null default 'buyer',
  display_name text,
  phone text,
  created_at timestamptz default now()
);

-- Produtos (sem multi-loja; apenas criado_por para rastreio)
create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  created_by uuid references public.profiles(id) on delete set null,
  title text not null,
  description text,
  price_cents integer not null,
  original_price_cents integer,
  condition product_condition not null default 'new',
  category text,
  stock integer not null default 0 check (stock >= 0),
  weight_grams integer,
  length_cm integer,
  width_cm integer,
  height_cm integer,
  is_active boolean not null default true,
  slug text not null unique,
  created_at timestamptz default now()
);

alter table public.products
  add constraint chk_prices_nonnegative check (price_cents > 0 and (original_price_cents is null or original_price_cents > 0)),
  add constraint chk_discount_valid check (original_price_cents is null or price_cents <= original_price_cents),
  add constraint chk_weight_positive check (weight_grams is null or weight_grams > 0),
  add constraint chk_dimensions_positive check (
    (length_cm is null or length_cm > 0)
    and (width_cm is null or width_cm > 0)
    and (height_cm is null or height_cm > 0)
  );

create table if not exists public.product_images (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  url text not null,
  sort_order int default 0
);

-- Movimentação de estoque (sale/restock/adjust)
create table if not exists public.inventory_movements (
  id bigint generated always as identity primary key,
  product_id uuid not null references public.products(id) on delete cascade,
  delta int not null,
  reason text check (reason in ('sale','restock','adjust')),
  created_by uuid references public.profiles(id),
  created_at timestamptz default now()
);

-- Pedidos
create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  buyer_id uuid references public.profiles(id) on delete set null,
  total_cents integer not null,
  shipping_fee_cents integer not null default 0,
  shipping_method text,
  shipping_service text,
  shipping_name text,
  shipping_phone text,
  shipping_postal_code text,
  shipping_state text,
  shipping_city text,
  shipping_neighborhood text,
  shipping_street text,
  shipping_number text,
  shipping_complement text,
  shipping_quote jsonb,
  currency text not null default 'BRL',
  status order_status not null default 'pending',
  payment_provider payment_provider,
  payment_reference text,
  payment_qr_url text,
  payment_copy_paste text,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create table if not exists public.order_items (
  id bigint generated always as identity primary key,
  order_id uuid not null references public.orders(id) on delete cascade,
  product_id uuid not null references public.products(id),
  quantity int not null check (quantity > 0),
  unit_price_cents int not null
);

-- Atualiza updated_at
create or replace function public.touch_orders_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

drop trigger if exists trg_orders_updated on public.orders;
create trigger trg_orders_updated
before update on public.orders
for each row execute function public.touch_orders_updated_at();

-- Cria profile ao criar usuário
create or replace function public.handle_new_user()
returns trigger as $$
begin
  insert into public.profiles (id, role, display_name)
  values (new.id, 'buyer', coalesce(new.raw_user_meta_data->>'name', ''))
  on conflict (id) do nothing;
  return new;
end;
$$ language plpgsql security definer;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute procedure public.handle_new_user();

-- Indexes
create index if not exists idx_products_category_price on public.products (category, price_cents);
create index if not exists idx_products_created_by on public.products (created_by);
create index if not exists idx_product_images_product on public.product_images (product_id);
create index if not exists idx_inventory_product on public.inventory_movements (product_id);
create index if not exists idx_orders_buyer on public.orders (buyer_id, created_at);

-- RLS
alter table public.profiles enable row level security;
alter table public.products enable row level security;
alter table public.product_images enable row level security;
alter table public.inventory_movements enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;

-- Helpers de role
create or replace function public.is_admin()
returns boolean as $$
  select exists (
    select 1 from public.profiles where id = auth.uid() and role = 'admin'
  );
$$ language sql stable;

create or replace function public.is_seller()
returns boolean as $$
  select exists (
    select 1 from public.profiles where id = auth.uid() and role in ('seller','admin')
  );
$$ language sql stable;

-- profiles: cada usuário vê/edita o próprio
create policy "profiles self select" on public.profiles
for select using (id = auth.uid());
create policy "profiles self update" on public.profiles
for update using (id = auth.uid());

-- products: público vê ativos; seller/admin gerencia
create policy "products public view active" on public.products
for select using (is_active = true);
create policy "products manager select own" on public.products
for select using (is_seller());
create policy "products manager insert" on public.products
for insert with check (is_seller());
create policy "products manager update" on public.products
for update using (is_seller());
create policy "products manager delete" on public.products
for delete using (is_seller());

-- product_images: segue produto
create policy "product_images select" on public.product_images
for select using (
  exists (select 1 from public.products p where p.id = product_id and (p.is_active = true or is_seller()))
);
create policy "product_images insert" on public.product_images
for insert with check (
  exists (select 1 from public.products p where p.id = product_id and is_seller())
);
create policy "product_images update" on public.product_images
for update using (
  exists (select 1 from public.products p where p.id = product_id and is_seller())
);
create policy "product_images delete" on public.product_images
for delete using (
  exists (select 1 from public.products p where p.id = product_id and is_seller())
);

-- inventory: somente seller/admin
create policy "inventory select" on public.inventory_movements
for select using (is_seller());
create policy "inventory insert" on public.inventory_movements
for insert with check (is_seller());

-- orders: buyer vê o que é seu; seller/admin veem todos; insert só o buyer
create policy "orders buyer or manager select" on public.orders
for select using (
  buyer_id = auth.uid() or is_seller()
);
create policy "orders buyer insert" on public.orders
for insert with check (buyer_id = auth.uid());
create policy "orders manager update" on public.orders
for update using (is_seller());

-- order_items: segue regras de orders/products
create policy "order_items select" on public.order_items
for select using (
  exists (
    select 1 from public.orders o where o.id = order_id and (
      o.buyer_id = auth.uid() or is_seller()
    )
  )
);
create policy "order_items insert" on public.order_items
for insert with check (
  exists (select 1 from public.orders o where o.id = order_id and o.buyer_id = auth.uid())
);
