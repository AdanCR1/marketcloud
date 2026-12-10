const MS2_URL = 'https://livemarket-ms-catalog.jasoncortezreyes.workers.dev'; // o tu URL workers.dev
const B2C_TOKEN = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxNmViYzFlOS02NGY5LTQ0MWYtOTE1YS1jNjQwMTE3NzI0ZDgiLCJuYW1lIjoiQ29tcHJhZG9yIiwicm9sZSI6IkIyQyIsImlzcyI6Im1zMS1hdXRoIiwiaWF0IjoxNzk2NzU3NjUyLCJleHAiOjE3OTY4NDQwNTJ9.r4O_CKfG29XW8wvkvao5XqlGSBFV06t_mmTQmF43ap8';
const PRO_STORE_ID = 'a7dd259d-938f-4d20-bc04-9a0fcb8d42ea';
const PRODUCT_ID = '12fc1add-fc4e-49aa-bd04-6722e6196a1e';
const CONCURRENT_REQUESTS = 5;

async function placeOrder(index) {
  const res = await fetch(`${MS2_URL}/api/orders`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${B2C_TOKEN}`,
      'Content-Type': 'application/json',
      'Idempotency-Key': `concurrency-test-${Date.now()}-${index}-${Math.random().toString(36).slice(2, 8)}`,
    },
    body: JSON.stringify({
      store_id: PRO_STORE_ID,
      items: [{ product_id: PRODUCT_ID, quantity: 1 }],
      shipping_address: 'Prueba concurrencia Sucre',
      notes: `Intento concurrente #${index}`,
    }),
  });
  const body = await res.json().catch(() => ({}));
  return { intento: index, status: res.status, order_id: body?.data?.id ?? null, error: body?.error ?? null };
}

const results = await Promise.all(
  Array.from({ length: CONCURRENT_REQUESTS }, (_, i) => placeOrder(i + 1))
);
console.table(results);
console.log('Creados (201):', results.filter((r) => r.status === 201).length);
console.log('Rechazados por stock (409):', results.filter((r) => r.status === 409).length);