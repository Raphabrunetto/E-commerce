require("dotenv").config({ path: ".env.local" });
const { createClient } = require("@supabase/supabase-js");

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!url || !serviceKey) {
  console.error("Supabase URL ou SERVICE ROLE ausente. Preencha .env.local.");
  process.exit(1);
}

const BUCKET = "product-images";

async function main() {
  const supabase = createClient(url, serviceKey);

  const { data: buckets, error: listError } = await supabase.storage.listBuckets();
  if (listError) throw listError;

  const exists = buckets?.some((b) => b.name === BUCKET);
  if (exists) {
    console.log(`Bucket '${BUCKET}' já existe.`);
    return;
  }

  const { error: createError } = await supabase.storage.createBucket(BUCKET, {
    public: true,
  });
  if (createError) throw createError;

  console.log(`Bucket '${BUCKET}' criado como público.`);
}

main().catch((err) => {
  console.error("Erro ao criar bucket:", err);
  process.exit(1);
});
