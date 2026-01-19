# CompreiNoJN (StockManage)
Loja pequena com catalogo, estoque e checkout Pix. Foco em velocidade, simplicidade e controle do vendedor.

## Features
- Catalogo com filtros, carrossel de imagens e selos (novo/usado, promo, estoque)
- Pagina do produto com imagens e detalhes
- Carrinho com simulacao de frete e resumo
- Checkout Pix com Mercado Pago
- Dashboard seller/admin para criar e editar anuncios
- Upload de imagens no Supabase Storage
- Frete via Frenet (Loggi, Sedex, PAC e outros)

## Stack
- Next.js (App Router) + TypeScript + Tailwind
- Supabase (Postgres, Auth, Storage)
- Framer Motion
- Mercado Pago (Pix)
- Frenet (cotacao de frete)

## Rodar local
```bash
npm install
npm run dev
# http://localhost:3000
```

## Variaveis de ambiente
Copie `.env.example` para `.env.local`:
```
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=
ADMIN_API_KEY=

NEXT_PUBLIC_SITE_URL=http://localhost:3000
NEXT_PUBLIC_WHATSAPP_NUMBER=5599999999999

MERCADOPAGO_ACCESS_TOKEN=
MERCADOPAGO_WEBHOOK_SECRET=
NEXT_PUBLIC_MERCADOPAGO_PUBLIC_KEY=

STRIPE_SECRET_KEY=
STRIPE_WEBHOOK_SECRET=

SHIPPING_ORIGIN_CEP=80310-660
FRENET_TOKEN=
FRENET_API_URL=https://api.frenet.com.br/shipping/quote
FRENET_SERVICE_SEDEX=
```

## Supabase (banco + storage)
1) Rode `supabase/schema.sql` no SQL Editor.
2) Crie bucket `product-images` (public).
3) Auth roles: `buyer`, `seller`, `admin`.

## Gerar tipos do banco (opcional)
```bash
npx supabase@latest gen types typescript --project-id <seu_id> --schema public > src/types/database.ts
```

## Mercado Pago (Pix)
- Endpoint: `POST /api/checkout/pix`
- Webhook: `POST /api/webhooks/mercadopago`
- Configure o webhook no painel MP apontando para:
  - `https://SEU-DOMINIO/api/webhooks/mercadopago`
- Em ambiente local use um tunel (ex: ngrok) e atualize `NEXT_PUBLIC_SITE_URL`.

## Frete (Frenet)
- Endpoint: `POST /api/shipping/quote`
- Usa `SHIPPING_ORIGIN_CEP` como origem
- Retorna lista de transportadoras e valores

## Promover usuario para seller/admin
PowerShell:
```powershell
$AdminToken = "SUA_ADMIN_API_KEY"
$Body = @{ userId = "<UUID>"; role = "seller" } | ConvertTo-Json
Invoke-RestMethod -Method Post `
  -Uri "http://localhost:3000/api/admin/promote-seller" `
  -Headers @{ "x-admin-token" = $AdminToken; "Content-Type" = "application/json" } `
  -Body $Body
```

## Deploy
- Vercel (Next) + Supabase (DB)
- Configure as envs no Vercel
- Atualize `NEXT_PUBLIC_SITE_URL` com o dominio real

## Git (criar e conectar)
```bash
git status
git add .
git commit -m "init: CompreiNoJN"
git remote add origin <URL_DO_REPO>
git push -u origin main
```

## Rotas principais
- `/` landing
- `/catalog`
- `/products/[slug]`
- `/cart`
- `/checkout`
- `/orders` e `/orders/[id]`
- `/dashboard`

