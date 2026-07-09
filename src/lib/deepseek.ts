const DEEPSEEK_URL = "https://api.deepseek.com/chat/completions";

export async function generateScript(imageDescription: string): Promise<string> {
  const key = process.env.DEEPSEEK_API_KEY;
  if (!key) throw new Error("DEEPSEEK_API_KEY not set");

  const system = `You are a viral TikTok scriptwriter for pranko.xyz — a website where people can create custom prank videos. 

Write a 20-second TikTok narration script (about 50-60 words). The script should:
1. Hook attention in the first 3 seconds with something surprising or relatable
2. Describe a funny prank scenario related to the image the user uploaded
3. End with a call-to-action: "Create your own prank at pranko.xyz"

Keep it punchy, conversational, and TikTok-native. No hashtags. Just the spoken words.`;

  const user = `Write a 20-second TikTok script promoting pranko.xyz based on this image description: "${imageDescription}"

The script should be about 50-60 words, punchy, and end with "Create your own prank at pranko.xyz"`;

  const res = await fetch(DEEPSEEK_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
    body: JSON.stringify({ model: "deepseek-chat", messages: [{ role: "system", content: system }, { role: "user", content: user }], temperature: 0.9, max_tokens: 200 }),
    signal: AbortSignal.timeout(8000),
  });

  if (!res.ok) throw new Error(`DeepSeek error: ${res.status}`);
  const data = await res.json() as any;
  return data.choices?.[0]?.message?.content?.trim() || "";
}