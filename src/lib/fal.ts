const FAL_KEY = process.env.FAL_KEY || "";
const FAL_BASE = "https://queue.fal.run";

function headers() {
  return { Authorization: `Key ${FAL_KEY}`, "Content-Type": "application/json" };
}

async function poll(modelId: string, requestId: string, maxRetries = 90, intervalMs = 3000): Promise<string> {
  for (let i = 0; i < maxRetries; i++) {
    const r = await fetch(`${FAL_BASE}/${modelId}/requests/${requestId}/status`, { headers: headers() });
    if (!r.ok) throw new Error(`Poll failed: ${r.status}`);
    const d = await r.json();
    if (d.status === "COMPLETED") {
      const rr = await fetch(`${FAL_BASE}/${modelId}/requests/${requestId}`, { headers: headers() });
      const rd = await rr.json();
      return rd.video?.url || rd.video_url || rd.images?.[0]?.url || rd.image?.url || "";
    }
    if (d.status === "FAILED") throw new Error("fal generation failed");
    await new Promise(r => setTimeout(r, intervalMs));
  }
  throw new Error("fal poll timed out");
}

/** Step 1: Generate a dramatic/funny version of the uploaded image */
export async function generateImage(prompt: string, imageUrl?: string): Promise<{ url: string; requestId: string }> {
  const modelId = "fal-ai/flux/dev";
  const body: any = { prompt, image_size: "portrait_4_3", num_inference_steps: 28, guidance_scale: 5, enable_safety_checker: false };
  if (imageUrl) body.image_url = imageUrl;

  const r = await fetch(`${FAL_BASE}/${modelId}`, { method: "POST", headers: headers(), body: JSON.stringify(body) });
  if (!r.ok) { const t = await r.text(); throw new Error(`fal image: ${r.status} ${t.slice(0,200)}`); }
  const { request_id } = await r.json();
  const url = await poll(modelId, request_id);
  return { url, requestId: request_id };
}

/** Step 2: Animate the image into a 15-second video clip */
export async function animateImage(imageUrl: string): Promise<{ url: string }> {
  const modelId = "fal-ai/pixverse/c1/image-to-video";
  const r = await fetch(`${FAL_BASE}/${modelId}`, {
    method: "POST", headers: headers(),
    body: JSON.stringify({ image_url: imageUrl, prompt: "slow dynamic movement, cinematic push-in, subtle parallax effect, atmospheric drift, 9:16 portrait", duration: 15, guidance_scale: 5, enable_safety_checker: false })
  });
  if (!r.ok) { const t = await r.text(); throw new Error(`fal animate: ${r.status} ${t.slice(0,200)}`); }
  const { request_id } = await r.json();
  const url = await poll(modelId, request_id);
  return { url };
}

/** Step 3: Grok-style 5-second reference clip */
export async function generateGrokClip(prompt: string, referenceImageUrl?: string): Promise<{ url: string }> {
  const modelId = "fal-ai/pixverse/c1/image-to-video";
  const r = await fetch(`${FAL_BASE}/${modelId}`, {
    method: "POST", headers: headers(),
    body: JSON.stringify({ image_url: referenceImageUrl || "", prompt, duration: 5, guidance_scale: 7, enable_safety_checker: false })
  });
  if (!r.ok) { const t = await r.text(); throw new Error(`fal grok: ${r.status} ${t.slice(0,200)}`); }
  const { request_id } = await r.json();
  const url = await poll(modelId, request_id);
  return { url };
}