const DEEPGRAM_URL = "https://api.deepgram.com/v1/speak";

export async function generateNarration(text: string): Promise<string> {
  const key = process.env.DEEPGRAM_API_KEY;
  if (!key) throw new Error("DEEPGRAM_API_KEY not set");

  const r = await fetch(DEEPGRAM_URL, {
    method: "POST",
    headers: { Authorization: `Token ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ text, voice: "aura-asteria-en", model: "aura-asteria-en", encoding: "mp3", container: "mp3", sample_rate: 24000 }),
    signal: AbortSignal.timeout(15000),
  });

  if (!r.ok) throw new Error(`Deepgram error: ${r.status}`);
  const buf = Buffer.from(await r.arrayBuffer());
  return `data:audio/mpeg;base64,${buf.toString("base64")}`;
}

/** Mux narration into a silent video using ffmpeg. 
 *  Returns the base64 data URL of the combined mp4. */
export function muxAudio(videoPath: string, audioBase64: string, outputPath: string, volume = 2.0): string {
  const { execSync } = require("child_process");
  const fs = require("fs");
  
  // Decode base64 audio to tmp file
  const audioData = audioBase64.replace(/^data:audio\/mpeg;base64,/, "");
  const audioPath = outputPath.replace(/\.mp4$/, "_audio.mp3");
  fs.writeFileSync(audioPath, Buffer.from(audioData, "base64"));

  // Get audio duration
  const durOut = execSync(`ffprobe -v error -show_entries format=duration -of default=noprint_wrappers=1:nokey=1 "${audioPath}" 2>&1`, { timeout: 10000 }).toString().trim();
  const dur = parseFloat(durOut) || 20;

  execSync(
    `ffmpeg -y -i "${videoPath}" -i "${audioPath}" -c:v copy -af "volume=${volume}" -c:a aac -b:a 192k -t ${dur} -movflags +faststart "${outputPath}" 2>&1`,
    { timeout: 300000, maxBuffer: 100 * 1024 * 1024 }
  );

  // Clean up temp audio
  try { fs.unlinkSync(audioPath); } catch {}

  // Return base64 of the muxed video
  const finalBuf = fs.readFileSync(outputPath);
  return `data:video/mp4;base64,${finalBuf.toString("base64")}`;
}